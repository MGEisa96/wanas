-- Wanas commerce schema: products, categories, orders, settings, admins, logs

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------------
-- Tables (created before helper functions that reference them)
-- ---------------------------------------------------------------------------
create table if not exists public.admins (
  uid uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  role text not null default 'admin' check (role in ('owner', 'admin')),
  created_by text not null default '',
  created_at timestamptz not null default now(),
  last_seen_at timestamptz
);

create table if not exists public.store_settings (
  id text primary key default 'store',
  data jsonb not null default '{}'::jsonb,
  updated_at bigint not null default (extract(epoch from now()) * 1000)::bigint
);

create table if not exists public.products (
  id text primary key,
  name jsonb not null default '{"ar":"","en":""}'::jsonb,
  slug text not null unique,
  description jsonb not null default '{"ar":"","en":""}'::jsonb,
  price numeric not null default 0,
  compare_at_price numeric,
  images text[] not null default array[]::text[],
  category_ids text[] not null default array[]::text[],
  stock integer not null default 0 check (stock >= 0),
  status text not null default 'active' check (status in ('active', 'draft')),
  tags text[] not null default array[]::text[],
  featured boolean not null default false,
  created_at bigint not null default (extract(epoch from now()) * 1000)::bigint,
  updated_at bigint not null default (extract(epoch from now()) * 1000)::bigint
);

create table if not exists public.categories (
  id text primary key,
  name jsonb not null default '{"ar":"","en":""}'::jsonb,
  slug text not null unique,
  sort integer not null default 0,
  visible boolean not null default true
);

create table if not exists public.orders (
  id text primary key,
  number text not null,
  items jsonb not null default '[]'::jsonb,
  customer jsonb not null default '{}'::jsonb,
  fulfillment text not null check (fulfillment in ('delivery', 'pickup')),
  payment_method text not null check (payment_method in ('cod', 'instapay', 'whatsapp')),
  status text not null default 'new'
    check (status in ('new', 'confirmed', 'preparing', 'shipped', 'done', 'cancelled')),
  totals jsonb not null default '{}'::jsonb,
  lang text not null default 'ar' check (lang in ('ar', 'en')),
  created_at bigint not null default (extract(epoch from now()) * 1000)::bigint
);

create index if not exists orders_created_at_idx on public.orders (created_at desc);

create table if not exists public.audit_settings (
  id text primary key default 'default',
  retention_days integer not null default 7
);

insert into public.audit_settings (id, retention_days)
values ('default', 7)
on conflict (id) do nothing;

create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_uid text not null default '',
  actor_email text not null default '',
  action text not null,
  summary text not null default '',
  details text[] not null default array[]::text[],
  created_at timestamptz not null default now()
);

create index if not exists audit_logs_created_at_idx on public.audit_logs (created_at desc);

create table if not exists public.error_logs (
  id uuid primary key default gen_random_uuid(),
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists error_logs_created_at_idx on public.error_logs (created_at desc);

insert into public.store_settings (id, data)
values ('store', '{}'::jsonb)
on conflict (id) do nothing;

-- ---------------------------------------------------------------------------
-- Helpers (after tables exist)
-- ---------------------------------------------------------------------------
create or replace function public.is_owner()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    lower((auth.jwt() ->> 'email')),
    ''
  ) = 'mge3696@gmail.com';
$$;

create or replace function public.is_staff()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.is_owner()
    or exists (
      select 1 from public.admins a where a.uid = auth.uid()
    );
$$;

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------
alter table public.admins enable row level security;
alter table public.store_settings enable row level security;
alter table public.products enable row level security;
alter table public.categories enable row level security;
alter table public.orders enable row level security;
alter table public.audit_settings enable row level security;
alter table public.audit_logs enable row level security;
alter table public.error_logs enable row level security;

-- Admins
drop policy if exists admins_select on public.admins;
create policy admins_select on public.admins
  for select using (public.is_staff());

drop policy if exists admins_insert on public.admins;
create policy admins_insert on public.admins
  for insert with check (public.is_staff());

drop policy if exists admins_update on public.admins;
create policy admins_update on public.admins
  for update using (public.is_staff());

drop policy if exists admins_delete on public.admins;
create policy admins_delete on public.admins
  for delete using (public.is_owner());

-- Store settings: public read, staff write
drop policy if exists store_settings_select on public.store_settings;
create policy store_settings_select on public.store_settings
  for select using (true);

drop policy if exists store_settings_write on public.store_settings;
create policy store_settings_write on public.store_settings
  for all using (public.is_staff()) with check (public.is_staff());

-- Products: public read, staff write
drop policy if exists products_select on public.products;
create policy products_select on public.products
  for select using (true);

drop policy if exists products_write on public.products;
create policy products_write on public.products
  for all using (public.is_staff()) with check (public.is_staff());

