# Ayasha Blooms — Fail 3D Printing (FDM Cutaway Miniature)

Set model 3D **sedia-cetak FDM** bagi **Kedai 3D Ayasha Blooms (Shop 1 — Corner Double Shoplot, Interior B Luxe Boutique)** dalam skala **1:125** (`1 m = 8 mm`), direka dengan geometri pepejal (*watertight manifold*), tapak rata (`Z = 0 mm`), dinding dipertebal (`2.6 mm`), dan **tanpa perlu support (support-free)**.

> **Pautan Muat Turun Awam (Semua fail dalam 1 `.zip`):**  
> https://app.ayashablooms.com/print/ayasha-blooms-3dprint.zip (`~3.2 MB`, boleh diakses terus oleh kedai servis 3D printing tanpa perlu login)

---

## Senarai Fail

| Fail | Kegunaan | Dimensi (mm) | Format |
| --- | --- | --- | --- |
| [`ayasha-blooms-complete-plate.3mf`](./ayasha-blooms-complete-plate.3mf) | **Paling mudah (Disyorkan)** — 1 plate lengkap mengandungi kedai cutaway + papan tanda hadapan *clip-on* berwarna penuh (muat bed 180×180 mm seperti Bambu A1 Mini!) | `114.0 × 171.0 × 34.0` | Multi-color 3MF |
| [`ayasha-blooms-shop-cutaway.3mf`](./ayasha-blooms-shop-cutaway.3mf) | Miniatur kedai cutaway 8-warna (Bambu Studio / OrcaSlicer / PrusaSlicer / Cura) | `114.0 × 155.5 × 34.0` | Multi-color 3MF |
| [`ayasha-blooms-shop-cutaway.stl`](./ayasha-blooms-shop-cutaway.stl) | Miniatur kedai cutaway 1-warna (pepejal tunggal *watertight*) | `114.0 × 155.5 × 34.0` | Binary STL |
| [`ayasha-blooms-shop-cutaway.obj`](./ayasha-blooms-shop-cutaway.obj) + [`.mtl`](./ayasha-blooms-shop-cutaway.mtl) | Miniatur kedai cutaway dengan kumpulan objek & warna material | `114.0 × 155.5 × 34.0` | OBJ + MTL |
| [`ayasha-blooms-fascia-sign.3mf`](./ayasha-blooms-fascia-sign.3mf) | Papan tanda hadapan *clip-on* (`Ayasha BLOOMS · BRICK BOUQUETS · BANGI` + logo bunga bata 8-kelopak 3D), dibaringkan rata untuk cetakan paling tajam | `101.6 × 13.0 × 7.5` | Multi-color 3MF |
| [`ayasha-blooms-fascia-sign.stl`](./ayasha-blooms-fascia-sign.stl) | Papan tanda hadapan *clip-on* 1-warna | `101.6 × 13.0 × 7.5` | Binary STL |
| [`ayasha-blooms-fascia-sign.obj`](./ayasha-blooms-fascia-sign.obj) + [`.mtl`](./ayasha-blooms-fascia-sign.mtl) | Papan tanda hadapan *clip-on* berwarna | `101.6 × 13.0 × 7.5` | OBJ + MTL |
| [`build_shop_3dprint.py`](./build_shop_3dprint.py) | Skrip CAD (`manifold3d`) untuk jana semula atau ubah skala | — | Python 3 |

---

## Ciri Dalaman & Luaran dalam Model

- **Dalaman Luxe Boutique (Interior B):**
  - Dinding belakang **Signature Plum** lengkap dengan **Order Board 5-lajur** timbul 3D, jam dinding, penyaman udara, dan pintu staf.
  - **2 tiang silinder emas** ikonik di tengah kedai.
  - **4 stesen operasi:** rak **KIT STOCK** (6 bay penuh kotak kit), 2 meja **ASSEMBLY** + troli kotak, 2 meja **WRAPPING** dengan rak gelung riben & kertas pembalut, dan rak **READY** (3 bay penuh jambangan & kotak bunga).
  - **Figurin mini Shah** (di stesen Assembly) dan **Aisyah** (di stesen Wrapping, lengkap dengan tudung bawal & apron).
  - **Kaunter & dinding fokus** lengkap dengan logo bunga bata 3D, skrin order, terminal POS, dan jambangan bunga.
  - **Zon pameran & ruang menunggu:** dinding bunga 3D (*flower wall*), 2 poster berbingkai, plint pameran bertingkat, meja bulat, 2 kabinet pameran, sofa plum 3-tempat duduk, 2 kerusi lengan *blush*, meja kopi, karpet, dan pasu pokok hiasan.
