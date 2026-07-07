import crypto from "node:crypto";
import { promisify } from "node:util";
import type { FastifyReply, FastifyRequest } from "fastify";
import { eq } from "drizzle-orm";
import { db } from "./db/client.js";
import { sessions, users } from "./db/schema.js";

const scrypt = promisify(crypto.scrypt);

export type AuthUser = {
  id: string;
  organizationId: string;
  branchId: string | null;
  email: string;
  fullName: string;
  role: string;
};

declare module "fastify" {
  interface FastifyRequest {
    user?: AuthUser;
  }
}

const permissions: Record<string, string[]> = {
  owner: ["*"],
  admin: ["*"],
  manager: ["orders:*", "tables:*", "payments:*", "cash:*", "inventory:*", "reports:read", "products:*"],
  cashier: ["orders:read", "payments:*", "cash:*", "tables:read", "products:read", "reports:read"],
  waiter: ["orders:*", "tables:*", "products:read"],
  kitchen: ["orders:read", "orders:update_status", "tables:read"],
  inventory: ["inventory:*", "products:read", "reports:read"],
  viewer: ["orders:read", "tables:read", "products:read", "reports:read", "inventory:read"]
};

export async function hashPassword(password: string) {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = (await scrypt(password, salt, 64)) as Buffer;
  return `${salt}:${hash.toString("hex")}`;
}

export async function verifyPassword(password: string, stored: string) {
  const [salt, hash] = stored.split(":");
  if (!salt || !hash) return false;
  const candidate = (await scrypt(password, salt, 64)) as Buffer;
  return crypto.timingSafeEqual(Buffer.from(hash, "hex"), candidate);
}

export function newToken() {
  return crypto.randomBytes(32).toString("base64url");
}

export function tokenHash(token: string) {
  return crypto.createHash("sha256").update(token).digest("hex");
}

export function can(role: string, permission: string) {
  const owned = permissions[role] ?? [];
  if (owned.includes("*") || owned.includes(permission)) return true;
  const [area] = permission.split(":");
  return owned.includes(`${area}:*`);
}

export function requireAuth(permission?: string) {
  return async (request: FastifyRequest, reply: FastifyReply) => {
    const raw = request.headers.authorization?.replace(/^Bearer\s+/i, "") ?? "";
    const token = raw || (request.query as { token?: string }).token || "";
    if (!token) return reply.code(401).send({ error: "missing_token" });

    const result = await db
      .select({
        id: users.id,
        organizationId: users.organizationId,
        branchId: users.branchId,
        email: users.email,
        fullName: users.fullName,
        role: users.role,
        expiresAt: sessions.expiresAt
      })
      .from(sessions)
      .innerJoin(users, eq(users.id, sessions.userId))
      .where(eq(sessions.tokenHash, tokenHash(token)))
      .limit(1);

    const user = result[0];
    if (!user) return reply.code(401).send({ error: "invalid_token" });

    if (user.expiresAt <= new Date()) return reply.code(401).send({ error: "expired_token" });

    if (permission && !can(user.role, permission)) {
      return reply.code(403).send({ error: "forbidden" });
    }

    request.user = {
      id: user.id,
      organizationId: user.organizationId,
      branchId: user.branchId,
      email: user.email,
      fullName: user.fullName,
      role: user.role
    };
  };
}

export function assertTenant(request: FastifyRequest, organizationId?: string, branchId?: string | null) {
  if (!request.user) throw new Error("missing auth context");
  if (organizationId && organizationId !== request.user.organizationId) {
    const error = new Error("cross_tenant_access");
    (error as Error & { statusCode?: number }).statusCode = 403;
    throw error;
  }
  if (branchId && request.user.branchId && branchId !== request.user.branchId) {
    const error = new Error("cross_branch_access");
    (error as Error & { statusCode?: number }).statusCode = 403;
    throw error;
  }
}
