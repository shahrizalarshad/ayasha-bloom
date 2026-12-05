-- Katalog gaya majalah, Fasa 1: medan spesifikasi produk + produk utama masthead,
-- dan penerangan produk dipendekkan (saiz, kad ucapan dan nota plushie sudah dipapar sebagai lencana/nota).
-- Tambahan sahaja (tiada drop/delete). Selamat dijalankan berulang kali.

alter table public.products add column if not exists spec_style text;
alter table public.products add column if not exists spec_wrap text;
alter table public.products add column if not exists spec_choose text;
alter table public.products add column if not exists featured boolean not null default false;

comment on column public.products.spec_style is 'Katalog: baris "Style" dalam kotak spesifikasi';
comment on column public.products.spec_wrap is 'Katalog: baris "Wrap / Box" dalam kotak spesifikasi';
comment on column public.products.spec_choose is 'Katalog: baris "Choose from" (cth. Thumbelina)';
comment on column public.products.featured is 'Katalog: produk utama di masthead (satu sahaja)';

-- Hanya satu produk utama pada satu masa.
create unique index if not exists products_one_featured on public.products (featured) where featured;

update public.products set
  spec_style = coalesce(spec_style, 'Wrapped bouquet'),
  spec_wrap = coalesce(spec_wrap, 'Navy & black paper, satin bow'),
  description = 'Peach peonies, an orange poppy, lily of the valley, daisies and pink snapdragons, wrapped in navy and black paper with a navy satin bow.'
where lower(slug) in ('flower-bouquet', 'peony-bouquet');

update public.products set
  spec_style = coalesce(spec_style, 'Wrapped bouquet'),
  spec_wrap = coalesce(spec_wrap, 'Your pick of in-stock paper, satin ribbon'),
  description = 'Sunflower, gerbera, lupins, cornflowers, lavender and baby''s breath, wrapped in your choice of in-stock paper.'
where lower(slug) in ('wild-flower-bouquet', 'sunflower-wildflower-bouquet');

update public.products set
  spec_style = coalesce(spec_style, 'Wrapped bouquet'),
  spec_wrap = coalesce(spec_wrap, 'Blush-pink paper, satin bow'),
  description = 'Orchids with pink and orange roses and soft filler blooms, wrapped in blush-pink paper with a dusty-rose satin bow.'
where lower(slug) in ('pink-bouquet', 'orchid-bouquet');

update public.products set
  spec_style = coalesce(spec_style, 'Wrapped bouquet, 2 sets mixed'),
  spec_wrap = coalesce(spec_wrap, 'White textured paper, satin ribbon'),
  spec_choose = coalesce(spec_choose, 'Peony, Orchid, Sunflower / Wildflower'),
  description = 'Our signature big bouquet: two sets of your choice mixed into one, wrapped in white textured paper with a pink satin ribbon.'
where lower(slug) = 'thumbelina-bouquet';

update public.products set
  spec_style = coalesce(spec_style, 'Wrapped bouquet, 10 roses'),
  spec_wrap = coalesce(spec_wrap, 'Black paper, pink blossom ribbon'),
  description = 'Ten red and pink brick roses with baby''s breath, wrapped in black paper with a pink blossom ribbon.'
where lower(slug) = 'rose-bouquet';

update public.products set
  spec_style = coalesce(spec_style, 'Hat box arrangement'),
  spec_wrap = coalesce(spec_wrap, 'Pink round box, long satin ribbon'),
  description = 'Sunflower, gerbera, lupins, cornflowers, lavender and baby''s breath in a keepsake pink hat box. No vase needed.'
where lower(slug) = 'wild-flower-box';

update public.products set
  spec_style = coalesce(spec_style, 'Hat box arrangement'),
  spec_wrap = coalesce(spec_wrap, 'Pink round box, dusty-rose bow'),
  description = 'A pink daisy, a yellow tulip, bluebells and soft blooms in a keepsake pink hat box finished with a dusty-rose bow.'
where lower(slug) = 'petite-flower-box';

-- Produk utama awal: Wild Flower Box (sama seperti katalog pages.dev). Boleh ditukar di app staf.
update public.products set featured = true
where lower(slug) = 'wild-flower-box'
  and not exists (select 1 from public.products where featured);
