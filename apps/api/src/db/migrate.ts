import { pool } from "./client.js";

const sql = `
create extension if not exists pgcrypto;

create or replace function set_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

create table if not exists organizations (
  id uuid primary key,
  name text not null,
  sync_status text not null default 'pending' check (sync_status in ('pending','synced','conflict')),
  synced_at timestamptz,
  device_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists branches (
  id uuid primary key,
  organization_id uuid not null references organizations(id),
  name text not null,
  address text,
  sync_status text not null default 'pending' check (sync_status in ('pending','synced','conflict')),
  synced_at timestamptz,
  device_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists devices (
  id uuid primary key,
  organization_id uuid references organizations(id),
  branch_id uuid references branches(id),
  name text not null,
  last_seen_at timestamptz,
  sync_status text not null default 'pending' check (sync_status in ('pending','synced','conflict')),
  synced_at timestamptz,
  device_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists users (
  id uuid primary key,
  organization_id uuid not null references organizations(id),
  branch_id uuid references branches(id),
  email text not null unique,
  full_name text not null,
  role text not null check (role in ('owner','admin','manager','cashier','waiter','kitchen','inventory','viewer')),
  password_hash text not null,
  is_active boolean not null default true,
  sync_status text not null default 'pending' check (sync_status in ('pending','synced','conflict')),
  synced_at timestamptz,
  device_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists sessions (
  id uuid primary key,
  user_id uuid not null references users(id),
  token_hash text not null unique,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

create table if not exists restaurant_tables (
  id uuid primary key,
  organization_id uuid not null references organizations(id),
  branch_id uuid not null references branches(id),
  name text not null,
  seats integer not null default 4 check (seats > 0),
  status text not null default 'free' check (status in ('free','occupied','reserved')),
  active_order_id uuid,
  waiter_id uuid references users(id),
  occupied_at timestamptz,
  sync_status text not null default 'pending' check (sync_status in ('pending','synced','conflict')),
  synced_at timestamptz,
  device_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists product_categories (
  id uuid primary key,
  organization_id uuid not null references organizations(id),
  branch_id uuid not null references branches(id),
  name text not null,
  sync_status text not null default 'pending' check (sync_status in ('pending','synced','conflict')),
  synced_at timestamptz,
  device_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists products (
  id uuid primary key,
  organization_id uuid not null references organizations(id),
  branch_id uuid not null references branches(id),
  category_id uuid references product_categories(id),
  name text not null,
  sku text,
  price numeric(12,2) not null check (price >= 0),
  tax_rate numeric(5,4) not null default 0 check (tax_rate >= 0 and tax_rate <= 1),
  is_active boolean not null default true,
  sync_status text not null default 'pending' check (sync_status in ('pending','synced','conflict')),
  synced_at timestamptz,
  device_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists orders (
  id uuid primary key,
  organization_id uuid not null references organizations(id),
  branch_id uuid not null references branches(id),
  table_id uuid references restaurant_tables(id),
  created_by uuid not null references users(id),
  type text not null check (type in ('table','takeaway','delivery')),
  status text not null default 'created' check (status in ('created','sent_to_kitchen','preparing','ready','delivered','paid','cancelled')),
  subtotal numeric(12,2) not null default 0,
  tax_total numeric(12,2) not null default 0,
  discount_total numeric(12,2) not null default 0,
  tip_total numeric(12,2) not null default 0,
  total numeric(12,2) not null default 0,
  notes text,
  sent_to_kitchen_at timestamptz,
  paid_at timestamptz,
  cancelled_at timestamptz,
  sync_status text not null default 'pending' check (sync_status in ('pending','synced','conflict')),
  synced_at timestamptz,
  device_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'restaurant_tables_active_order_fk'
  ) then
    alter table restaurant_tables
      add constraint restaurant_tables_active_order_fk
      foreign key (active_order_id) references orders(id) deferrable initially deferred;
  end if;
end $$;

create table if not exists order_items (
  id uuid primary key,
  organization_id uuid not null references organizations(id),
  branch_id uuid not null references branches(id),
  order_id uuid not null references orders(id),
  product_id uuid not null references products(id),
  product_name text not null,
  quantity integer not null check (quantity > 0),
  unit_price numeric(12,2) not null,
  tax_rate numeric(5,4) not null default 0,
  line_total numeric(12,2) not null,
  modifiers jsonb not null default '[]'::jsonb,
  notes text,
  sync_status text not null default 'pending' check (sync_status in ('pending','synced','conflict')),
  synced_at timestamptz,
  device_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists payments (
  id uuid primary key,
  organization_id uuid not null references organizations(id),
  branch_id uuid not null references branches(id),
  order_id uuid not null references orders(id),
  user_id uuid not null references users(id),
  amount numeric(12,2) not null check (amount > 0),
  tip_amount numeric(12,2) not null default 0,
  method text not null check (method in ('cash','card','transfer','terminal','other')),
  provider_ref text,
  paid_at timestamptz not null default now(),
  sync_status text not null default 'pending' check (sync_status in ('pending','synced','conflict')),
  synced_at timestamptz,
  device_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists cash_register_sessions (
  id uuid primary key,
  organization_id uuid not null references organizations(id),
  branch_id uuid not null references branches(id),
  opened_by uuid not null references users(id),
  closed_by uuid references users(id),
  opening_amount numeric(12,2) not null default 0,
  expected_amount numeric(12,2),
  actual_amount numeric(12,2),
  difference_amount numeric(12,2),
  opened_at timestamptz not null default now(),
  closed_at timestamptz,
  sync_status text not null default 'pending' check (sync_status in ('pending','synced','conflict')),
  synced_at timestamptz,
  device_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists cash_movements (
  id uuid primary key,
  organization_id uuid not null references organizations(id),
  branch_id uuid not null references branches(id),
  session_id uuid not null references cash_register_sessions(id),
  user_id uuid not null references users(id),
  type text not null check (type in ('sale','expense','withdrawal','deposit','adjustment')),
  amount numeric(12,2) not null,
  reason text,
  sync_status text not null default 'pending' check (sync_status in ('pending','synced','conflict')),
  synced_at timestamptz,
  device_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists inventory_items (
  id uuid primary key,
  organization_id uuid not null references organizations(id),
  branch_id uuid not null references branches(id),
  name text not null,
  unit text not null,
  min_quantity numeric(12,3) not null default 0,
  sync_status text not null default 'pending' check (sync_status in ('pending','synced','conflict')),
  synced_at timestamptz,
  device_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists recipes (
  id uuid primary key,
  organization_id uuid not null references organizations(id),
  branch_id uuid not null references branches(id),
  product_id uuid not null references products(id),
  inventory_item_id uuid not null references inventory_items(id),
  quantity numeric(12,3) not null check (quantity > 0),
  sync_status text not null default 'pending' check (sync_status in ('pending','synced','conflict')),
  synced_at timestamptz,
  device_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists suppliers (
  id uuid primary key,
  organization_id uuid not null references organizations(id),
  branch_id uuid not null references branches(id),
  name text not null,
  phone text,
  email text,
  sync_status text not null default 'pending' check (sync_status in ('pending','synced','conflict')),
  synced_at timestamptz,
  device_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists purchases (
  id uuid primary key,
  organization_id uuid not null references organizations(id),
  branch_id uuid not null references branches(id),
  supplier_id uuid references suppliers(id),
  user_id uuid not null references users(id),
  total numeric(12,2) not null default 0,
  purchased_at timestamptz not null default now(),
  sync_status text not null default 'pending' check (sync_status in ('pending','synced','conflict')),
  synced_at timestamptz,
  device_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists purchase_items (
  id uuid primary key,
  organization_id uuid not null references organizations(id),
  branch_id uuid not null references branches(id),
  purchase_id uuid not null references purchases(id),
  inventory_item_id uuid not null references inventory_items(id),
  quantity numeric(12,3) not null check (quantity > 0),
  unit_cost numeric(12,2) not null default 0,
  line_total numeric(12,2) not null,
  sync_status text not null default 'pending' check (sync_status in ('pending','synced','conflict')),
  synced_at timestamptz,
  device_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists inventory_movements (
  id uuid primary key,
  organization_id uuid not null references organizations(id),
  branch_id uuid not null references branches(id),
  inventory_item_id uuid not null references inventory_items(id),
  order_id uuid references orders(id),
  user_id uuid references users(id),
  type text not null check (type in ('purchase','sale','adjustment','waste')),
  quantity numeric(12,3) not null,
  unit_cost numeric(12,2) not null default 0,
  reason text,
  sync_status text not null default 'pending' check (sync_status in ('pending','synced','conflict')),
  synced_at timestamptz,
  device_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists audit_log (
  id uuid primary key,
  organization_id uuid references organizations(id),
  branch_id uuid references branches(id),
  user_id uuid references users(id),
  action text not null,
  entity_type text not null,
  entity_id uuid,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists sync_outbox (
  id uuid primary key,
  organization_id uuid not null references organizations(id),
  branch_id uuid references branches(id),
  entity_type text not null,
  entity_id uuid not null,
  operation text not null check (operation in ('insert','update','delete')),
  payload jsonb not null,
  status text not null default 'pending' check (status in ('pending','synced','conflict')),
  attempts integer not null default 0,
  last_error text,
  created_at timestamptz not null default now(),
  synced_at timestamptz
);

create index if not exists branches_org_idx on branches(organization_id);
create index if not exists tables_branch_idx on restaurant_tables(branch_id);
create index if not exists products_branch_idx on products(branch_id);
create index if not exists orders_branch_status_idx on orders(branch_id, status);
create index if not exists order_items_order_idx on order_items(order_id);
create index if not exists payments_order_idx on payments(order_id);
create index if not exists inventory_movements_item_idx on inventory_movements(inventory_item_id);
create index if not exists sync_outbox_status_idx on sync_outbox(status);

create or replace view inventory_balances as
select
  i.id as inventory_item_id,
  i.organization_id,
  i.branch_id,
  i.name,
  i.unit,
  i.min_quantity,
  coalesce(sum(m.quantity), 0)::numeric(12,3) as quantity
from inventory_items i
left join inventory_movements m on m.inventory_item_id = i.id
group by i.id;
`;

await pool.query(sql);

const tablesWithUpdatedAt = [
  "organizations",
  "branches",
  "devices",
  "users",
  "restaurant_tables",
  "product_categories",
  "products",
  "orders",
  "order_items",
  "payments",
  "cash_register_sessions",
  "cash_movements",
  "inventory_items",
  "recipes",
  "suppliers",
  "purchases",
  "purchase_items",
  "inventory_movements"
];

for (const table of tablesWithUpdatedAt) {
  await pool.query(`
    drop trigger if exists ${table}_updated_at on ${table};
    create trigger ${table}_updated_at
    before update on ${table}
    for each row execute function set_updated_at();
  `);
}

console.log("database schema ready");
await pool.end();
