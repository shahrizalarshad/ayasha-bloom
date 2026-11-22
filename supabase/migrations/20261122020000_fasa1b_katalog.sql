-- Fasa 1B: katalog produk, tetapan kedai, tarikh tutup, dan order dari pelanggan.
-- Pelanggan (anon) hanya boleh baca produk aktif dan tetapan kedai, serta hantar
-- order melalui fungsi submit_public_order(). Mereka tidak boleh baca order.

-- ---------------------------------------------------------------- jadual
create table product_categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  sort int not null default 0,
  created_at timestamptz not null default now()
);

create table products (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null,
  category_id uuid references product_categories (id) on delete set null,
  description text,
  price numeric(10, 2) not null default 0 check (price >= 0),
  price_from boolean not null default false,
  image_path text,
  active boolean not null default true,
  sort int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index products_category_idx on products (category_id);

create trigger products_set_updated_at
before update on products
for each row execute function set_updated_at();

create table shop_settings (
  id int primary key default 1 check (id = 1),
  accepting_orders boolean not null default true,
  whatsapp_phone text,
  bank_name text,
  bank_account_name text,
  bank_account_no text,
  duitnow_qr_path text,
  deposit_percent int not null default 50 check (deposit_percent between 0 and 100),
  daily_order_limit int not null default 5 check (daily_order_limit >= 0),
  lead_days int not null default 2 check (lead_days >= 0),
  delivery_fee numeric(10, 2) not null default 0 check (delivery_fee >= 0),
  order_note text,
  updated_at timestamptz not null default now()
);

insert into shop_settings (id) values (1);

create trigger shop_settings_set_updated_at
before update on shop_settings
for each row execute function set_updated_at();

create table closed_dates (
  day date primary key,
  reason text,
  created_at timestamptz not null default now()
);

alter table orders add column product_id uuid references products (id) on delete set null;

-- order_summaries ikut kolum orders (o.*), jadi cipta semula supaya product_id ada.
drop view order_summaries;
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

-- ---------------------------------------------------------------- RLS
alter table product_categories enable row level security;
alter table products enable row level security;
alter table shop_settings enable row level security;
alter table closed_dates enable row level security;

create policy "awam baca kategori" on product_categories for select to anon, authenticated
  using (true);
create policy "staf urus kategori" on product_categories for all to authenticated
  using ((select is_staff())) with check ((select is_staff()));

create policy "awam baca produk aktif" on products for select to anon, authenticated
  using (active);
create policy "staf urus produk" on products for all to authenticated
  using ((select is_staff())) with check ((select is_staff()));

create policy "awam baca tetapan" on shop_settings for select to anon, authenticated
  using (true);
create policy "staf ubah tetapan" on shop_settings for update to authenticated
  using ((select is_staff())) with check ((select is_staff()));

create policy "awam baca tarikh tutup" on closed_dates for select to anon, authenticated
  using (true);
create policy "staf urus tarikh tutup" on closed_dates for all to authenticated
  using ((select is_staff())) with check ((select is_staff()));

-- ---------------------------------------------------------------- storage
-- Gambar produk dan QR DuitNow: awam boleh lihat, staf sahaja boleh tukar.
insert into storage.buckets (id, name, public) values ('produk', 'produk', true)
on conflict (id) do nothing;

create policy "staf upload produk" on storage.objects for insert to authenticated
  with check (bucket_id = 'produk' and (select public.is_staff()));
create policy "staf ubah produk" on storage.objects for update to authenticated
  using (bucket_id = 'produk' and (select public.is_staff()));
create policy "staf padam produk" on storage.objects for delete to authenticated
  using (bucket_id = 'produk' and (select public.is_staff()));

-- ---------------------------------------------------------------- fungsi awam
-- Tarikh yang sudah penuh dalam julat (tanpa dedah butiran order).
create function public_full_dates(p_from date, p_to date) returns setof date
language sql stable security definer set search_path = ''
as $$
  select o.due_date
  from public.orders o
  where o.due_date between p_from and least(p_to, p_from + 120)
    and o.status <> 'batal'
  group by o.due_date
  having count(*) >= (select daily_order_limit from public.shop_settings where id = 1);
$$;

-- Hantar order dari katalog. Semua semakan dibuat di sini supaya pelanggan
-- tidak perlu akses terus ke jadual orders/customers.
create function submit_public_order(
  p_product_id uuid,
  p_name text,
  p_phone text,
  p_due_date date,
  p_fulfilment public.fulfilment_method,
  p_address text,
  p_details text,
  p_card_message text
) returns table (order_id uuid, order_no text)
language plpgsql volatile security definer set search_path = ''
as $$
#variable_conflict use_column
declare
  s public.shop_settings;
  prod public.products;
  today date := (now() at time zone 'Asia/Kuala_Lumpur')::date;
  v_phone text := regexp_replace(coalesce(p_phone, ''), '\D', '', 'g');
  v_customer uuid;
  v_order uuid;
  v_no text;
begin
  select * into s from public.shop_settings where id = 1;
  if not s.accepting_orders then
    raise exception 'Maaf, kami tidak menerima order buat masa ini.' using errcode = 'P0001';
  end if;

  select * into prod from public.products where id = p_product_id and active;
  if not found then
    raise exception 'Produk tidak dijumpai.' using errcode = 'P0001';
  end if;

  p_name := btrim(coalesce(p_name, ''));
  if length(p_name) < 2 or length(p_name) > 80 then
    raise exception 'Sila isi nama.' using errcode = 'P0001';
  end if;

  if v_phone like '0%' then v_phone := '6' || v_phone;
  elsif v_phone like '1%' and length(v_phone) between 9 and 10 then v_phone := '60' || v_phone;
  end if;
  if length(v_phone) < 10 or length(v_phone) > 13 then
    raise exception 'No. telefon tidak sah.' using errcode = 'P0001';
  end if;

  if p_due_date is null or p_due_date < today + s.lead_days or p_due_date > today + 120 then
    raise exception 'Sila pilih tarikh sekurang-kurangnya % hari dari hari ini.', s.lead_days
      using errcode = 'P0001';
  end if;
  if exists (select 1 from public.closed_dates where day = p_due_date) then
    raise exception 'Kedai tutup pada tarikh itu. Sila pilih tarikh lain.' using errcode = 'P0001';
  end if;
  if (select count(*) from public.orders where due_date = p_due_date and status <> 'batal')
     >= s.daily_order_limit then
    raise exception 'Tarikh itu sudah penuh. Sila pilih tarikh lain.' using errcode = 'P0001';
  end if;

  if p_fulfilment <> 'pickup' and length(btrim(coalesce(p_address, ''))) < 5 then
    raise exception 'Sila isi alamat penghantaran.' using errcode = 'P0001';
  end if;

  -- Had spam ringkas: maksimum 3 order dari katalog untuk satu no. telefon sejam.
  if (
    select count(*) from public.orders o join public.customers c on c.id = o.customer_id
    where c.phone = v_phone and o.source = 'katalog' and o.created_at > now() - interval '1 hour'
  ) >= 3 then
    raise exception 'Terlalu banyak order. Sila cuba sebentar lagi atau WhatsApp kami.' using errcode = 'P0001';
  end if;

  select id into v_customer from public.customers where phone = v_phone;
  if v_customer is null then
    insert into public.customers (name, phone, address)
    values (p_name, v_phone, nullif(btrim(coalesce(p_address, '')), ''))
    returning id into v_customer;
  end if;

  insert into public.orders (
    customer_id, source, product_id, design, details, card_message, due_date,
    fulfilment, delivery_address, item_price, delivery_fee, status, created_by
  ) values (
    v_customer, 'katalog', prod.id, prod.name,
    nullif(left(btrim(coalesce(p_details, '')), 1000), ''),
    nullif(left(btrim(coalesce(p_card_message, '')), 500), ''),
    p_due_date, p_fulfilment,
    case when p_fulfilment = 'pickup' then null else left(btrim(p_address), 500) end,
    prod.price,
    case when p_fulfilment = 'pickup' then 0 else s.delivery_fee end,
    'inquiry', null
  ) returning id, orders.order_no into v_order, v_no;

  return query select v_order, v_no;
end;
$$;

-- Ringkasan order untuk halaman terima kasih (id ialah UUID rawak, sukar diteka).
create function public_order_summary(p_order_id uuid)
returns table (
  order_no text,
  customer_name text,
  design text,
  due_date date,
  fulfilment public.fulfilment_method,
  item_price numeric,
  delivery_fee numeric,
  total numeric,
  card_message text,
  details text
)
language sql stable security definer set search_path = ''
as $$
  select o.order_no, c.name, o.design, o.due_date, o.fulfilment, o.item_price, o.delivery_fee,
         o.total, o.card_message, o.details
  from public.orders o join public.customers c on c.id = o.customer_id
  where o.id = p_order_id and o.source = 'katalog' and o.created_at > now() - interval '30 days';
$$;

revoke execute on function public_full_dates(date, date) from public;
revoke execute on function submit_public_order(uuid, text, text, date, public.fulfilment_method, text, text, text) from public;
revoke execute on function public_order_summary(uuid) from public;
grant execute on function public_full_dates(date, date) to anon, authenticated;
grant execute on function submit_public_order(uuid, text, text, date, public.fulfilment_method, text, text, text) to anon, authenticated;
grant execute on function public_order_summary(uuid) to anon, authenticated;