- **Luaran Corner Double Shoplot:**
  - Kaki lima hadapan dengan 3 tiang putih, pintu kaca berkembar terbuka, papan tanda A-frame, pokok fikuss & bunga kertas, serta plat nama timbul **`AYASHA BLOOMS • BANGI`** di bahagian hadapan tapak.
  - Sisi kanan dengan **awning berjalur plum-krim 45° (support-free)**, kanopi pintu *rider*, kotak pasu bunga luar, kompresor aircond, dan paip hujan.
  - **Papan tanda fascia hadapan *clip-on*:** mempunyai 3 soket muat-selit (toleransi `0.25 mm` setiap sisi) di bahagian bawah untuk disarung terus pada 3 tiang hadapan selepas siap dicetak — boleh tanggal bila mahu lihat dalaman dari atas!

---

## Tetapan FDM Disyorkan (PLA)

| Parameter | Nilai Disyorkan |
| --- | --- |
| **Nozzle** | `0.4 mm` |
| **Layer Height** | `0.16 mm` (paling halus untuk logo & teks) atau `0.20 mm` (lebih pantas) |
| **Wall Loops / Perimeters** | `2–3` |
| **Infill** | `15% Gyroid` atau `Grid` |
| **Supports** | **OFF (Tidak perlu!)** — semua awning, kanopi, meja, dan soket direka pada sudut `≥ 45°` atau *bridge* pendek (`≤ 16 mm`) |
| **Brim** | Tidak perlu (tapak rata besar `114 × 155 mm` dengan chamfer bawah `0.4 mm`) |
| **Wall Generator** | `Arachne` (disyorkan dalam Bambu Studio / OrcaSlicer / PrusaSlicer untuk teks timbul yang paling tajam) |

---

## Panduan Warna (3MF — AMS / Multi-Color)

Fail `.3mf` mengandungi **8 bahagian warna berasingan tanpa pertindihan volum** yang dikunci dalam satu *assembly*:

| Bahagian dalam 3MF | Kod Warna | Pemetaan 4-Warna AMS (Contoh) |
| --- | --- | --- |
| `01_White_Shell_And_Marble` | `#F4EFE6` | Slot 1 — Putih / Krim |
| `05_Cream_Wood_Furniture` | `#EFE6DA` | Slot 1 — Putih / Krim |
| `02_Blush_Interior_Lounge` | `#F3DFE0` | Slot 4 — Pink Lembut (atau Slot 1 Putih) |
| `06_Petal_Pink_Flowers` | `#EA8FB0` | Slot 4 — Pink |
| `03_Plum_Signature_Brand` | `#881D4E` | Slot 2 — Plum / Magenta Gelap |
| `08_Charcoal_Frames_Detail` | `#2B272A` | Slot 2 — Plum Gelap (atau Hitam jika ada AMS kedua) |
| `04_Gold_Columns_And_Brass` | `#C9A24B` | Slot 3 — Silk Gold / Kuning Emas |
| `07_Foliage_Green` | `#3F9A3C` | Slot 3 — Emas (atau Hijau jika guna 5+ warna) |

> **Tip untuk printer 1-warna (tanpa AMS):** Untuk papan tanda hadapan (`ayasha-blooms-fascia-sign.stl`), anda masih boleh cetak multi-warna dengan fungsi *Pause at Layer / Filament Change* di slicer: mula dengan **Putih** (0–5.0 mm) → tukar **Plum** (5.0–6.2 mm) → tukar **Emas/Krim** (6.2 mm ke atas) untuk huruf & logo timbul!
