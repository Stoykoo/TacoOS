import { randomUUID } from "node:crypto";
import cors from "@fastify/cors";
import rateLimit from "@fastify/rate-limit";
import swagger from "@fastify/swagger";
import swaggerUi from "@fastify/swagger-ui";
import websocket from "@fastify/websocket";
import {
  bootstrapSchema,
  createInventoryItemSchema,
  createInventoryMovementSchema,
  createOrderSchema,
  createPaymentSchema,
  createProductSchema,
  createTableSchema,
  loginSchema,
  updateOrderStatusSchema
} from "@tacoos/shared";
import Fastify from "fastify";
import { and, desc, eq, inArray, isNull, sql } from "drizzle-orm";
import { z } from "zod";
import type { FastifyRequest } from "fastify";
import { config } from "./config.js";
import { db, pool } from "./db/client.js";
import {
  branches,
  cashMovements,
  cashRegisterSessions,
  devices,
  inventoryItems,
  inventoryMovements,
  orderItems,
  orders,
  organizations,
  payments,
  products,
  restaurantTables,
  sessions,
  syncOutbox,
  users
} from "./db/schema.js";
import { audit, enqueueSync } from "./db/write-log.js";
import { broadcast, registerRealtime } from "./realtime.js";
import { assertTenant, hashPassword, newToken, requireAuth, tokenHash, verifyPassword } from "./security.js";

const cashSessionSchema = z.object({
  organizationId: z.string().uuid(),
  branchId: z.string().uuid(),
  openingAmount: z.coerce.number().min(0).default(0)
});

const branchSchema = z.object({
  organizationId: z.string().uuid(),
  name: z.string().min(2).max(160),
  address: z.string().max(240).optional()
});

function tenantWhere(user: NonNullable<FastifyRequest["user"]>, branchId?: string) {
  return user.branchId
    ? and(eq(branches.organizationId, user.organizationId), eq(branches.id, user.branchId))
    : branchId
      ? and(eq(branches.organizationId, user.organizationId), eq(branches.id, branchId))
      : eq(branches.organizationId, user.organizationId);
}

function parseMoney(value: unknown) {
  return Number(value ?? 0);
}

function money(value: number) {
  return value.toFixed(2);
}

