# Pelan Kedai 3D Ayasha Blooms

Dikemas kini 1 Dis 2026. Dokumen asal (hidup): https://claude.ai/artifact/96RkYuxoKF9Rz9XagaSJPx

## Ringkasan

Bina **Kedai 3D Ayasha Blooms** sebagai halaman baru `/shop` dalam app staf (app.ayashablooms.com, perlu login). Ia sebuah kedai yang nampak sebenar, bukan dunia brick: rumah kedai dua lot di sudut jalan (Kedai 1 yang Shah pilih, lebih kurang 195 m²), dengan dua watak bernama **Shah** dan **Aisyah** yang dibina daripada gambar sebenar mereka, menguruskan kedai ikut order sebenar dari Supabase. Semua tulisan dalam kedai dalam Bahasa Inggeris.

Aliran ikut cara kerja sebenar: order masuk, mereka ambil kotak brick kit, pasang brick, balut (wrapping), kemudian letak di rak bila siap. Bila sampai masa serahan, kalau pickup, pelanggan datang ke kedai ambil sendiri. Kalau delivery, rider naik skuter datang ke kedai, ambil bungkusan dan pergi. Semua ini dipacu oleh jadual `orders`, `order_events` dan `payments` yang sedia ada, tanpa ubah struktur data.

Versi pertama yang boleh dilihat (Fasa 1) ialah kedai lengkap dengan watak dan order sebenar di papan dan rak. Animasi masa nyata dan interaksi datang dalam fasa seterusnya.

**Status pelan (1 Dis — Fasa 1–3 dibina di `/shop`):** gaya, kedai, watak, bahasa dan aliran kerja sudah diputuskan dan dilaksanakan untuk sasaran utama **laptop / skrin besar (Shop TV)**. Ciri lengkap Fasa 1 (Kedai 1 Interior B + Shah & Aisyah + papan order & rak READY dari Supabase), Fasa 2 (animasi watak 60fps + pelanggan pickup + rider skuter + Replay today & Demo + Supabase Realtime dengan fallback tinjauan 15s + cahaya ikut waktu Malaysia), dan Fasa 3 (klik stesen/watak + naikkan status terus dari `/shop` menggunakan `advanceOrderStatus`) kini hidup di `/shop`.

## Data sebenar yang memacu kedai

Semua yang kedai perlukan sudah ada dalam pangkalan data `ayasha-bloom-ops`. Tiada jadual baru diperlukan.

| Jadual | Apa yang kedai baca | Kegunaan dalam kedai |
| --- | --- | --- |
| `orders` | `order_no`, `status`, `due_date`, `fulfilment`, `design`, `card_message`, `source`, `product_id` | Tiket di papan, kotak di rak, tugas watak |
| `order_events` | Setiap perubahan status (trigger sedia ada) | Barisan animasi: setiap event = satu adegan |
| `payments` | `kind` (deposit, baki, penuh), `amount` | Notifikasi bayaran, tanda pada slip |
| `products` | Nama dan gambar produk | Bingkai produk di dinding, bentuk bouquet di meja |
| `shop_settings`, `closed_dates` | Hari tutup | Papan "Closed" di pintu |

Status order sebenar (dari enum `order_status`): `inquiry` → `quotation` → `confirmed` → `assembly` → `siap` → `dihantar` → `selesai`, dan `batal`. Sumber order: manual, katalog, WhatsApp, Instagram, TikTok, lain. Cara serahan: pickup, hantar, kurier.

**Nota:** tiada status khas untuk "packing". Pembungkusan dimainkan semasa peralihan `assembly` → `siap` (bouquet siap dan dibungkus), jadi tiada perubahan skema. Kalau Shah mahu packing sebagai langkah berasingan yang dijejak, itu perlu status baru dan migrasi kecil.

**Privasi:** kedai hanya tunjuk nombor order (AB-1023), reka bentuk dan nama pertama pelanggan. Telefon, alamat dan harga tidak dihantar ke pelayar.

## Siapa buat apa: status order ke stesen kedai

Setiap kali status berubah dalam app, watak berjalan ke stesen yang betul dan buat kerja itu. Aisyah jaga kaunter, bayaran dan wrapping. Shah ambil kit, pasang brick dan uruskan serahan kepada rider. Stesen dalam kedai berlabel KIT STOCK, ASSEMBLY, WRAPPING, READY dan COUNTER, dan papan order ada lajur NEW, ASSEMBLE, WRAP, READY, DONE.

