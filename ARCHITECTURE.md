# TacoOS Architecture

## Topologia

Cada sucursal corre un Local Edge Server con PostgreSQL, API, WebSocket y cola de sync. La nube recibe cambios para analitica, respaldo y multi-sucursal.

## Apps

- `apps/api`: Node.js, TypeScript, Fastify, Drizzle ORM, Zod, WebSockets y OpenAPI.
- `apps/web`: Vite, React 19, Tailwind CSS 4, TanStack Query, Zustand y PWA.
- `packages/shared`: contratos Zod compartidos.

## Runtime local

El POS habla con `apps/api`. La API lee/escribe PostgreSQL local y emite eventos por WebSocket. Si internet cae, la operacion continua contra la red local.

## Sync cloud

Cada escritura critica crea registro en `sync_outbox`. El sync engine envia cambios pendientes, recibe cambios remotos y aplica reglas de conflicto por dominio.
