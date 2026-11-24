-- 1) Tracker order pelanggan: public_order_summary() kini pulangkan status order dan
--    price_from produk, supaya tracker di /catalog/thank-you/[id] bergerak ikut status.
--    Jenis pulangan berubah, jadi fungsi perlu di-drop dan dicipta semula.
-- 2) Staf boleh padam fail resit dalam bucket "resit" (deletePayment()).

drop function if exists public.public_order_summary(uuid);

create function public.public_order_summary(p_order_id uuid)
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
  details text,
  status public.order_status,
  price_from boolean
)
language sql stable security definer set search_path = ''
as $$
  select o.order_no, c.name, o.design, o.due_date, o.fulfilment, o.item_price, o.delivery_fee,
         o.total, o.card_message, o.details, o.status, coalesce(p.price_from, false)
  from public.orders o
  join public.customers c on c.id = o.customer_id
  left join public.products p on p.id = o.product_id
  where o.id = p_order_id and o.source = 'katalog' and o.created_at > now() - interval '30 days';
$$;

revoke execute on function public.public_order_summary(uuid) from public;
grant execute on function public.public_order_summary(uuid) to anon, authenticated;

drop policy if exists "staf padam resit" on storage.objects;
create policy "staf padam resit" on storage.objects for delete to authenticated
  using (bucket_id = 'resit' and (select public.is_staff()));