| Peristiwa sebenar | Apa berlaku dalam kedai | Watak |
| --- | --- | --- |
| Order baru `inquiry` (ikon ikut sumber: WhatsApp, IG, TikTok, katalog) | Telefon di COUNTER berbunyi, slip order dicetak dan disemat di papan bawah NEW | Aisyah |
| `quotation` | Tulis harga pada slip, hantar mesej kepada pelanggan | Aisyah |
| Bayaran masuk (`payments`: deposit, baki, penuh) | Telefon tunjuk notifikasi bank, tanda "Deposit" pada slip | Aisyah |
| `confirmed` | Ambil kotak brick kit yang betul dari rak KIT STOCK, bawa ke meja ASSEMBLY | Shah |
| `assembly` | Buka kotak, pasang brick satu demi satu, bouquet terbentuk di meja | Shah |
| `siap` | Bawa bouquet ke meja WRAPPING, balut dengan kertas dan riben, selit kad `card_message`, letak di rak READY dengan tag nombor order | Aisyah |
| `dihantar` dan pickup | Pelanggan berjalan masuk kedai, Aisyah ambil bungkusan dari rak READY, serah, pelanggan keluar | Aisyah |
| `dihantar` dan delivery atau kurier | Rider naik skuter berhenti di depan kedai, Shah ambil bungkusan dari rak READY dan serah, rider pergi | Shah |
| `selesai` | Slip dipindah ke lajur DONE, kiraan hari ini naik | Kedua-dua |
| `batal` | Slip ditanggalkan dari papan, kotak kit dipulangkan ke rak KIT STOCK | Aisyah |

**Tingkah laku harian dari data:**

- Order yang `due_date` hari ini atau esok bercahaya di papan. Yang lewat jadi merah dan watak nampak tergesa.
- Bila tiada event, watak buat kerja santai: siram bunga, kemas rak, minum teh bersama.
- Rak READY penuh ikut bilangan order `siap` sebenar.
- Pencahayaan ikut waktu Malaysia: pagi cerah, petang jingga, malam lampu kedai menyala dan papan "Closed" bila hari tutup.
- Butang **Replay today** mainkan semua event hari ini dalam 60 saat, sebab dengan 2 hingga 3 order sehari kedai jarang sibuk secara langsung.

## Gaya visual dan watak

Gaya: **realistik dan hangat**, seperti kedai bunga butik sebenar, dilihat dari sudut kamera yang boleh dipusing. Brick hanya muncul di tempat ia wujud dalam dunia sebenar: dalam kotak kit dan pada bouquet yang dipasang.

- **Kedai (diputuskan): Kedai 1.** Rumah kedai dua lot di sudut jalan, saiz sebenar lebih kurang 195 m². Di dalam ada COUNTER, rak KIT STOCK untuk kotak brick kit, meja ASSEMBLY dengan lampu kerja, meja WRAPPING dengan gulungan kertas dan riben, rak READY, papan order, tingkap kaca besar dan papan tanda Ayasha Blooms di luar. Rumah kayu kampung dan Kedai 3 sudah digugurkan.
- **Interior (diputuskan): B butik mewah.** Dinding plum, lantai marmar cerah, perabot putih dengan rangka emas. Pilihan A hangat industri dan C kayu botani digugurkan.
- **Luar kedai:** kaki lima dan jalan, supaya pelanggan boleh berjalan masuk dan rider boleh berhenti dengan skuter.
- **Watak (diputuskan): Shah dan Aisyah**, dibina daripada gambar sebenar mereka. Muka dan rambut Shah diambil terus daripada gambar studio beliau (rambut hitam two block belah tepi, tanpa cermin mata). Muka Aisyah diambil daripada gambar selfie beliau, dengan tudung bawal. Tanda nama terapung di atas kepala, sentiasa menghadap kamera. Animasi: berjalan, ambil barang, pasang, balut, serah dan lambai.
- **Uniform (diputuskan): Signature Plum.** Shah berbaju polo plum dengan kolar merah jambu dan apron krim berlogo. Aisyah berbaju kurung plum, tudung bawal merah jambu dan apron krim.
- **Tulisan (diputuskan):** semua tulisan dalam kedai dalam Bahasa Inggeris.
- **Pencahayaan:** ikut waktu Malaysia. Pagi cerah, petang jingga, malam lampu kedai menyala.
- **Kamera:** boleh pusing, zum dan klik stesen. Mod "Shop TV" pusing perlahan sendiri, sesuai untuk skrin.

**Terus terang tentang "real":** dalam pelayar dan telefon, ia boleh nampak seperti permainan simulasi moden yang realistik, tetapi bukan seperti video filem. Watak sekarang dikenali sebagai Shah dan Aisyah, tetapi masih ada kelemahan: tekstur muka lembut sebab gambar yang sampai bersaiz kecil, dan lengan serta tangan masih kaku. Gambar asal bersaiz penuh akan menaikkan kualiti muka. Gambar diproses secara tempatan sahaja dan tidak dihantar ke mana-mana servis luar. Gambar itu sendiri tidak disimpan dalam repo ini.

## Teknologi, prestasi telefon dan privasi

