-- ATMOSFÉRA Café — database schema (PostgreSQL / Supabase)
--
-- All access goes through the Next.js server using the service-role key, so
-- Row Level Security is enabled on every table with no public policies:
-- the anon/public keys can read nothing directly.
--
-- Money is stored as integer cents. Flexible, rarely-queried attributes
-- (localised copy, modifier defaults, art direction) live in `data` jsonb;
-- everything the app filters, sorts or aggregates on is a real column.

create extension if not exists pgcrypto;

-- ───────────── Catalog ─────────────
create table if not exists products (
  id          text primary key,
  kind        text not null check (kind in ('coffee', 'merch')),
  slug        text not null unique,
  category    text not null,
  price       integer not null check (price >= 0),
  available   boolean not null default true,
  sort        integer not null default 0,
  data        jsonb not null default '{}'::jsonb,   -- names, descriptions, modifiers, defaults, gallery…
  updated_at  timestamptz not null default now()
);
create index if not exists products_kind_idx on products (kind, sort);

create table if not exists merch_variants (
  sku         text primary key,
  product_id  text not null references products (id) on delete cascade,
  color       text not null,
  size        text not null,
  stock       integer not null default 0 check (stock >= 0),
  sort        integer not null default 0
);
create index if not exists merch_variants_product_idx on merch_variants (product_id);

-- ───────────── Stores & settings ─────────────
create table if not exists stores (
  id                 text primary key,
  name               text not null,
  address            text not null,
  city               text not null,
  lat                double precision not null,
  lng                double precision not null,
  timezone           text not null,
  hours              jsonb not null,                 -- [{day, open, close, closed?}]
  capacity_per_slot  integer not null default 10 check (capacity_per_slot >= 0),
  base_prep_minutes  integer not null default 6 check (base_prep_minutes >= 0),
  accepting_orders   boolean not null default true,
  phone              text not null default '',
  sort               integer not null default 0
);

create table if not exists settings (
  id    integer primary key default 1 check (id = 1),
  data  jsonb not null                               -- tax rate, fees, tip presets, points per dollar…
);

create table if not exists tiers (
  id         text primary key,
  threshold  integer not null,
  data       jsonb not null
);

create table if not exists rewards (
  id      text primary key,
  points  integer not null check (points >= 0),
  value   integer not null check (value >= 0),
  active  boolean not null default true,
  data    jsonb not null
);

create table if not exists promotions (
  code    text primary key,
  active  boolean not null default true,
  data    jsonb not null
);

-- ───────────── People ─────────────
create table if not exists users (
  id               text primary key,
  email            text not null,
  name             text not null,
  role             text not null default 'customer' check (role in ('customer', 'barista', 'manager', 'owner')),
  password_hash    text not null,
  member_number    text not null unique,
  points           integer not null default 0 check (points >= 0),
  lifetime_points  integer not null default 0 check (lifetime_points >= 0),
  birthday         date,
  store_ids        text[],
  created_at       timestamptz not null default now()
);
create unique index if not exists users_email_idx on users (lower(email));

-- ───────────── Orders ─────────────
create table if not exists orders (
  id                 text primary key,
  number             text not null,
  status             text not null check (status in ('pending_payment', 'received', 'preparing', 'ready', 'completed', 'cancelled', 'refunded')),
  store_id           text not null references stores (id),
  customer_id        text references users (id) on delete set null,
  customer_email     text not null,
  pickup_at          timestamptz not null,
  total              integer not null check (total >= 0),
  payment_intent_id  text not null,
  data               jsonb not null,                 -- full order document (lines, totals, history…)
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);
create index if not exists orders_store_status_idx on orders (store_id, status, pickup_at);
create index if not exists orders_customer_idx on orders (customer_id, created_at desc);
create index if not exists orders_created_idx on orders (created_at desc);
create unique index if not exists orders_intent_idx on orders (payment_intent_id);

create table if not exists gift_cards (
  code             text primary key,
  initial          integer not null check (initial > 0),
  balance          integer not null check (balance >= 0),
  recipient_name   text not null,
  recipient_email  text not null,
  message          text,
  purchased_by     text,
  order_id         text references orders (id) on delete set null,
  created_at       timestamptz not null default now()
);
create index if not exists gift_cards_recipient_idx on gift_cards (lower(recipient_email));

-- ───────────── Atomic helpers ─────────────

-- Decrement stock for every item or change nothing. items: [{"sku": "...", "quantity": 1}]
create or replace function reserve_stock(items jsonb) returns boolean
language plpgsql security definer set search_path = public as $$
declare
  item jsonb;
  have integer;
begin
  for item in select * from jsonb_array_elements(items) loop
    select stock into have from merch_variants where sku = item->>'sku' for update;
    if have is null or have < (item->>'quantity')::int then
      raise exception 'insufficient_stock' using errcode = 'P0001';
    end if;
    update merch_variants set stock = stock - (item->>'quantity')::int where sku = item->>'sku';
  end loop;
  return true;
exception when sqlstate 'P0001' then
  return false;
end $$;

create or replace function release_stock(items jsonb) returns void
language sql security definer set search_path = public as $$
  update merch_variants v set stock = v.stock + (i->>'quantity')::int
  from jsonb_array_elements(items) i where v.sku = i->>'sku';
$$;

create or replace function debit_gift_card(card_code text, amount integer) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  update gift_cards set balance = balance - amount where code = card_code and balance >= amount;
  return found;
end $$;

create or replace function adjust_points(user_id text, delta integer, lifetime_delta integer) returns void
language sql security definer set search_path = public as $$
  update users set points = greatest(0, points + delta), lifetime_points = greatest(0, lifetime_points + lifetime_delta) where id = user_id;
$$;

revoke all on function reserve_stock(jsonb), release_stock(jsonb), debit_gift_card(text, integer), adjust_points(text, integer, integer) from public, anon, authenticated;

-- ───────────── Row Level Security ─────────────
alter table products        enable row level security;
alter table merch_variants  enable row level security;
alter table stores          enable row level security;
alter table settings        enable row level security;
alter table tiers           enable row level security;
alter table rewards         enable row level security;
alter table promotions      enable row level security;
alter table users           enable row level security;
alter table orders          enable row level security;
alter table gift_cards      enable row level security;
-- No policies on purpose: only the server (service role) reads and writes.
