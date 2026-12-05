-- Kemas kini nama dan penerangan produk katalog mengikut laporan audit:
-- https://ayasha-bloom-catalogue.pages.dev/audit
-- Selamat dijalankan berulang kali (idempotent). Slug sedia ada dikekalkan supaya pautan lama tidak rosak.

-- 1. Flower Bouquet -> Peony Bouquet
update public.products
set
  name = 'Peony Bouquet',
  description = 'Everlasting Brick Flowers (Tak Layu) — Peach peonies, orange poppy, lily of the valley, daisies and pink snapdragons, wrapped in navy & black paper with a satin bow. Approx. height: ~35 cm. Free wish card included.'
where lower(slug) in ('flower-bouquet', 'peony-bouquet')
   or lower(name) = 'flower bouquet';

-- 2. Wild Flower Bouquet -> Sunflower / Wildflower Bouquet
update public.products
set
  name = 'Sunflower / Wildflower Bouquet',
  description = 'Everlasting Brick Flowers (Tak Layu) — Sunflower, gerbera, lupins, cornflowers, lavender and baby''s breath, wrapped in your chosen in-stock paper (Blush, Navy, Black, White, or Hot Pink). Approx. height: ~35 cm. Free wish card included.'
where lower(slug) in ('wild-flower-bouquet', 'sunflower-wildflower-bouquet')
   or lower(name) = 'wild flower bouquet';

-- 3. Pink Bouquet -> Orchid Bouquet
update public.products
set
  name = 'Orchid Bouquet',
  description = 'Everlasting Brick Flowers (Tak Layu) — Orchids, pink & orange roses with soft filler blooms, wrapped in blush-pink paper with a dusty-rose satin bow. Approx. height: ~35 cm. Free wish card included.'
where lower(slug) in ('pink-bouquet', 'orchid-bouquet')
   or lower(name) = 'pink bouquet';

-- 4. Thumbelina Bouquet (kemas kini rujukan Peony / Orchid / Sunflower & label add-on plushie)
update public.products
set
  description = 'Everlasting Brick Flowers (Tak Layu) — Our signature big bouquet: a mix of 2 sets of your choice from Peony, Orchid, or Sunflower / Wildflower, wrapped in textured paper with a satin ribbon. Approx. height: ~45 cm. Free wish card included. Note: Graduation plushie / teddy bear is a separate add-on.'
where lower(slug) = 'thumbelina-bouquet'
   or lower(name) = 'thumbelina bouquet';

-- 5. Rose Bouquet (jelaskan bunga blok, anggaran saiz & add-on teddy bear berasingan)
update public.products
set
  description = 'Everlasting Brick Flowers (Tak Layu) — 10 red and pink brick roses with baby''s breath, wrapped in black paper with a pink blossom ribbon. Approx. height: ~35 cm. Free wish card included. Note: Graduation teddy bear / plushie is a separate add-on.'
where lower(slug) = 'rose-bouquet'
   or lower(name) = 'rose bouquet';

-- 6. Wild Flower Box (tambah label bunga blok & anggaran saiz kotak)
update public.products
set
  description = 'Everlasting Brick Flowers (Tak Layu) — Sunflower, gerbera, lupins, cornflowers, lavender and baby''s breath arranged in a keepsake pink hat box with a satin ribbon (no vase needed). Approx. box size: ~18 × 22 cm. Free wish card included.'
where lower(slug) = 'wild-flower-box'
   or lower(name) = 'wild flower box';

-- 7. Petite Flower Box (tambah label bunga blok & anggaran saiz kotak)
update public.products
set
  description = 'Everlasting Brick Flowers (Tak Layu) — Pink daisy, yellow tulip, bluebells and soft blooms in a keepsake pink hat box finished with a dusty-rose satin bow. Approx. box size: ~15 × 18 cm. Free wish card included.'
where lower(slug) = 'petite-flower-box'
   or lower(name) = 'petite flower box';
