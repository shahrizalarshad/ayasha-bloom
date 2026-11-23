-- Senarai bahan dikongsi: setiap bahan (brick, wrap, reben, ...) diisi sekali dengan
-- harga seunit, kemudian dipilih dalam kos setiap produk dengan kuantiti.
-- Tukar harga bahan → anggaran kos semua produk yang guna bahan itu ikut berubah.
-- Order kekal guna kos yang dikunci semasa order dicipta (orders.material_cost).

create table materials (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(btrim(name)) between 1 and 80),
  unit text not null default 'pcs' check (length(btrim(unit)) between 1 and 20),
  unit_cost numeric(10, 2) not null default 0 check (unit_cost >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index materials_name_key on materials (lower(btrim(name)));

create trigger materials_set_updated_at
before update on materials
for each row execute function set_updated_at();

alter table materials enable row level security;
create policy "staf sahaja" on materials for all to authenticated
  using ((select public.is_staff())) with check ((select public.is_staff()));

-- product_cost_items kini rujuk bahan + kuantiti.
alter table product_cost_items
  add column material_id uuid references materials (id) on delete restrict,
  add column qty numeric(10, 2) not null default 1 check (qty > 0);

-- Pindahkan baris lama (jika ada) ke senarai bahan.
insert into materials (name, unit_cost)
select distinct on (lower(btrim(label))) btrim(label), amount
from product_cost_items
order by lower(btrim(label)), created_at
on conflict do nothing;

update product_cost_items i
set material_id = m.id
from materials m
where i.material_id is null and lower(btrim(m.name)) = lower(btrim(i.label));

-- Gabung baris berganda (produk + bahan sama) sebelum kunci unik.
delete from product_cost_items a
using product_cost_items b
where a.product_id = b.product_id and a.material_id = b.material_id
  and (a.created_at, a.id) > (b.created_at, b.id);

alter table product_cost_items alter column material_id set not null;
alter table product_cost_items add constraint product_cost_items_product_material_key
  unique (product_id, material_id);
create index product_cost_items_material_idx on product_cost_items (material_id);

-- Kos produk = Σ kuantiti × harga seunit semasa.
create or replace view product_costs with (security_invoker = true) as
select i.product_id, sum(i.qty * m.unit_cost)::numeric(10, 2) as material_cost, count(*)::int as item_count
from product_cost_items i
join materials m on m.id = i.material_id
group by i.product_id;

alter table product_cost_items drop column label, drop column amount;

-- Kunci kos bahan produk pada order baru (guna kiraan bahan × kuantiti).
create or replace function snapshot_order_material_cost() returns trigger
language plpgsql set search_path = ''
as $$
begin
  if new.material_cost is null and new.product_id is not null then
    select pc.material_cost into new.material_cost
    from public.product_costs pc
    where pc.product_id = new.product_id;
  end if;
  return new;
end;
$$;

-- Bahan dengan bilangan produk yang menggunakannya.
create view material_usage with (security_invoker = true) as
select m.*, count(i.id)::int as product_count
from materials m
left join product_cost_items i on i.material_id = m.id
group by m.id;

revoke all on material_usage from anon;
