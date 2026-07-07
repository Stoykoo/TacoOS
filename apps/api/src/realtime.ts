import type { FastifyInstance } from "fastify";
import { requireAuth } from "./security.js";

type SocketClient = {
  readyState: number;
  OPEN: number;
  send: (message: string) => void;
  close: () => void;
  on: (event: "close", listener: () => void) => void;
};

const clients = new Map<string, Set<SocketClient>>();

export function registerRealtime(app: FastifyInstance) {
  app.get("/api/v1/events", { websocket: true, preHandler: requireAuth() }, (socket, request) => {
    const orgId = request.user?.organizationId;
    if (!orgId) return socket.close();
    const set = clients.get(orgId) ?? new Set<SocketClient>();
    set.add(socket);
    clients.set(orgId, set);
    socket.send(JSON.stringify({ type: "connected" }));
    socket.on("close", () => set.delete(socket));
  });
}

export function broadcast(organizationId: string, type: string, payload: unknown) {
  const message = JSON.stringify({ type, payload });
  for (const client of clients.get(organizationId) ?? []) {
    if (client.readyState === client.OPEN) client.send(message);
  }
}
