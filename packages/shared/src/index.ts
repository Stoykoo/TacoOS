import { z } from "zod";

export const Role = z.enum([
  "owner",
  "admin",
  "manager",
  "cashier",
  "waiter",
  "kitchen",
  "inventory",
  "viewer"
]);

export const OrderType = z.enum(["table", "takeaway", "delivery"]);
export const OrderStatus = z.enum([
  "created",
  "sent_to_kitchen",
  "preparing",
  "ready",
  "delivered",
  "paid",
  "cancelled"
]);
export const PaymentMethod = z.enum(["cash", "card", "transfer", "terminal", "other"]);
export const SyncStatus = z.enum(["pending", "synced", "conflict"]);

export const uuidSchema = z.string().uuid();
export const moneySchema = z.coerce.number().finite().min(0);

export const bootstrapSchema = z.object({
  organizationName: z.string().min(2).max(160),
  branchName: z.string().min(2).max(160),
  fullName: z.string().min(2).max(160),
  email: z.string().email().max(320),
  password: z.string().min(10).max(200),
  deviceName: z.string().min(2).max(120).default("Local Edge Server")
});

export const loginSchema = z.object({
  email: z.string().email().max(320),
  password: z.string().min(1).max(200)
});

export const createTableSchema = z.object({
  organizationId: uuidSchema,
  branchId: uuidSchema,
  name: z.string().min(1).max(40),
  seats: z.coerce.number().int().min(1).max(50).default(4),
  status: z.enum(["free", "occupied", "reserved"]).default("free")
});

export const createProductSchema = z.object({
  organizationId: uuidSchema,
  branchId: uuidSchema,
  categoryId: uuidSchema.optional(),
  name: z.string().min(1).max(180),
  sku: z.string().max(80).optional(),
  price: moneySchema,
  taxRate: z.coerce.number().min(0).max(1).default(0),
  isActive: z.boolean().default(true)
});

export const createOrderSchema = z.object({
  organizationId: uuidSchema,
  branchId: uuidSchema,
  tableId: uuidSchema.optional(),
  type: OrderType,
  notes: z.string().max(1000).optional(),
  items: z.array(
    z.object({
      productId: uuidSchema,
      quantity: z.coerce.number().int().min(1).max(999),
      notes: z.string().max(1000).optional(),
      modifiers: z.array(z.string().min(1).max(120)).default([])
    })
  ).min(1)
});

export const updateOrderStatusSchema = z.object({
  status: OrderStatus
});

export const createPaymentSchema = z.object({
  organizationId: uuidSchema,
  branchId: uuidSchema,
  orderId: uuidSchema,
  amount: moneySchema.refine((value) => value > 0, "amount must be greater than zero"),
  method: PaymentMethod,
  tipAmount: moneySchema.default(0),
  providerRef: z.string().max(180).optional()
});

export const createInventoryItemSchema = z.object({
  organizationId: uuidSchema,
  branchId: uuidSchema,
  name: z.string().min(1).max(180),
  unit: z.string().min(1).max(32),
  minQuantity: z.coerce.number().min(0).default(0)
});

export const createInventoryMovementSchema = z.object({
  organizationId: uuidSchema,
  branchId: uuidSchema,
  inventoryItemId: uuidSchema,
  type: z.enum(["purchase", "sale", "adjustment", "waste"]),
  quantity: z.coerce.number().finite(),
  unitCost: moneySchema.default(0),
  reason: z.string().max(240).optional()
});

export type Role = z.infer<typeof Role>;
export type OrderStatus = z.infer<typeof OrderStatus>;
