# TacoOS Database

## Motor

PostgreSQL local. El esquema se aplica con Drizzle SQL desde `apps/api/src/db/migrate.ts`.

## Tablas core

- `organizations`
- `branches`
- `devices`
- `users`
- `sessions`
- `restaurant_tables`
- `product_categories`
- `products`
- `orders`
- `order_items`
- `payments`
- `cash_register_sessions`
- `cash_movements`
- `inventory_items`
- `recipes`
- `suppliers`
- `purchases`
- `purchase_items`
- `inventory_movements`
- `audit_log`
- `sync_outbox`

## Sync columns

Tablas operativas incluyen:

- `id uuid primary key`
- `created_at timestamptz`
- `updated_at timestamptz`
- `sync_status text`
- `synced_at timestamptz`
- `device_id uuid`
