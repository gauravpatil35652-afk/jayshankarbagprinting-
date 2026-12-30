-- Jay Shankar Bag Printing: run this in Supabase SQL Editor.
create extension if not exists pgcrypto;

create table if not exists public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null default 'staff' check (role in ('admin','staff'))
);

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  order_number text not null unique,
  customer_name text not null,
  customer_mobile text not null,
  delivery_address text not null,
  print_text text default '',
  items jsonb not null,
  status text not null default 'Pending'
    check (status in ('Pending','Confirmed','Processing','Dispatched','Delivered','Cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
alter table public.orders enable row level security;

-- A customer can submit an order without signing in. Public users cannot read orders.
drop policy if exists "public can submit orders" on public.orders;
create policy "public can submit orders" on public.orders
for insert to anon, authenticated
with check (
  length(trim(customer_name)) between 2 and 100
  and length(regexp_replace(customer_mobile, '[^0-9]', '', 'g')) between 10 and 15
  and length(trim(delivery_address)) between 5 and 1000
  and jsonb_typeof(items) = 'array'
  and jsonb_array_length(items) between 1 and 50
  and status = 'Pending'
);

-- Admin/staff may read and update orders only after their profile is granted access.
drop policy if exists "staff can read orders" on public.orders;
create policy "staff can read orders" on public.orders
for select to authenticated
using (exists (select 1 from public.profiles p where p.user_id = auth.uid() and p.role in ('admin','staff')));

drop policy if exists "staff can update orders" on public.orders;
create policy "staff can update orders" on public.orders
for update to authenticated
using (exists (select 1 from public.profiles p where p.user_id = auth.uid() and p.role in ('admin','staff')))
with check (exists (select 1 from public.profiles p where p.user_id = auth.uid() and p.role in ('admin','staff')));

drop policy if exists "users can read own profile" on public.profiles;
create policy "users can read own profile" on public.profiles
for select to authenticated using (user_id = auth.uid());

-- SETUP AFTER creating your admin user in Supabase Authentication > Users:
-- Replace the email below, then run this one-time statement:
-- insert into public.profiles (user_id, role)
-- select id, 'admin' from auth.users where email = 'YOUR_ADMIN_EMAIL'
-- on conflict (user_id) do update set role = 'admin';
