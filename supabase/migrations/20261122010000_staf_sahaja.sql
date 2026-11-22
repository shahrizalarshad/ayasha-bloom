-- Hadkan akses kepada staf yang disenaraikan sahaja.
-- Sebelum ini semua pengguna "authenticated" boleh baca/tulis, jadi sesiapa yang
-- berjaya mendaftar akaun (jika pendaftaran awam terbuka) akan dapat akses penuh.

create table staff (
  user_id uuid primary key references auth.users (id) on delete cascade,
  name text,
  created_at timestamptz not null default now()
);

alter table staff enable row level security;

create policy "staf baca rekod sendiri" on staff for select to authenticated
  using (user_id = (select auth.uid()));

-- Staf sedia ada (akaun yang dicipta sebelum migrasi ini) kekal ada akses.
insert into staff (user_id) select id from auth.users on conflict do nothing;

create function is_staff() returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.staff where user_id = (select auth.uid()));
$$;

revoke execute on function is_staff() from public, anon;
grant execute on function is_staff() to authenticated;

drop policy "staf boleh semua" on customers;
drop policy "staf boleh semua" on orders;
drop policy "staf boleh semua" on payments;
drop policy "staf boleh semua" on order_events;

create policy "staf sahaja" on customers for all to authenticated
  using ((select is_staff())) with check ((select is_staff()));
create policy "staf sahaja" on orders for all to authenticated
  using ((select is_staff())) with check ((select is_staff()));
create policy "staf sahaja" on payments for all to authenticated
  using ((select is_staff())) with check ((select is_staff()));
create policy "staf sahaja" on order_events for all to authenticated
  using ((select is_staff())) with check ((select is_staff()));

drop policy "staf baca resit" on storage.objects;
drop policy "staf upload resit" on storage.objects;

create policy "staf baca resit" on storage.objects for select to authenticated
  using (bucket_id = 'resit' and (select public.is_staff()));
create policy "staf upload resit" on storage.objects for insert to authenticated
  with check (bucket_id = 'resit' and (select public.is_staff()));

-- Tetapkan search_path pada fungsi trigger (amaran Supabase linter).
alter function set_updated_at() set search_path = '';

create or replace function log_order_status() returns trigger
language plpgsql set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.order_events (order_id, status, note)
    values (new.id, new.status, 'Order dicipta');
  elsif new.status is distinct from old.status then
    insert into public.order_events (order_id, status, note)
    values (new.id, new.status, 'Status: ' || old.status || ' → ' || new.status);
  end if;
  return new;
end;
$$;