-- Categories
drop policy if exists categories_select on public.categories;
create policy categories_select on public.categories
  for select using (true);

drop policy if exists categories_write on public.categories;
create policy categories_write on public.categories
  for all using (public.is_staff()) with check (public.is_staff());

-- Orders: staff read/update/delete; create only via place_order RPC (no direct insert for anon)
drop policy if exists orders_staff_select on public.orders;
create policy orders_staff_select on public.orders
  for select using (public.is_staff());

drop policy if exists orders_staff_update on public.orders;
create policy orders_staff_update on public.orders
  for update using (public.is_staff());

drop policy if exists orders_owner_delete on public.orders;
create policy orders_owner_delete on public.orders
  for delete using (public.is_owner());

-- Audit
drop policy if exists audit_settings_staff on public.audit_settings;
create policy audit_settings_staff on public.audit_settings
  for all using (public.is_staff()) with check (public.is_staff());

drop policy if exists audit_logs_staff on public.audit_logs;
create policy audit_logs_staff on public.audit_logs
  for all using (public.is_staff()) with check (public.is_staff());

-- Error logs: anyone can insert (client ingest); staff read/delete
drop policy if exists error_logs_insert on public.error_logs;
create policy error_logs_insert on public.error_logs
  for insert with check (true);

drop policy if exists error_logs_staff on public.error_logs;
create policy error_logs_staff on public.error_logs
  for select using (public.is_staff());

drop policy if exists error_logs_staff_delete on public.error_logs;
create policy error_logs_staff_delete on public.error_logs
  for delete using (public.is_staff());

