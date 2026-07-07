import { randomUUID } from "node:crypto";
import { auditLog, syncOutbox } from "./schema.js";

type Db = any;

export async function audit(
  tx: Db,
  input: {
    organizationId?: string | null;
    branchId?: string | null;
    userId?: string | null;
    action: string;
    entityType: string;
    entityId?: string | null;
    metadata?: unknown;
  }
) {
  await tx.insert(auditLog).values({
    id: randomUUID(),
    organizationId: input.organizationId ?? null,
    branchId: input.branchId ?? null,
    userId: input.userId ?? null,
    action: input.action,
    entityType: input.entityType,
    entityId: input.entityId ?? null,
    metadata: input.metadata ?? {}
  });
}

export async function enqueueSync(
  tx: Db,
  input: {
    organizationId: string;
    branchId?: string | null;
    entityType: string;
    entityId: string;
    operation: "insert" | "update" | "delete";
    payload: unknown;
  }
) {
  await tx.insert(syncOutbox).values({
    id: randomUUID(),
    organizationId: input.organizationId,
    branchId: input.branchId ?? null,
    entityType: input.entityType,
    entityId: input.entityId,
    operation: input.operation,
    payload: input.payload
  });
}
