import {
  boolean,
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid
} from "drizzle-orm/pg-core";

const syncColumns = {
  syncStatus: text("sync_status").notNull().default("pending"),
  syncedAt: timestamp("synced_at", { withTimezone: true }),
  deviceId: uuid("device_id"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow()
};

export const organizations = pgTable("organizations", {
  id: uuid("id").primaryKey(),
  name: text("name").notNull(),
  ...syncColumns
});

export const branches = pgTable("branches", {
  id: uuid("id").primaryKey(),
  organizationId: uuid("organization_id").notNull().references(() => organizations.id),
  name: text("name").notNull(),
  address: text("address"),
  ...syncColumns
}, (table) => [index("branches_org_idx").on(table.organizationId)]);

export const devices = pgTable("devices", {
  id: uuid("id").primaryKey(),
  organizationId: uuid("organization_id").references(() => organizations.id),
  branchId: uuid("branch_id").references(() => branches.id),
  name: text("name").notNull(),
  lastSeenAt: timestamp("last_seen_at", { withTimezone: true }),
  ...syncColumns
});

export const users = pgTable("users", {
  id: uuid("id").primaryKey(),
  organizationId: uuid("organization_id").notNull().references(() => organizations.id),
  branchId: uuid("branch_id").references(() => branches.id),
  email: text("email").notNull(),
  fullName: text("full_name").notNull(),
  role: text("role").notNull(),
  passwordHash: text("password_hash").notNull(),
  isActive: boolean("is_active").notNull().default(true),
  ...syncColumns
}, (table) => [
  uniqueIndex("users_email_idx").on(table.email),
  index("users_org_idx").on(table.organizationId)
]);

export const sessions = pgTable("sessions", {
  id: uuid("id").primaryKey(),
  userId: uuid("user_id").notNull().references(() => users.id),
  tokenHash: text("token_hash").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow()
}, (table) => [uniqueIndex("sessions_token_hash_idx").on(table.tokenHash)]);

export const restaurantTables = pgTable("restaurant_tables", {
  id: uuid("id").primaryKey(),
  organizationId: uuid("organization_id").notNull().references(() => organizations.id),
  branchId: uuid("branch_id").notNull().references(() => branches.id),
  name: text("name").notNull(),
  seats: integer("seats").notNull().default(4),
  status: text("status").notNull().default("free"),
  activeOrderId: uuid("active_order_id"),
  waiterId: uuid("waiter_id").references(() => users.id),
  occupiedAt: timestamp("occupied_at", { withTimezone: true }),
  ...syncColumns
}, (table) => [index("tables_branch_idx").on(table.branchId)]);

export const productCategories = pgTable("product_categories", {
  id: uuid("id").primaryKey(),
  organizationId: uuid("organization_id").notNull().references(() => organizations.id),
  branchId: uuid("branch_id").notNull().references(() => branches.id),
  name: text("name").notNull(),
  ...syncColumns
});

export const products = pgTable("products", {
  id: uuid("id").primaryKey(),
  organizationId: uuid("organization_id").notNull().references(() => organizations.id),
  branchId: uuid("branch_id").notNull().references(() => branches.id),
  categoryId: uuid("category_id").references(() => productCategories.id),
  name: text("name").notNull(),
  sku: text("sku"),
  price: numeric("price", { precision: 12, scale: 2 }).notNull(),
  taxRate: numeric("tax_rate", { precision: 5, scale: 4 }).notNull().default("0"),
  isActive: boolean("is_active").notNull().default(true),
  ...syncColumns
}, (table) => [index("products_branch_idx").on(table.branchId)]);

export const orders = pgTable("orders", {
  id: uuid("id").primaryKey(),
  organizationId: uuid("organization_id").notNull().references(() => organizations.id),
  branchId: uuid("branch_id").notNull().references(() => branches.id),
  tableId: uuid("table_id").references(() => restaurantTables.id),
  createdBy: uuid("created_by").notNull().references(() => users.id),
  type: text("type").notNull(),
  status: text("status").notNull().default("created"),
  subtotal: numeric("subtotal", { precision: 12, scale: 2 }).notNull().default("0"),
  taxTotal: numeric("tax_total", { precision: 12, scale: 2 }).notNull().default("0"),
  discountTotal: numeric("discount_total", { precision: 12, scale: 2 }).notNull().default("0"),
  tipTotal: numeric("tip_total", { precision: 12, scale: 2 }).notNull().default("0"),
  total: numeric("total", { precision: 12, scale: 2 }).notNull().default("0"),
  notes: text("notes"),
  sentToKitchenAt: timestamp("sent_to_kitchen_at", { withTimezone: true }),
  paidAt: timestamp("paid_at", { withTimezone: true }),
  cancelledAt: timestamp("cancelled_at", { withTimezone: true }),
  ...syncColumns
}, (table) => [index("orders_branch_status_idx").on(table.branchId, table.status)]);

export const orderItems = pgTable("order_items", {
  id: uuid("id").primaryKey(),
  organizationId: uuid("organization_id").notNull().references(() => organizations.id),
  branchId: uuid("branch_id").notNull().references(() => branches.id),
  orderId: uuid("order_id").notNull().references(() => orders.id),
  productId: uuid("product_id").notNull().references(() => products.id),
  productName: text("product_name").notNull(),
  quantity: integer("quantity").notNull(),
  unitPrice: numeric("unit_price", { precision: 12, scale: 2 }).notNull(),
  taxRate: numeric("tax_rate", { precision: 5, scale: 4 }).notNull().default("0"),
  lineTotal: numeric("line_total", { precision: 12, scale: 2 }).notNull(),
  modifiers: jsonb("modifiers").notNull().default([]),
  notes: text("notes"),
  ...syncColumns
}, (table) => [index("order_items_order_idx").on(table.orderId)]);

export const payments = pgTable("payments", {
  id: uuid("id").primaryKey(),
  organizationId: uuid("organization_id").notNull().references(() => organizations.id),
  branchId: uuid("branch_id").notNull().references(() => branches.id),
  orderId: uuid("order_id").notNull().references(() => orders.id),
  userId: uuid("user_id").notNull().references(() => users.id),
  amount: numeric("amount", { precision: 12, scale: 2 }).notNull(),
  tipAmount: numeric("tip_amount", { precision: 12, scale: 2 }).notNull().default("0"),
  method: text("method").notNull(),
  providerRef: text("provider_ref"),
  paidAt: timestamp("paid_at", { withTimezone: true }).notNull().defaultNow(),
  ...syncColumns
}, (table) => [index("payments_order_idx").on(table.orderId)]);

export const cashRegisterSessions = pgTable("cash_register_sessions", {
  id: uuid("id").primaryKey(),
  organizationId: uuid("organization_id").notNull().references(() => organizations.id),
  branchId: uuid("branch_id").notNull().references(() => branches.id),
  openedBy: uuid("opened_by").notNull().references(() => users.id),
  closedBy: uuid("closed_by").references(() => users.id),
  openingAmount: numeric("opening_amount", { precision: 12, scale: 2 }).notNull().default("0"),
  expectedAmount: numeric("expected_amount", { precision: 12, scale: 2 }),
  actualAmount: numeric("actual_amount", { precision: 12, scale: 2 }),
  differenceAmount: numeric("difference_amount", { precision: 12, scale: 2 }),
  openedAt: timestamp("opened_at", { withTimezone: true }).notNull().defaultNow(),
  closedAt: timestamp("closed_at", { withTimezone: true }),
  ...syncColumns
});

export const cashMovements = pgTable("cash_movements", {
  id: uuid("id").primaryKey(),
  organizationId: uuid("organization_id").notNull().references(() => organizations.id),
  branchId: uuid("branch_id").notNull().references(() => branches.id),
  sessionId: uuid("session_id").notNull().references(() => cashRegisterSessions.id),
  userId: uuid("user_id").notNull().references(() => users.id),
  type: text("type").notNull(),
  amount: numeric("amount", { precision: 12, scale: 2 }).notNull(),
  reason: text("reason"),
  ...syncColumns
});

export const inventoryItems = pgTable("inventory_items", {
  id: uuid("id").primaryKey(),
  organizationId: uuid("organization_id").notNull().references(() => organizations.id),
  branchId: uuid("branch_id").notNull().references(() => branches.id),
  name: text("name").notNull(),
  unit: text("unit").notNull(),
  minQuantity: numeric("min_quantity", { precision: 12, scale: 3 }).notNull().default("0"),
  ...syncColumns
}, (table) => [index("inventory_items_branch_idx").on(table.branchId)]);

export const recipes = pgTable("recipes", {
  id: uuid("id").primaryKey(),
  organizationId: uuid("organization_id").notNull().references(() => organizations.id),
  branchId: uuid("branch_id").notNull().references(() => branches.id),
  productId: uuid("product_id").notNull().references(() => products.id),
  inventoryItemId: uuid("inventory_item_id").notNull().references(() => inventoryItems.id),
  quantity: numeric("quantity", { precision: 12, scale: 3 }).notNull(),
  ...syncColumns
});

export const inventoryMovements = pgTable("inventory_movements", {
  id: uuid("id").primaryKey(),
  organizationId: uuid("organization_id").notNull().references(() => organizations.id),
  branchId: uuid("branch_id").notNull().references(() => branches.id),
  inventoryItemId: uuid("inventory_item_id").notNull().references(() => inventoryItems.id),
  orderId: uuid("order_id").references(() => orders.id),
  userId: uuid("user_id").references(() => users.id),
  type: text("type").notNull(),
  quantity: numeric("quantity", { precision: 12, scale: 3 }).notNull(),
  unitCost: numeric("unit_cost", { precision: 12, scale: 2 }).notNull().default("0"),
  reason: text("reason"),
  ...syncColumns
}, (table) => [index("inventory_movements_item_idx").on(table.inventoryItemId)]);

export const suppliers = pgTable("suppliers", {
  id: uuid("id").primaryKey(),
  organizationId: uuid("organization_id").notNull().references(() => organizations.id),
  branchId: uuid("branch_id").notNull().references(() => branches.id),
  name: text("name").notNull(),
  phone: text("phone"),
  email: text("email"),
  ...syncColumns
});

export const purchases = pgTable("purchases", {
  id: uuid("id").primaryKey(),
  organizationId: uuid("organization_id").notNull().references(() => organizations.id),
  branchId: uuid("branch_id").notNull().references(() => branches.id),
  supplierId: uuid("supplier_id").references(() => suppliers.id),
  userId: uuid("user_id").notNull().references(() => users.id),
  total: numeric("total", { precision: 12, scale: 2 }).notNull().default("0"),
  purchasedAt: timestamp("purchased_at", { withTimezone: true }).notNull().defaultNow(),
  ...syncColumns
});

export const purchaseItems = pgTable("purchase_items", {
  id: uuid("id").primaryKey(),
  organizationId: uuid("organization_id").notNull().references(() => organizations.id),
  branchId: uuid("branch_id").notNull().references(() => branches.id),
  purchaseId: uuid("purchase_id").notNull().references(() => purchases.id),
  inventoryItemId: uuid("inventory_item_id").notNull().references(() => inventoryItems.id),
  quantity: numeric("quantity", { precision: 12, scale: 3 }).notNull(),
  unitCost: numeric("unit_cost", { precision: 12, scale: 2 }).notNull(),
  lineTotal: numeric("line_total", { precision: 12, scale: 2 }).notNull(),
  ...syncColumns
});

export const auditLog = pgTable("audit_log", {
  id: uuid("id").primaryKey(),
  organizationId: uuid("organization_id").references(() => organizations.id),
  branchId: uuid("branch_id").references(() => branches.id),
  userId: uuid("user_id").references(() => users.id),
  action: text("action").notNull(),
  entityType: text("entity_type").notNull(),
  entityId: uuid("entity_id"),
  metadata: jsonb("metadata").notNull().default({}),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow()
});

export const syncOutbox = pgTable("sync_outbox", {
  id: uuid("id").primaryKey(),
  organizationId: uuid("organization_id").notNull().references(() => organizations.id),
  branchId: uuid("branch_id").references(() => branches.id),
  entityType: text("entity_type").notNull(),
  entityId: uuid("entity_id").notNull(),
  operation: text("operation").notNull(),
  payload: jsonb("payload").notNull(),
  status: text("status").notNull().default("pending"),
  attempts: integer("attempts").notNull().default(0),
  lastError: text("last_error"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  syncedAt: timestamp("synced_at", { withTimezone: true })
}, (table) => [index("sync_outbox_status_idx").on(table.status)]);