-- ---------------------------------------------------------------------------
-- place_order RPC (transactional stock + order)
-- ---------------------------------------------------------------------------
create or replace function public.place_order(payload jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_items jsonb;
  v_customer jsonb;
  v_fulfillment text;
  v_payment text;
  v_lang text;
  v_name text;
  v_phone text;
  v_city text;
  v_address text;
  v_notes text;
  v_qty int;
  v_product_id text;
  v_product public.products%rowtype;
  v_line_items jsonb := '[]'::jsonb;
  v_subtotal numeric := 0;
  v_shipping numeric := 0;
  v_settings jsonb;
  v_order_id text;
  v_number text;
  v_created_at bigint;
  v_order jsonb;
  r record;
begin
  if payload is null or jsonb_typeof(payload) <> 'object' then
    raise exception 'invalid_payload';
  end if;

  v_customer := payload -> 'customer';
  v_items := payload -> 'items';
  if v_customer is null or jsonb_typeof(v_customer) <> 'object' then
    raise exception 'invalid_payload';
  end if;
  if v_items is null or jsonb_typeof(v_items) <> 'array' or jsonb_array_length(v_items) = 0 then
    raise exception 'empty_cart';
  end if;

  v_name := trim(coalesce(v_customer ->> 'name', ''));
  v_phone := trim(coalesce(v_customer ->> 'phone', ''));
  v_city := trim(coalesce(v_customer ->> 'city', ''));
  v_address := trim(coalesce(v_customer ->> 'address', ''));
  v_notes := left(trim(coalesce(v_customer ->> 'notes', '')), 500);
  v_fulfillment := case when payload ->> 'fulfillment' = 'pickup' then 'pickup' else 'delivery' end;
  v_lang := case when payload ->> 'lang' = 'en' then 'en' else 'ar' end;
  v_payment := coalesce(payload ->> 'paymentMethod', 'cod');

  if v_name = '' or char_length(v_name) > 120 then
    raise exception 'invalid_name';
  end if;
  if v_phone = '' then
    raise exception 'invalid_phone';
  end if;
  if v_fulfillment = 'delivery' and (v_city = '' or v_address = '') then
    raise exception 'invalid_address';
  end if;

  select data into v_settings from public.store_settings where id = 'store';
  if v_settings is null then
    v_settings := '{}'::jsonb;
  end if;

  if v_payment = 'instapay' and coalesce((v_settings #>> '{instapay,enabled}')::boolean, true) then
    v_payment := 'instapay';
  elsif v_payment = 'whatsapp' and coalesce((v_settings #>> '{whatsappCheckout,enabled}')::boolean, true) then
    v_payment := 'whatsapp';
  elsif v_payment = 'cod' and coalesce((v_settings #>> '{cod,enabled}')::boolean, true) then
    v_payment := 'cod';
  elsif coalesce((v_settings #>> '{whatsappCheckout,enabled}')::boolean, true) then
    v_payment := 'whatsapp';
  elsif coalesce((v_settings #>> '{cod,enabled}')::boolean, true) then
    v_payment := 'cod';
  else
    v_payment := 'instapay';
  end if;

  -- Aggregate quantities into a jsonb object { productId: qty }
  declare
    v_qty_map jsonb := '{}'::jsonb;
    v_existing int;
  begin
    for r in
      select
        trim(coalesce(elem ->> 'productId', '')) as product_id,
        floor(coalesce((elem ->> 'qty')::numeric, 0))::int as qty
      from jsonb_array_elements(v_items) as elem
    loop
      if r.product_id = '' then
        raise exception 'product_unavailable';
      end if;
      if r.qty < 1 or r.qty > 99 then
        raise exception 'invalid_qty';
      end if;
      v_existing := coalesce((v_qty_map ->> r.product_id)::int, 0) + r.qty;
      if v_existing > 99 then
        raise exception 'invalid_qty';
      end if;
      v_qty_map := v_qty_map || jsonb_build_object(r.product_id, v_existing);
    end loop;

    for r in
      select key as product_id, value::int as qty
      from jsonb_each_text(v_qty_map)
    loop
      select * into v_product from public.products where id = r.product_id for update;
      if not found or v_product.status <> 'active' then
        raise exception 'product_unavailable';
      end if;
      if v_product.stock < r.qty then
        raise exception 'out_of_stock';
      end if;

      v_line_items := v_line_items || jsonb_build_array(jsonb_build_object(
        'productId', v_product.id,
        'name', v_product.name,
        'price', v_product.price,
        'qty', r.qty,
        'image', coalesce(v_product.images[1], '/assets/logo.jpeg')
      ));
      v_subtotal := v_subtotal + (v_product.price * r.qty);

      update public.products
        set stock = stock - r.qty,
            updated_at = (extract(epoch from now()) * 1000)::bigint
        where id = v_product.id;
    end loop;
  end;

  if coalesce((v_settings #>> '{shipping,enabled}')::boolean, true)
     and v_fulfillment = 'delivery' then
    if v_subtotal >= coalesce((v_settings #>> '{shipping,freeOver}')::numeric, 999999) then
      v_shipping := 0;
    else
      v_shipping := coalesce((v_settings #>> '{shipping,flatFee}')::numeric, 0);
    end if;
  else
    v_shipping := 0;
  end if;

  v_order_id := 'ord_' || to_hex((extract(epoch from now()) * 1000)::bigint) || '_' || substr(md5(random()::text), 1, 6);
  v_number := 'W' || to_char(now(), 'YYMMDD') || '-' || (100 + floor(random() * 900))::int;
  v_created_at := (extract(epoch from now()) * 1000)::bigint;

  v_order := jsonb_build_object(
    'id', v_order_id,
    'number', v_number,
    'items', v_line_items,
    'customer', jsonb_build_object(
      'name', v_name,
      'phone', v_phone,
      'city', v_city,
      'address', v_address,
      'notes', v_notes
    ),
    'fulfillment', v_fulfillment,
    'paymentMethod', v_payment,
    'status', 'new',
    'totals', jsonb_build_object(
      'subtotal', v_subtotal,
      'shipping', v_shipping,
      'total', v_subtotal + v_shipping
    ),
    'lang', v_lang,
    'createdAt', v_created_at
  );

  insert into public.orders (
    id, number, items, customer, fulfillment, payment_method, status, totals, lang, created_at
  ) values (
    v_order_id,
    v_number,
    v_line_items,
    v_order -> 'customer',
    v_fulfillment,
    v_payment,
    'new',
    v_order -> 'totals',
    v_lang,
    v_created_at
  );

  return v_order;
end;
$$;

grant execute on function public.place_order(jsonb) to anon, authenticated, service_role;

-- Realtime (ignore if already members)
do $$
declare
  t text;
begin
  foreach t in array array[
    'products', 'categories', 'orders', 'store_settings',
    'admins', 'audit_logs', 'audit_settings', 'error_logs'
  ]
  loop
    begin
      execute format(
        'alter publication supabase_realtime add table public.%I',
        t
      );
    exception when duplicate_object then
      null;
    end;
  end loop;
end $$;

-- Storage bucket for fallback uploads (Cloudinary remains primary)
insert into storage.buckets (id, name, public)
values ('wanas', 'wanas', true)
on conflict (id) do nothing;

drop policy if exists wanas_public_read on storage.objects;
create policy wanas_public_read on storage.objects
  for select using (bucket_id = 'wanas');

drop policy if exists wanas_staff_write on storage.objects;
create policy wanas_staff_write on storage.objects
  for insert with check (
    bucket_id = 'wanas' and public.is_staff()
  );

drop policy if exists wanas_staff_update on storage.objects;
create policy wanas_staff_update on storage.objects
  for update using (bucket_id = 'wanas' and public.is_staff());

drop policy if exists wanas_staff_delete on storage.objects;
create policy wanas_staff_delete on storage.objects
  for delete using (bucket_id = 'wanas' and public.is_staff());
