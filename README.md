# Ayasha Bloom

Sistem order dan operasi untuk bisnes flower brick bouquet. Web app (Next.js + Supabase) yang boleh dibuka di telefon atau laptop.

## Fasa 1: teras order

- Log masuk staf (emel + kata laluan)
- Borang order baru: pelanggan, design, butiran custom, kad ucapan, tarikh, cara terima, harga
- Senarai order dengan carian dan tapisan status
- Detail order: tukar status, rekod bayaran (deposit / baki / penuh) dengan resit, nota dan sejarah
- Dashboard "Hari ini": order perlu siap hari ini, lewat, 7 hari akan datang, baki belum bayar
- Butang "Hantar ke WhatsApp" dengan ringkasan order siap ditulis

Status order: Inquiry → Quotation → Confirmed → Dalam assembly → Siap / QC → Dihantar / pickup → Selesai (atau Dibatalkan).

## Setup

1. **Cipta projek Supabase** di <https://supabase.com> (pelan percuma mencukupi).
2. **Jalankan skema database**: buka SQL Editor di Supabase, tampal isi fail
   `supabase/migrations/20261122000000_fasa1_teras_order.sql`, dan tekan Run.
3. **Cipta akaun staf**: Authentication → Users → Add user (emel + kata laluan) untuk setiap staf.
   Disyorkan matikan pendaftaran awam: Authentication → Sign In / Providers → matikan "Allow new users to sign up".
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

- `src/app` — halaman (dashboard, order, login) dan server actions
- `src/components` — borang dan komponen paparan
- `src/lib/orders.ts` — jenis data, label status, format RM/tarikh, mesej WhatsApp
- `supabase/migrations` — skema database

## Fasa seterusnya

2. Katalog design dengan resepi komponen, stok brick, kalendar produksi, gambar QC
3. Link status untuk pelanggan, bayaran online, sambungan ke katalog Netlify
4. Laporan untung dan pelanggan berulang
