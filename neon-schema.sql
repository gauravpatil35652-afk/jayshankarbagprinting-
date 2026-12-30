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

create index if not exists orders_created_at_idx on public.orders (created_at desc);
create index if not exists orders_status_idx on public.orders (status);