**Teknologi:** React Three Fiber + drei + three.js dalam app Next.js sedia ada. Ia hanya dimuat di halaman `/shop`, jadi halaman lain dalam app tidak jadi lebih berat.

**Aliran data:**

1. Server Action baru `getShopState()` baca order aktif dan event hari ini, buang data peribadi, pulangkan keadaan kedai.
2. Pelayar langgan Supabase Realtime pada `order_events` dan `payments`. Ini perlu satu baris SQL tambah (bukan destruktif) yang Shah jalankan di SQL Editor. Sebelum itu, kedai tinjau semula setiap 20 saat.
3. Event masuk ke barisan. Watak mainkan satu adegan pada satu masa, jadi dua perubahan serentak tetap nampak jelas.

**Prestasi telefon:**

- Model dimampatkan (Draco dan tekstur KTX2) dan dimuat secara berperingkat: kedai dulu, watak dan prop kemudian.
- Bayang-bayang dan cahaya dibakar ke dalam tekstur, bukan dikira setiap bingkai. Resolusi dihadkan 1.5x pada telefon.
- Bila tiada pergerakan atau tab tersembunyi, render berhenti untuk jimat bateri.
- Sasaran: 60 fps di iPhone 12 dan Android kelas sederhana, dimuat bawah 5 saat dengan 4G.
- Telefon lama atau tetapan "kurangkan gerakan": pandangan 2D ringkas dengan maklumat yang sama.

**Privasi:** halaman di belakang login staf sedia ada (RLS `is_staff()`). Pelayar hanya terima nombor order, reka bentuk, tarikh, status dan nama pertama.

**Pemilikan kod:** CLAUDE.md bahagikan UI kepada Gemini dan backend kepada Claude. Ciri ini kebanyakannya kod 3D baru dalam folder sendiri (`src/components/shop3d/`, `src/app/(staff)/shop/`), jadi ia dibina tanpa sentuh komponen sedia ada, kecuali tambah satu pautan di menu dan kunci teks BM/EN dalam `dict.ts`.

## Fasa pembinaan

| Fasa | Apa yang siap | Nota |
| --- | --- | --- |
| 1 | Kedai 1 interior B, Shah dan Aisyah beruniform Signature Plum, order sebenar di papan dan rak READY | Semakan Shah selepas fasa ini, sebelum teruskan |
| 2 | Animasi masa nyata ikut `order_events` dan `payments`, pelanggan pickup dan rider skuter, butang Replay today | Satu baris SQL Realtime untuk Shah jalankan |
| 3 | Interaksi: klik stesen dan order, naikkan status dari dalam kedai | Guna Server Action sedia ada |
| 4 | Pameran awam di ayashablooms.com dengan order contoh | Fasa kemudian, tanpa data sebenar |

Setiap fasa ialah satu pull request yang di-merge ke `main` bila semakan lulus, ikut peraturan tetap Shah. Satu-satunya SQL dalam keseluruhan pelan ialah baris Realtime dalam Fasa 2.

## Keputusan dan perkara terbuka

| # | Perkara | Status | Cadangan atau keputusan |
| --- | --- | --- | --- |
| 1 | Interior Kedai 1 | Diputuskan | B butik mewah |
| 2 | Uniform Shah dan Aisyah | Diputuskan | Signature Plum |
| 3 | Di mana kedai ini? | Diputuskan | App staf `/shop` di belakang login dulu, sebab ia guna data order sebenar. Pameran awam di ayashablooms.com dengan order contoh sebagai fasa kemudian |
| 4 | Kelulusan pelan | Menunggu Shah | Kod ciri hanya bermula selepas Shah luluskan |
| 5 | Gambar asal bersaiz penuh | Diminta | Gambar Shah dan Aisyah yang lebih besar untuk muka yang lebih tajam |
| 6 | Gaya | Diputuskan | Kedai realistik, bukan dunia brick. Brick hanya dalam kotak kit dan bouquet |
| 7 | Kedai | Diputuskan | Kedai 1, rumah kedai dua lot di sudut, lebih kurang 195 m² |
| 8 | Watak | Diputuskan | Shah dan Aisyah daripada gambar sebenar, tanda nama di atas kepala |
| 9 | Bahasa dalam kedai | Diputuskan | Bahasa Inggeris |
| 10 | Tengok sahaja atau boleh bertindak? | Cadangan | Tengok sahaja dalam Fasa 1 dan 2, boleh naikkan status dari dalam kedai dalam Fasa 3 |
| 11 | Wrapping sebagai status sendiri? | Cadangan | Tidak. Wrapping dimainkan bila status jadi `siap`, jadi tiada migrasi |

**Nota:** studio bouquet 3D (`/catalog/builder`) dibuang atas permintaan Shah pada 28 Nov dan tidak akan dimasukkan semula. Kedai ini berasingan sepenuhnya.
