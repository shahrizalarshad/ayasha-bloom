-- Mod Cuti (15 Dec 2026): staff can put the shop on holiday.
-- While a holiday is active the customer catalogue is browse-only:
-- a holiday banner shows and every WhatsApp / IG DM order button is hidden.
-- Additive only: new columns on the single shop_settings row. No data is changed.

alter table public.shop_settings
  add column if not exists holiday_mode boolean not null default false,
  add column if not exists holiday_start date,
  add column if not exists holiday_end date,
  add column if not exists holiday_message_en text,
  add column if not exists holiday_message_ms text;

alter table public.shop_settings
  drop constraint if exists shop_settings_holiday_dates_check;
alter table public.shop_settings
  add constraint shop_settings_holiday_dates_check
  check (holiday_start is null or holiday_end is null or holiday_end > holiday_start);

comment on column public.shop_settings.holiday_mode is 'Holiday switch. Active when on and today (MYT) is within [holiday_start, holiday_end).';
comment on column public.shop_settings.holiday_start is 'First closed day (MYT). Null = closed from now.';
comment on column public.shop_settings.holiday_end is 'Reopen day (MYT), first day open again. Null = closed until switched off.';
