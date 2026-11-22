-- Fasa 1: teras order Ayasha Bloom
-- Jadual: customers, orders, payments, order_events
-- Semua staf yang log masuk (authenticated) boleh baca dan tulis semua data.

create type order_status as enum (
  'inquiry',
  'quotation',
  'confirmed',
  'assembly',
  'siap',
  'dihantar',
  'selesai',
  'batal'
);

create type order_source as enum ('manual', 'katalog', 'whatsapp', 'instagram', 'tiktok', 'lain');
create type fulfilment_method as enum ('pickup', 'hantar', 'kurier');
create type payment_kind as enum ('deposit', 'baki', 'penuh');
create type payment_method as enum ('transfer', 'duitnow', 'tunai', 'lain');

create table customers (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  phone text not null unique,
  address text,
  notes text,
  created_at timestamptz not null default now()
);

create sequence order_no_seq start 1001;

create table orders (
  id uuid primary key default gen_random_uuid(),
  order_no text not null unique default ('AB-' || nextval('order_no_seq')::text),
  customer_id uuid not null references customers (id) on delete restrict,
  source order_source not null default 'manual',
  design text not null,
  details text,
  card_message text,
  due_date date not null,
  fulfilment fulfilment_method not null default 'pickup',
  delivery_address text,
  tracking_no text,
  item_price numeric(10, 2) not null default 0 check (item_price >= 0),
  delivery_fee numeric(10, 2) not null default 0 check (delivery_fee >= 0),
  total numeric(10, 2) generated always as (item_price + delivery_fee) stored,
  status order_status not null default 'inquiry',
  notes text,
  created_by uuid references auth.users (id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index orders_due_date_idx on orders (due_date);
create index orders_status_idx on orders (status);
create index orders_customer_idx on orders (customer_id);

create table payments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references orders (id) on delete cascade,
  amount numeric(10, 2) not null check (amount > 0),
  kind payment_kind not null,
  method payment_method not null default 'transfer',
  paid_at date not null default current_date,
  receipt_path text,
  note text,
  created_by uuid references auth.users (id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);

create index payments_order_idx on payments (order_id);

create table order_events (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references orders (id) on delete cascade,
  status order_status,
  note text not null,
  created_by uuid references auth.users (id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);

create index order_events_order_idx on order_events (order_id, created_at desc);

-- updated_at automatik
create function set_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger orders_set_updated_at
before update on orders
for each row execute function set_updated_at();

-- Rekod sejarah bila order dicipta atau status berubah
create function log_order_status() returns trigger
language plpgsql as $$
begin
  if tg_op = 'INSERT' then
    insert into order_events (order_id, status, note)
    values (new.id, new.status, 'Order dicipta');
  elsif new.status is distinct from old.status then
    insert into order_events (order_id, status, note)
    values (new.id, new.status, 'Status: ' || old.status || ' → ' || new.status);
  end if;
  return new;
end;
$$;

create trigger orders_log_status
after insert or update of status on orders
for each row execute function log_order_status();

-- Ringkasan bayaran setiap order
create view order_summaries with (security_invoker = true) as
select
  o.*,
  c.name as customer_name,
  c.phone as customer_phone,
  coalesce(p.paid, 0)::numeric(10, 2) as paid,
  (o.total - coalesce(p.paid, 0))::numeric(10, 2) as balance
from orders o
join customers c on c.id = o.customer_id
left join (
  select order_id, sum(amount) as paid from payments group by order_id
) p on p.order_id = o.id;

-- Row level security: staf yang log masuk sahaja
alter table customers enable row level security;
alter table orders enable row level security;
alter table payments enable row level security;
alter table order_events enable row level security;

create policy "staf boleh semua" on customers for all to authenticated using (true) with check (true);
create policy "staf boleh semua" on orders for all to authenticated using (true) with check (true);
create policy "staf boleh semua" on payments for all to authenticated using (true) with check (true);
create policy "staf boleh semua" on order_events for all to authenticated using (true) with check (true);

-- Storage untuk resit bayaran (private)
insert into storage.buckets (id, name, public) values ('resit', 'resit', false)
on conflict (id) do nothing;

create policy "staf baca resit" on storage.objects for select to authenticated
  using (bucket_id = 'resit');
create policy "staf upload resit" on storage.objects for insert to authenticated
  with check (bucket_id = 'resit');
