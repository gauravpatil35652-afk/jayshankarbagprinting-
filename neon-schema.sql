-- Jay Shankar Bag Printing order database
-- Run this once in Neon Console > SQL Editor.
create extension if not exists pgcrypto;

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  order_number text not null unique,
  customer_name varchar(100) not null,
  customer_mobile varchar(20) not null,
  delivery_address text not null,
  print_text text not null default '',
  items jsonb not null check (jsonb_typeof(items) = 'array'),
  status text not null default 'Pending'
    check (status in ('Pending','Confirmed','Processing','Dispatched','Delivered','Cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Private rates, charges and payments entered in admin.html
alter table public.orders add column if not exists cost jsonb;
-- When the owner last sent a payment reminder
alter table public.orders add column if not exists reminded_at timestamptz;
-- Optional email for the quotation, and when it was sent
alter table public.orders add column if not exists customer_email varchar(120) not null default '';
alter table public.orders add column if not exists emailed_at timestamptz;

-- Private settings of the owner: "standard" (saved rates and costs) and "mail" (address of the Gmail script)
create table if not exists public.private_settings (
  key text primary key,
  data jsonb not null,
  updated_at timestamptz not null default now()
);

create index if not exists orders_created_at_idx on public.orders (created_at desc);
create index if not exists orders_status_idx on public.orders (status);

-- Private customer list for admin.html. mobile = digits with country code.
create table if not exists public.customers (
  mobile text primary key check (mobile ~ '^[0-9]{10,15}$'),
  name varchar(100) not null default '',
  shop varchar(100) not null default '',
  business varchar(40) not null default '',
  town varchar(100) not null default '',
  note text not null default '',
  no_messages boolean not null default false,
  reminded_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- What the owner changes in admin.html (Products and Website tabs): products, colours, shop, slides, work, styles, faq, texts
create table if not exists public.site_content (
  key text primary key,
  data jsonb not null,
  updated_at timestamptz not null default now()
);

-- Photos uploaded in admin.html
create table if not exists public.photos (
  id uuid primary key default gen_random_uuid(),
  type text not null,
  data bytea not null,
  created_at timestamptz not null default now()
);

-- The customer's logo and design picture. item_key is the "files" value of the bag in orders.items
create table if not exists public.order_files (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  item_key text not null,
  kind text not null check (kind in ('logo','design')),
  type text not null,
  size integer not null,
  data bytea not null,
  created_at timestamptz not null default now(),
  unique (order_id, item_key, kind)
);


-- The final design the customer approves before printing: one for each order
create table if not exists public.order_proofs (
  order_id uuid primary key references public.orders (id) on delete cascade,
  id uuid not null default gen_random_uuid(),
  type text not null,
  size integer not null,
  data bytea not null,
  state text not null default 'waiting' check (state in ('waiting','approved','change')),
  note text not null default '',
  created_at timestamptz not null default now(),
  answered_at timestamptz
);

-- Website visits: only daily totals, nothing about a person
create table if not exists public.site_visits (
  day date not null,
  kind text not null check (kind in ('page','bag','from')),
  name text not null,
  count integer not null default 0,
  primary key (day, kind, name)
);
