-- Kiraan profit: kos bahan setiap produk, kos tambahan setiap order (cth. Lalamove),
-- profit setiap order dan ringkasan bulanan. Semua data kos untuk staf sahaja.
--
-- Profit order = jumlah (harga + caj hantar) − kos bahan − kos tambahan.
-- Kos bahan order: nilai yang disimpan pada order (orders.material_cost). Jika kosong,
-- guna kos bahan semasa produk (supaya order lama terus dapat kiraan bila kos produk diisi).
-- Order baru dari produk yang ada kos akan "kunci" kos itu semasa order dicipta, jadi
-- tukar kos produk kemudian tidak mengubah profit order lama.

-- ---------------------------------------------------------------- jadual
-- Senarai bahan setiap produk (brick, wrap, reben, ...). Jadual berasingan supaya
-- kos tidak terdedah kepada pelanggan (jadual products boleh dibaca awam).
create table product_cost_items (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references products (id) on delete cascade,
  label text not null check (length(btrim(label)) between 1 and 80),
  amount numeric(10, 2) not null check (amount >= 0),
  created_at timestamptz not null default now()
);

create index product_cost_items_product_idx on product_cost_items (product_id, created_at);

-- Kos tambahan setiap order (Lalamove, kotak, kad, dsb.).
create table order_expenses (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references orders (id) on delete cascade,
  label text not null check (length(btrim(label)) between 1 and 80),
  amount numeric(10, 2) not null check (amount > 0),
  created_by uuid references auth.users (id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);

create index order_expenses_order_idx on order_expenses (order_id, created_at);

alter table orders add column material_cost numeric(10, 2) check (material_cost >= 0);

alter table product_cost_items enable row level security;
alter table order_expenses enable row level security;

create policy "staf sahaja" on product_cost_items for all to authenticated
  using ((select public.is_staff())) with check ((select public.is_staff()));
create policy "staf sahaja" on order_expenses for all to authenticated
  using ((select public.is_staff())) with check ((select public.is_staff()));

-- ---------------------------------------------------------------- kos produk
create view product_costs with (security_invoker = true) as
select product_id, sum(amount)::numeric(10, 2) as material_cost, count(*)::int as item_count
from product_cost_items
group by product_id;

-- Kunci kos bahan produk pada order baru (manual atau katalog).
create function snapshot_order_material_cost() returns trigger
language plpgsql set search_path = ''
as $$
begin
  if new.material_cost is null and new.product_id is not null then
    select sum(i.amount) into new.material_cost
    from public.product_cost_items i
    where i.product_id = new.product_id;
  end if;
  return new;
end;
$$;

create trigger orders_snapshot_material_cost
before insert on orders
for each row execute function snapshot_order_material_cost();

-- ---------------------------------------------------------------- order_summaries
-- o.* dikembangkan semasa view dicipta, jadi cipta semula supaya material_cost ada.
drop view order_summaries;
create view order_summaries with (security_invoker = true) as
select
  o.*,
  c.name as customer_name,
  c.phone as customer_phone,
  coalesce(p.paid, 0)::numeric(10, 2) as paid,
  (o.total - coalesce(p.paid, 0))::numeric(10, 2) as balance,
  coalesce(o.material_cost, pc.material_cost)::numeric(10, 2) as materials_cost,
  coalesce(e.extra, 0)::numeric(10, 2) as extra_cost,
  (coalesce(o.material_cost, pc.material_cost, 0) + coalesce(e.extra, 0))::numeric(10, 2) as total_cost,
  (o.total - coalesce(o.material_cost, pc.material_cost, 0) - coalesce(e.extra, 0))::numeric(10, 2) as profit,
  (o.material_cost is null and pc.material_cost is null) as cost_missing
from orders o
join customers c on c.id = o.customer_id
left join (
  select order_id, sum(amount) as paid from payments group by order_id
) p on p.order_id = o.id
left join product_costs pc on pc.product_id = o.product_id
left join (
  select order_id, sum(amount) as extra from order_expenses group by order_id
) e on e.order_id = o.id;

-- ---------------------------------------------------------------- ringkasan bulanan
-- Kira order yang sudah confirmed ke atas (bukan inquiry/quotation/batal),
-- ikut bulan tarikh perlu (due_date).
create view monthly_profit with (security_invoker = true) as
select
  date_trunc('month', s.due_date)::date as month,
  count(*)::int as orders,
  sum(s.total)::numeric(12, 2) as revenue,
  sum(coalesce(s.materials_cost, 0))::numeric(12, 2) as materials_cost,
  sum(s.extra_cost)::numeric(12, 2) as extra_cost,
  sum(s.profit)::numeric(12, 2) as profit,
  (count(*) filter (where s.cost_missing))::int as cost_missing
from order_summaries s
where s.status in ('confirmed', 'assembly', 'siap', 'dihantar', 'selesai')
group by 1;

revoke all on product_costs, monthly_profit from anon;
