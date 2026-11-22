# Ayasha Bloom

Sistem order dan operasi untuk bisnes flower brick bouquet. Web app (Next.js + Supabase) yang boleh dibuka di telefon atau laptop.

## Fasa 1: teras order

- Log masuk staf (emel + kata laluan)
- Borang order baru: pelanggan, design, butiran custom, kad ucapan, tarikh, cara terima, harga
- Senarai order dengan carian dan tapisan status
- Detail order: tukar status, rekod bayaran (deposit / baki / penuh) dengan resit, nota dan sejarah
- Dashboard "Hari ini": order perlu siap hari ini, lewat, 7 hari akan datang, baki belum bayar
- Butang "Hantar ke WhatsApp" dengan ringkasan order siap ditulis

## Fasa 1B: katalog dan order pelanggan

- Katalog awam di `/catalog` (tanpa log masuk): grid produk, tapis kategori, halaman produk
- Borang order pelanggan: tarikh ikut lead time, tarikh tutup dan had order sehari; order masuk sebagai Inquiry dengan sumber "Katalog"
- Halaman terima kasih: jumlah deposit, maklumat bank / QR DuitNow, butang WhatsApp ke kedai
- Staf: urus produk (gambar, harga, kategori, sorok/papar) di `/products`, dan tetapan kedai serta tarikh tutup di `/settings`

Status order: Inquiry → Quotation → Confirmed → Dalam assembly → Siap / QC → Dihantar / pickup → Selesai (atau Dibatalkan).

## Setup

1. **Cipta projek Supabase** di <https://supabase.com> (pelan percuma mencukupi).
2. **Jalankan skema database**: buka SQL Editor di Supabase, dan jalankan setiap fail dalam
   `supabase/migrations/` mengikut urutan nama fail.
3. **Cipta akaun staf**: Authentication → Users → Add user (emel + kata laluan) untuk setiap staf,
   kemudian daftarkan mereka sebagai staf di SQL Editor:

   ```sql
   insert into staff (user_id, name)
   select id, 'Nama Staf' from auth.users where email = 'staf@contoh.com';
   ```

   Hanya akaun dalam jadual `staff` boleh baca atau ubah data. Akaun lain yang berjaya log masuk
   akan nampak senarai kosong dan tidak boleh simpan apa-apa.
4. **Tetapkan environment variables**: salin `.env.example` ke `.env.local` dan isi nilai dari
   Project Settings → API.
5. **Jalankan**:

   ```bash
   npm install
   npm run dev
   ```

   Buka <http://localhost:3000>.

## Deploy

Import repo ini di Vercel dan masukkan dua environment variable yang sama (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`).

## Skrip

| Arahan | Fungsi |
| --- | --- |
| `npm run dev` | Server pembangunan |
| `npm run build` | Build produksi |
| `npm run lint` | ESLint |
| `npm test` | Unit test (Vitest) |

## Struktur

- `src/app/(staff)` — halaman staf (dashboard, order, produk, tetapan) dan server actions
- `src/app/catalog` — katalog awam dan borang order pelanggan
- `src/lib/catalog.ts` — jenis data produk/tetapan, URL gambar, slug
- `src/components` — borang dan komponen paparan
- `src/lib/orders.ts` — jenis data, label status, format RM/tarikh, mesej WhatsApp
- `supabase/migrations` — skema database

## Fasa seterusnya

2. Katalog design dengan resepi komponen, stok brick, kalendar produksi, gambar QC
3. Link status untuk pelanggan, bayaran online, sambungan ke katalog Netlify
4. Laporan untung dan pelanggan berulang

## Bahasa (BM / EN)

Semua skrin staf dan katalog pelanggan ada dalam English dan Bahasa Melayu. Suis **EN | BM** ada di menu tepi (desktop), header (telefon), halaman login dan header katalog. Pilihan disimpan dalam cookie `ui-lang`; lalai ialah EN.

- Teks antara muka ada dalam `src/lib/i18n/dict.ts` (satu objek `ms` dan satu `en`, ujian memastikan kuncinya sama).
- Komponen server guna `getT()` dari `@/lib/i18n/server`; komponen klien guna `useT()` dari `@/lib/i18n/client`.
- Mesej ralat dari fungsi DB `submit_public_order()` kekal BM di database dan diterjemah oleh `translateDbError()`.
- Nama dan penerangan produk ialah satu medan sahaja (ditulis staf dalam bahasa pilihan mereka).

## Pasang sebagai app (PWA)

- `src/app/manifest.ts`, ikon dalam `public/icons/`, dan `public/sw.js` (service worker tanpa cache, supaya data sentiasa terkini).
- `InstallApp` (`src/components/InstallApp.tsx`): di telefon sahaja dan bila belum dipasang. Android/Chrome guna prompt pasang sebenar; iPhone/iPad tunjuk langkah "Tambah ke Skrin Utama". Staf nampak banner di atas setiap halaman (boleh ditutup); halaman login ada butang.