export async function buildServer() {
  const app = Fastify({ logger: true });

  app.setErrorHandler((error, _request, reply) => {
    if (error instanceof z.ZodError) return reply.code(400).send({ error: "validation_error", details: error.flatten() });
    const err = error as Error & { statusCode?: number };
    const statusCode = err.statusCode ?? 500;
    app.log.error(error);
    return reply.code(statusCode).send({ error: err.message || "internal_error" });
  });

  await app.register(cors, { origin: config.webOrigin });
  await app.register(rateLimit, { max: 180, timeWindow: "1 minute" });
  await app.register(websocket);
  await app.register(swagger, {
    openapi: {
      info: { title: "TacoOS API", version: "0.1.0" },
      openapi: "3.1.0"
    }
  });
  await app.register(swaggerUi, { routePrefix: "/docs" });

  registerRealtime(app);

  app.get("/api/v1/health", async () => {
    await pool.query("select 1");
    return { ok: true };
  });

  app.get("/api/v1/setup/status", async () => {
    const [row] = await db.select({ id: users.id }).from(users).limit(1);
    return { needsBootstrap: !row };
  });

  app.post("/api/v1/auth/bootstrap", async (request, reply) => {
    const input = bootstrapSchema.parse(request.body);
    const existing = await db.select({ id: users.id }).from(users).limit(1);
    if (existing.length > 0) return reply.code(409).send({ error: "already_bootstrapped" });

    const token = newToken();
    const result = await db.transaction(async (tx) => {
      const organizationId = randomUUID();
      const branchId = randomUUID();
      const deviceId = randomUUID();
      const userId = randomUUID();
      const sessionId = randomUUID();

      await tx.insert(organizations).values({ id: organizationId, name: input.organizationName, deviceId });
      await tx.insert(branches).values({ id: branchId, organizationId, name: input.branchName, deviceId });
      await tx.insert(devices).values({
        id: deviceId,
        organizationId,
        branchId,
        name: input.deviceName,
        lastSeenAt: new Date(),
        deviceId
      });
      await tx.insert(users).values({
        id: userId,
        organizationId,
        branchId,
        email: input.email.toLowerCase(),
        fullName: input.fullName,
        role: "owner",
        passwordHash: await hashPassword(input.password),
        deviceId
      });
      await tx.insert(sessions).values({
        id: sessionId,
        userId,
        tokenHash: tokenHash(token),
        expiresAt: new Date(Date.now() + config.sessionTtlDays * 86400000)
      });
      await audit(tx, {
        organizationId,
        branchId,
        userId,
        action: "bootstrap",
        entityType: "organization",
        entityId: organizationId
      });
      await enqueueSync(tx, { organizationId, branchId, entityType: "organization", entityId: organizationId, operation: "insert", payload: { id: organizationId } });
      return { organizationId, branchId, userId };
    });

    return {
      token,
      user: { id: result.userId, email: input.email.toLowerCase(), fullName: input.fullName, role: "owner" },
      organization: { id: result.organizationId, name: input.organizationName },
      branch: { id: result.branchId, name: input.branchName }
    };
  });

  app.post("/api/v1/auth/login", async (request, reply) => {
    const input = loginSchema.parse(request.body);
    const [user] = await db.select().from(users).where(eq(users.email, input.email.toLowerCase())).limit(1);
    if (!user || !user.isActive || !(await verifyPassword(input.password, user.passwordHash))) {
      return reply.code(401).send({ error: "invalid_credentials" });
    }

    const token = newToken();
    await db.transaction(async (tx) => {
      await tx.insert(sessions).values({
        id: randomUUID(),
        userId: user.id,
        tokenHash: tokenHash(token),
        expiresAt: new Date(Date.now() + config.sessionTtlDays * 86400000)
      });
      await audit(tx, {
        organizationId: user.organizationId,
        branchId: user.branchId,
        userId: user.id,
        action: "login",
        entityType: "user",
        entityId: user.id
      });
    });

    return {
      token,
      user: { id: user.id, email: user.email, fullName: user.fullName, role: user.role },
      organizationId: user.organizationId,
      branchId: user.branchId
    };
  });

  app.get("/api/v1/me", { preHandler: requireAuth() }, async (request) => ({ user: request.user }));

  app.get("/api/v1/organizations", { preHandler: requireAuth() }, async (request) => {
    return db.select().from(organizations).where(eq(organizations.id, request.user!.organizationId));
  });

  app.get("/api/v1/branches", { preHandler: requireAuth("tables:read") }, async (request) => {
    return db.select().from(branches).where(tenantWhere(request.user!)).orderBy(branches.name);
  });

  app.post("/api/v1/branches", { preHandler: requireAuth("org:*") }, async (request) => {
    const input = branchSchema.parse(request.body);
    assertTenant(request, input.organizationId);
    const [branch] = await db.transaction(async (tx) => {
      const rows = await tx.insert(branches).values({
        id: randomUUID(),
        organizationId: input.organizationId,
        name: input.name,
        address: input.address
      }).returning();
      await audit(tx, { organizationId: input.organizationId, userId: request.user!.id, action: "create", entityType: "branch", entityId: rows[0].id });
      await enqueueSync(tx, { organizationId: input.organizationId, branchId: rows[0].id, entityType: "branch", entityId: rows[0].id, operation: "insert", payload: rows[0] });
      return rows;
    });
    broadcast(input.organizationId, "branch.created", branch);
    return branch;
  });

  app.get("/api/v1/tables", { preHandler: requireAuth("tables:read") }, async (request) => {
    return db
      .select()
      .from(restaurantTables)
      .where(
        request.user!.branchId
          ? and(eq(restaurantTables.organizationId, request.user!.organizationId), eq(restaurantTables.branchId, request.user!.branchId))
          : eq(restaurantTables.organizationId, request.user!.organizationId)
      )
      .orderBy(restaurantTables.name);
  });

  app.post("/api/v1/tables", { preHandler: requireAuth("tables:*") }, async (request) => {
    const input = createTableSchema.parse(request.body);
    assertTenant(request, input.organizationId, input.branchId);
    const id = randomUUID();
    const [table] = await db.transaction(async (tx) => {
      const rows = await tx.insert(restaurantTables).values({ id, ...input }).returning();
      await audit(tx, { organizationId: input.organizationId, branchId: input.branchId, userId: request.user!.id, action: "create", entityType: "table", entityId: id });
      await enqueueSync(tx, { organizationId: input.organizationId, branchId: input.branchId, entityType: "table", entityId: id, operation: "insert", payload: rows[0] });
      return rows;
    });
    broadcast(input.organizationId, "table.created", table);
    return table;
  });

  app.get("/api/v1/products", { preHandler: requireAuth("products:read") }, async (request) => {
    return db
      .select()
      .from(products)
      .where(
        request.user!.branchId
          ? and(eq(products.organizationId, request.user!.organizationId), eq(products.branchId, request.user!.branchId), eq(products.isActive, true))
          : and(eq(products.organizationId, request.user!.organizationId), eq(products.isActive, true))
      )
      .orderBy(products.name);
  });

  app.post("/api/v1/products", { preHandler: requireAuth("products:*") }, async (request) => {
    const input = createProductSchema.parse(request.body);
    assertTenant(request, input.organizationId, input.branchId);
    const id = randomUUID();
    const [product] = await db.transaction(async (tx) => {
      const rows = await tx.insert(products).values({
        id,
        organizationId: input.organizationId,
        branchId: input.branchId,
        categoryId: input.categoryId,
        name: input.name,
        sku: input.sku,
        price: money(input.price),
        taxRate: String(input.taxRate),
        isActive: input.isActive
      }).returning();
      await audit(tx, { organizationId: input.organizationId, branchId: input.branchId, userId: request.user!.id, action: "create", entityType: "product", entityId: id });
      await enqueueSync(tx, { organizationId: input.organizationId, branchId: input.branchId, entityType: "product", entityId: id, operation: "insert", payload: rows[0] });
      return rows;
    });
    broadcast(input.organizationId, "product.created", product);
    return product;
  });

  app.get("/api/v1/orders", { preHandler: requireAuth("orders:read") }, async (request) => {
    const rows = await db
      .select()
      .from(orders)
      .where(
        request.user!.branchId
          ? and(eq(orders.organizationId, request.user!.organizationId), eq(orders.branchId, request.user!.branchId))
          : eq(orders.organizationId, request.user!.organizationId)
      )
      .orderBy(desc(orders.createdAt))
      .limit(100);
    const ids = rows.map((order) => order.id);
    const items = ids.length
      ? await db.select().from(orderItems).where(inArray(orderItems.orderId, ids))
      : [];
    return rows.map((order) => ({ ...order, items: items.filter((item) => item.orderId === order.id) }));
  });

  app.post("/api/v1/orders", { preHandler: requireAuth("orders:*") }, async (request, reply) => {
    const input = createOrderSchema.parse(request.body);
    assertTenant(request, input.organizationId, input.branchId);

    const productIds = [...new Set(input.items.map((item) => item.productId))];
    const productRows = await db.select().from(products).where(inArray(products.id, productIds));
    if (productRows.length !== productIds.length) return reply.code(400).send({ error: "product_not_found" });
    if (productRows.some((product) => product.organizationId !== input.organizationId || product.branchId !== input.branchId)) {
      return reply.code(403).send({ error: "cross_tenant_product" });
    }

    const productById = new Map(productRows.map((product) => [product.id, product]));
    let subtotal = 0;
    let taxTotal = 0;
    for (const item of input.items) {
      const product = productById.get(item.productId)!;
      const lineBase = parseMoney(product.price) * item.quantity;
      subtotal += lineBase;
      taxTotal += lineBase * parseMoney(product.taxRate);
    }
    const total = subtotal + taxTotal;
    const orderId = randomUUID();

    const order = await db.transaction(async (tx) => {
      const [created] = await tx.insert(orders).values({
        id: orderId,
        organizationId: input.organizationId,
        branchId: input.branchId,
        tableId: input.tableId,
        createdBy: request.user!.id,
        type: input.type,
        status: "sent_to_kitchen",
        subtotal: money(subtotal),
        taxTotal: money(taxTotal),
        total: money(total),
        notes: input.notes,
        sentToKitchenAt: new Date()
      }).returning();

      for (const item of input.items) {
        const product = productById.get(item.productId)!;
        const lineTotal = parseMoney(product.price) * item.quantity;
        await tx.insert(orderItems).values({
          id: randomUUID(),
          organizationId: input.organizationId,
          branchId: input.branchId,
          orderId,
          productId: product.id,
          productName: product.name,
          quantity: item.quantity,
          unitPrice: product.price,
          taxRate: product.taxRate,
          lineTotal: money(lineTotal),
          modifiers: item.modifiers,
          notes: item.notes
        });
      }

      if (input.tableId) {
        await tx.update(restaurantTables).set({
          status: "occupied",
          activeOrderId: orderId,
          waiterId: request.user!.id,
          occupiedAt: new Date()
        }).where(eq(restaurantTables.id, input.tableId));
      }

      await audit(tx, { organizationId: input.organizationId, branchId: input.branchId, userId: request.user!.id, action: "create", entityType: "order", entityId: orderId });
      await enqueueSync(tx, { organizationId: input.organizationId, branchId: input.branchId, entityType: "order", entityId: orderId, operation: "insert", payload: created });
      return created;
    });

    broadcast(input.organizationId, "order.created", order);
    return order;
  });

  app.patch("/api/v1/orders/:id/status", { preHandler: requireAuth("orders:update_status") }, async (request, reply) => {
    const params = z.object({ id: z.string().uuid() }).parse(request.params);
    const input = updateOrderStatusSchema.parse(request.body);
    const [existing] = await db.select().from(orders).where(eq(orders.id, params.id)).limit(1);
    if (!existing) return reply.code(404).send({ error: "order_not_found" });
    assertTenant(request, existing.organizationId, existing.branchId);

    const patch = {
      status: input.status,
      paidAt: input.status === "paid" ? new Date() : existing.paidAt,
      cancelledAt: input.status === "cancelled" ? new Date() : existing.cancelledAt
    };
    const [order] = await db.transaction(async (tx) => {
      const rows = await tx.update(orders).set(patch).where(eq(orders.id, params.id)).returning();
      await audit(tx, { organizationId: existing.organizationId, branchId: existing.branchId, userId: request.user!.id, action: "status", entityType: "order", entityId: params.id, metadata: { status: input.status } });
      await enqueueSync(tx, { organizationId: existing.organizationId, branchId: existing.branchId, entityType: "order", entityId: params.id, operation: "update", payload: rows[0] });
      return rows;
    });
    broadcast(existing.organizationId, "order.status", order);
    return order;
  });

  app.post("/api/v1/payments", { preHandler: requireAuth("payments:*") }, async (request, reply) => {
    const input = createPaymentSchema.parse(request.body);
    assertTenant(request, input.organizationId, input.branchId);
    const [order] = await db.select().from(orders).where(eq(orders.id, input.orderId)).limit(1);
    if (!order) return reply.code(404).send({ error: "order_not_found" });
    assertTenant(request, order.organizationId, order.branchId);

    const payment = await db.transaction(async (tx) => {
      const [created] = await tx.insert(payments).values({
        id: randomUUID(),
        organizationId: input.organizationId,
        branchId: input.branchId,
        orderId: input.orderId,
        userId: request.user!.id,
        amount: money(input.amount),
        tipAmount: money(input.tipAmount),
        method: input.method,
        providerRef: input.providerRef
      }).returning();

      const [{ paid }] = await tx
        .select({ paid: sql<string>`coalesce(sum(${payments.amount}), 0)` })
        .from(payments)
        .where(eq(payments.orderId, input.orderId));

      if (parseMoney(paid) >= parseMoney(order.total)) {
        await tx.update(orders).set({ status: "paid", paidAt: new Date(), tipTotal: money(input.tipAmount) }).where(eq(orders.id, input.orderId));
        if (order.tableId) {
          await tx.update(restaurantTables).set({ status: "free", activeOrderId: null, occupiedAt: null }).where(eq(restaurantTables.id, order.tableId));
        }
        await tx.execute(sql`
          insert into inventory_movements (
            id, organization_id, branch_id, inventory_item_id, order_id, user_id, type, quantity, unit_cost, reason
          )
          select gen_random_uuid(), ${input.organizationId}, ${input.branchId}, r.inventory_item_id, ${input.orderId}, ${request.user!.id},
                 'sale', -(r.quantity * oi.quantity), 0, 'order paid'
          from recipes r
          join order_items oi on oi.product_id = r.product_id
          where oi.order_id = ${input.orderId}
        `);
      }

      const [openCash] = await tx
        .select()
        .from(cashRegisterSessions)
        .where(and(eq(cashRegisterSessions.branchId, input.branchId), isNull(cashRegisterSessions.closedAt)))
        .limit(1);
      if (openCash && input.method === "cash") {
        await tx.insert(cashMovements).values({
          id: randomUUID(),
          organizationId: input.organizationId,
          branchId: input.branchId,
          sessionId: openCash.id,
          userId: request.user!.id,
          type: "sale",
          amount: money(input.amount),
          reason: `payment ${created.id}`
        });
      }

      await audit(tx, { organizationId: input.organizationId, branchId: input.branchId, userId: request.user!.id, action: "create", entityType: "payment", entityId: created.id });
      await enqueueSync(tx, { organizationId: input.organizationId, branchId: input.branchId, entityType: "payment", entityId: created.id, operation: "insert", payload: created });
      return created;
    });

    broadcast(input.organizationId, "payment.created", payment);
    return payment;
  });

  app.get("/api/v1/payments", { preHandler: requireAuth("payments:*") }, async (request) => {
    return db
      .select()
      .from(payments)
      .where(
        request.user!.branchId
          ? and(eq(payments.organizationId, request.user!.organizationId), eq(payments.branchId, request.user!.branchId))
          : eq(payments.organizationId, request.user!.organizationId)
      )
      .orderBy(desc(payments.createdAt))
      .limit(200);
  });

  app.get("/api/v1/inventory/items", { preHandler: requireAuth("inventory:read") }, async (request) => {
    return pool.query(
      "select * from inventory_balances where organization_id = $1 and ($2::uuid is null or branch_id = $2) order by name",
      [request.user!.organizationId, request.user!.branchId]
    ).then((result) => result.rows);
  });

  app.post("/api/v1/inventory/items", { preHandler: requireAuth("inventory:*") }, async (request) => {
    const input = createInventoryItemSchema.parse(request.body);
    assertTenant(request, input.organizationId, input.branchId);
    const [item] = await db.transaction(async (tx) => {
      const rows = await tx.insert(inventoryItems).values({
        id: randomUUID(),
        organizationId: input.organizationId,
        branchId: input.branchId,
        name: input.name,
        unit: input.unit,
        minQuantity: String(input.minQuantity)
      }).returning();
      await audit(tx, { organizationId: input.organizationId, branchId: input.branchId, userId: request.user!.id, action: "create", entityType: "inventory_item", entityId: rows[0].id });
      await enqueueSync(tx, { organizationId: input.organizationId, branchId: input.branchId, entityType: "inventory_item", entityId: rows[0].id, operation: "insert", payload: rows[0] });
      return rows;
    });
    broadcast(input.organizationId, "inventory.item.created", item);
    return item;
  });

  app.post("/api/v1/inventory/movements", { preHandler: requireAuth("inventory:*") }, async (request) => {
    const input = createInventoryMovementSchema.parse(request.body);
    assertTenant(request, input.organizationId, input.branchId);
    const [movement] = await db.transaction(async (tx) => {
      const rows = await tx.insert(inventoryMovements).values({
        id: randomUUID(),
        organizationId: input.organizationId,
        branchId: input.branchId,
        inventoryItemId: input.inventoryItemId,
        userId: request.user!.id,
        type: input.type,
        quantity: String(input.quantity),
        unitCost: money(input.unitCost),
        reason: input.reason
      }).returning();
      await audit(tx, { organizationId: input.organizationId, branchId: input.branchId, userId: request.user!.id, action: "create", entityType: "inventory_movement", entityId: rows[0].id });
      await enqueueSync(tx, { organizationId: input.organizationId, branchId: input.branchId, entityType: "inventory_movement", entityId: rows[0].id, operation: "insert", payload: rows[0] });
      return rows;
    });
    broadcast(input.organizationId, "inventory.movement.created", movement);
    return movement;
  });

  app.get("/api/v1/inventory/movements", { preHandler: requireAuth("inventory:read") }, async (request) => {
    return db
      .select()
      .from(inventoryMovements)
      .where(
        request.user!.branchId
          ? and(eq(inventoryMovements.organizationId, request.user!.organizationId), eq(inventoryMovements.branchId, request.user!.branchId))
          : eq(inventoryMovements.organizationId, request.user!.organizationId)
      )
      .orderBy(desc(inventoryMovements.createdAt))
      .limit(300);
  });

  app.post("/api/v1/cash-register/sessions", { preHandler: requireAuth("cash:*") }, async (request) => {
    const input = cashSessionSchema.parse(request.body);
    assertTenant(request, input.organizationId, input.branchId);
    const [session] = await db.transaction(async (tx) => {
      const rows = await tx.insert(cashRegisterSessions).values({
        id: randomUUID(),
        organizationId: input.organizationId,
        branchId: input.branchId,
        openedBy: request.user!.id,
        openingAmount: money(input.openingAmount)
      }).returning();
      await audit(tx, { organizationId: input.organizationId, branchId: input.branchId, userId: request.user!.id, action: "open", entityType: "cash_register_session", entityId: rows[0].id });
      await enqueueSync(tx, { organizationId: input.organizationId, branchId: input.branchId, entityType: "cash_register_session", entityId: rows[0].id, operation: "insert", payload: rows[0] });
      return rows;
    });
    return session;
  });

  app.get("/api/v1/cash-register/sessions", { preHandler: requireAuth("cash:*") }, async (request) => {
    return db
      .select()
      .from(cashRegisterSessions)
      .where(
        request.user!.branchId
          ? and(eq(cashRegisterSessions.organizationId, request.user!.organizationId), eq(cashRegisterSessions.branchId, request.user!.branchId))
          : eq(cashRegisterSessions.organizationId, request.user!.organizationId)
      )
      .orderBy(desc(cashRegisterSessions.openedAt))
      .limit(50);
  });

  app.get("/api/v1/dashboard", { preHandler: requireAuth("reports:read") }, async (request) => {
    const { rows } = await pool.query(
      `
      select
        coalesce(sum(case when o.created_at::date = current_date and o.status <> 'cancelled' then o.total else 0 end), 0)::numeric(12,2) as sales_today,
        count(*) filter (where o.status in ('sent_to_kitchen','preparing','ready','delivered'))::int as active_orders,
        (select count(*)::int from restaurant_tables t where t.organization_id = $1 and ($2::uuid is null or t.branch_id = $2) and t.status = 'occupied') as occupied_tables,
        (select count(*)::int from inventory_balances b where b.organization_id = $1 and ($2::uuid is null or b.branch_id = $2) and b.quantity <= b.min_quantity) as low_inventory
      from orders o
      where o.organization_id = $1 and ($2::uuid is null or o.branch_id = $2)
      `,
      [request.user!.organizationId, request.user!.branchId]
    );
    return rows[0];
  });

  app.get("/api/v1/sync/outbox", { preHandler: requireAuth() }, async (request) => {
    return db
      .select()
      .from(syncOutbox)
      .where(and(eq(syncOutbox.organizationId, request.user!.organizationId), eq(syncOutbox.status, "pending")))
      .orderBy(syncOutbox.createdAt)
      .limit(500);
  });

  return app;
}
