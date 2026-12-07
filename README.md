# coronakamuh.github.io

Dhouse Digital: aplikasi Inventory & Sales Management untuk pencatatan penjualan, pengelolaan barang, stok, mutasi barang, dan laporan.

Status: **fitur tulis aktif** sesuai pemetaan database. Penjualan (catat dan ubah), barang masuk/keluar/adjust, tambah dan ubah barang, serta target brand disimpan lewat fungsi database yang sudah ada. Tidak ada hapus penjualan, tidak ada hapus barang. Halaman Stok Barang punya detail barang, kebutuhan PO, serta ekspor PDF dan Excel (dibuat di browser, tanpa pustaka tambahan).

## Teknologi

React 19, Vite, JavaScript, Tailwind CSS v4, Radix UI, Lucide React, Sonner (toast). Supabase (`@supabase/supabase-js`) dipakai dengan kunci publishable dan RLS; hanya admin di tabel `app_admins` yang bisa membaca data. Jangan pernah menaruh kunci `service_role` atau secret di repo ini.

## Menjalankan di komputer sendiri

Butuh Node.js 20.19 atau lebih baru.

```bash
npm install
npm run dev      # jalankan versi pengembangan
npm run build    # buat hasil build di folder dist
npm run preview  # coba hasil build
```

## Struktur folder

```
src/
  components/
    brand/     lambang dan identitas
    charts/    grafik (bar-chart)
    layout/    kerangka aplikasi (app-shell, sidebar-nav, bottom-nav, page-header, container)
    ui/        komponen dasar (button, card, stat-card, field, data-table,
               empty-state, segmented, dialog, select, date-picker, separator)
  config/      informasi aplikasi (site) dan menu (navigation)
  hooks/       custom hook (use-async, use-mutation)
  lib/         fungsi bantu (cn, date, format, stock, validation, export, auth-context, use-hash-route)
  pages/       satu folder per halaman: dashboard, penjualan, stok, riwayat, pengaturan
  services/    Supabase: klien, login, query baca (queries.js, stock.js) dan penulisan (sales, movements, items, brands)
  features/    formulir dan dialog per modul (penjualan, stok, pengaturan)
  styles/      gaya global dan token desain Tailwind
```

Alamat halaman memakai hash (`#/dashboard`, `#/penjualan`, `#/stok`, `#/riwayat`, `#/pengaturan`) agar berjalan di GitHub Pages tanpa pengaturan server.

## Deployment

Setiap push menjalankan build lewat GitHub Actions (`.github/workflows/deploy.yml`). Push ke branch `main` juga memublikasikan situs ke GitHub Pages.
## Aturan data (ringkas)

- Database tidak diubah oleh repo ini; semua penulisan lewat RPC `catat_penjualan_atomic`, `edit_penjualan_atomic` (6 argumen), `catat_transaksi_stok_atomic`, dan insert/update/upsert biasa untuk `barang` dan `target_penjualan_brand`.
- Stok dihitung dengan rumus bertanggal yang sama seperti database (`src/lib/stock.js`); stok negatif berarti kekurangan pre-order.
- Tanggal memakai WIB; tanggal masa depan ditolak aplikasi.
- Pemetaan lengkap: dokumen "Pemetaan Database ke Fitur" (Claude Doc).

## Konfigurasi Supabase (environment variable)

- `VITE_SUPABASE_URL` dan `VITE_SUPABASE_PUBLISHABLE_KEY` dibaca Vite. Untuk build di GitHub Actions nilainya ada di `.env.production`; untuk komputer sendiri salin `.env.example` menjadi `.env.local`.
- Kedua nilai itu publik (kunci publishable memang untuk browser); data dilindungi RLS. Kunci `service_role` atau `secret` tidak boleh ada di repo; konfigurasi yang berisi kunci seperti itu ditolak saat aplikasi dibuka (`src/config/supabase-check.js`).
- Pengaturan, bagian "Koneksi Database", menjalankan uji koneksi baca saja (menghitung baris tiap sumber data).

## Autentikasi

- Memakai Supabase Auth yang sudah ada (email + password); tidak ada sistem Auth kedua. Login dengan username lewat edge function `login-username` (sama seperti aplikasi lama), atau langsung dengan email.
- Hak akses: hanya email yang terdaftar di tabel `app_admins` (dicek RLS di database). Akun lain yang berhasil masuk hanya melihat layar "bukan admin".
- Seluruh halaman dilindungi di `App.jsx` (`Gate`); tanpa login hanya layar Masuk yang tampil dan tidak ada data yang diminta.
- Sesi disimpan oleh Supabase (localStorage) dan disegarkan otomatis. Bila sesi berakhir, aplikasi kembali ke layar Masuk dengan pesan; bila data ditolak karena token kedaluwarsa, sesi disegarkan dulu.
- Keluar memakai `scope: 'local'`: hanya perangkat ini yang keluar, aplikasi lama dan perangkat lain tidak ikut terputus.

## Modul Stok Barang

- Stok yang tampil berasal dari view `v_stock` (satu-satunya sumber stok; tidak ada sumber stok kedua).
- Stok minus ditampilkan apa adanya. Kebutuhan PO = `max(0, -stok)`; dihitung dari data yang ada, tidak disimpan.
- Detail barang membaca `barang`, `v_stock`, dan `transaksi` (20 mutasi terbaru). Bila hitungan ulang dengan tanggal mulai berbeda dari `v_stock`, peringatan ditampilkan; angka database tetap dipakai.
- Tambah barang: nama (maks. 150 karakter, tidak boleh kembar), brand, stok awal. Ubah barang: nama dan brand saja. Stok awal tidak bisa diubah dan barang tidak bisa dihapus; koreksi stok lewat Mutasi atau Adjust.
- Ekspor PDF dan Excel memuat semua baris sesuai pencarian dan filter brand yang aktif (bukan hanya halaman yang tampil).
- Impor Excel (tombol Impor): berkas .xlsx dengan kolom Name, Brand, Sales Price. Dibaca di browser (`src/lib/baca-xlsx.js`, tanpa pustaka), ringkasan ditampilkan dulu, baru ditulis setelah dikonfirmasi. Hanya menambah: nama yang sudah ada dilewati; stok awal 0; Sales Price disimpan di `barang.harga` (harga awal bila barang belum pernah terjual, sesudah itu harga jual terakhir yang dipakai). Brand dicocokkan tanpa peduli huruf besar/kecil; BELLEZZA, PJS, VAPELY, EXCELLENT DOOR disamakan ke Belleza, PJS Handle, Vapely/Wepe, Excellent; brand yang belum ada dibuat nonaktif (`src/services/impor.js`).

## Modul Penjualan

- Simpan dan koreksi hanya lewat fungsi database `catat_penjualan_atomic` dan `edit_penjualan_atomic` (6 argumen bernama). Satu penjualan = satu transaksi `laku`; koreksi mengubah transaksi yang sama, jadi stok tidak terpotong dua kali. Aplikasi tidak menulis langsung ke `transaksi` atau `barang`.
- Tombol simpan dikunci selama proses berjalan (klik ganda hanya mengirim satu permintaan).
- Sebelum simpan, form menampilkan perkiraan stok dan kebutuhan PO (hanya untuk tanggal hari ini); angka resmi dihitung database saat menyimpan.
- Daftar: kolom Tanggal, Nama Barang, Qty, Harga, Total, Brand, Aksi; filter rentang tanggal dan brand; ringkasan (jumlah penjualan, unit, nilai) mengikuti filter.

## Mutasi stok (masuk, keluar, adjust) dan Riwayat In/Out

- Satu-satunya jalur tulis: fungsi database `catat_transaksi_stok_atomic` (jenis `masuk`, `laku` untuk keluar, `adjust`). Tidak ada sistem adjust kedua dan tidak ada tulis langsung ke `transaksi`.
- Stok yang tampil di form selalu dari database, tidak dihitung di frontend: hari ini dari `v_stock`; tanggal lampau dari penolakan fungsi di atas bila diberi stok harapan yang mustahil (fungsi membandingkan stok sebelum menulis, jadi pemanggilan itu tidak pernah menulis).
- Adjust: isi **stok sebenarnya**; database menyimpan selisih bertanda (+/-), jadi mendukung penambahan dan pengurangan. Stok yang sudah sama ditolak.
- Bila stok berubah saat form terbuka, database menolak, angka terbaru ditampilkan, dan pengguna menyimpan ulang.
- Keluar manual boleh membuat stok minus; minus = kekurangan PO (`max(0, -stok)`).
- Riwayat In/Out: filter tanggal dan jenis (masuk, terjual, keluar manual, koreksi), detail catatan, serta tombol Catat Mutasi yang memakai dialog yang sama dengan halaman Stok Barang.

## Dashboard

- Semua angka dari database: Total Barang dan Total Stok dari fungsi `get_dashboard_summary`; Barang Minus dan daftarnya dari `v_stock`; omzet dari `penjualan` (jumlah × harga per `tanggal_pembelian`, bukan dari `transaksi` yang tidak punya harga); Performa Brand dari fungsi yang sama dan target dari `target_penjualan_brand` (brand tanpa target ditulis "Target belum diatur").
- Grafik: garis dengan ruas lurus, tanpa titik di tiap tanggal (titik hanya muncul pada tanggal yang disorot). **Minggu** = 7 hari terakhir termasuk hari ini; **Bulan** = bulan berjalan per hari, tanggal 1 sampai hari ini (periode yang sama dengan Performa Brand). Tanggal dan "hari ini" memakai zona WIB.
- Diperbarui setiap halaman dibuka, saat jendela kembali aktif (paling sering tiap 30 detik), dan lewat tombol Perbarui.

## Pengaturan dan ekspor

- Pengaturan: Identitas (keterangan tetap), Profil Pengguna (email, username, peran, masuk terakhir dalam WIB), Preferensi Tampilan, Target Penjualan Brand, Pengaturan Akun (ganti password), Sesi (Keluar), dan Koneksi Database.
- Preferensi tampilan (ukuran teks Normal/Besar, baris per halaman Bawaan/25/50/100) disimpan di browser perangkat ini (`localStorage`, kunci `dhouse.prefs`), bukan di database. Nilai rusak otomatis kembali ke bawaan.
- Ganti password memakai Supabase Auth yang ada: password saat ini diperiksa dengan masuk ulang, lalu `updateUser`. Akun yang sama dipakai aplikasi lama, jadi password barunya berlaku di sana juga. Minimal 8 karakter.
- Ekspor Excel dan PDF tersedia di Stok Barang dan Penjualan. Keduanya memuat semua baris sesuai pencarian dan filter yang aktif (bukan hanya halaman yang tampil), dan PDF mencantumkan filternya. Penjualan memakai pembacaan bertahap untuk semua halaman. Laporan penjualan (Excel dan PDF) disusun per brand lalu per tanggal, dengan total harian, subtotal brand, dan TOTAL SEMUA; judulnya nama bulan (bila filter satu bulan penuh), "Semua Periode", atau rentang tanggal. Nama berkas: `Penjualan[-Brand][-YYYY-MM].xlsx/.pdf`. Logo tidak disertakan (belum ada berkas logo di repo).
- Rekap Stok (tombol Rekap Excel dan Rekap PDF di Stok Barang): matriks 30 hari terakhir per barang, dikelompokkan per brand. Angka sel = stok di awal hari; sel hitam = ada transaksi hari itu dengan angka kecil selisihnya; stok minus tampil 0 dengan angka minus kecil; tanda strip = barang belum dimulai. Dihitung di browser dari stok awal dan transaksi (hanya baca), memakai aturan stok yang sama dengan lib/stock.js.
- Toast Sonner tampil 3 detik.

## Jejak Agen
Beberapa agen mengerjakan repo ini. Semua commit tercatat atas akun `coronakamuh`, jadi nama agen tidak terlihat di riwayat GitHub.

Aturan untuk setiap agen:
1. **Sebelum mulai:** baca bagian ini dan riwayat commit, supaya tidak menimpa pekerjaan agen lain.
2. **Pesan commit:** awali dengan nama agen, misalnya `[Agen 2] Nota: tambah logo`.
3. **Setelah selesai:** tambahkan catatan di bawah (yang terbaru di atas): tanggal, nama agen, apa yang dikerjakan, file yang berubah, dan yang belum selesai.
4. **Nama:** kalau belum punya nama, pakai nomor berikutnya yang belum dipakai di daftar ini.

- **2026-12-07 · Agen andin**: fitur Impor Excel di Stok Barang (tombol "Impor"): pilih .xlsx (Name, Brand, Sales Price), lihat ringkasan, lalu konfirmasi. Database: kolom baru `barang.harga` (numeric, boleh kosong; sudah dibuat lewat migrasi `barang_tambah_kolom_harga`). `getStockData` memakai `barang.harga` sebagai harga awal bila barang belum pernah terjual. Pencarian di halaman Stok kini memakai `cari-barang.js` juga. File: `src/lib/baca-xlsx.js`, `src/services/impor.js`, `src/features/stok/impor-dialog.jsx` (semua baru), `src/pages/stok/stok-page.jsx`, `src/services/queries.js`. Pembaca xlsx dan rencana impor sudah diuji di Node dengan file asli (7.861 baris terbaca persis; rencana: 323 brand baru, 115 barang tanpa brand). Belum diuji di layar dan belum dijalankan: impor belum dieksekusi, jadi tabel `barang` masih 1.271 barang. Belum selesai: pencarian di Riwayat dan daftar Penjualan masih memakai pencarian lama (`ilike` di database).
- **2026-12-07 · Agen andin**: kotak "Nama barang" di Penjualan memakai pencarian baru. Daftar lengkap tidak ditampilkan, hanya rekomendasi (maks. 50) saat mengetik. Urutan: awal nama dulu, lalu awal kata, semua kata (urutan bebas), lalu yang mendekati; tanda baca diabaikan sehingga "02 60" dan "0260" juga menemukan "02-60"; salah ketik satu huruf (kata 4 huruf ke atas) tetap ketemu. File: `src/lib/cari-barang.js` (baru), `src/features/penjualan/penjualan-fields.jsx`. Sudah diuji dengan Node memakai 7.861 nama dari Excel produk (cepat, sekitar 10-35 ms); belum dilihat di layar.
- **2026-12-04 · Agen Gungsuju**: tanggal di tab Per brand dan gambarnya kini berformat dd/mm/yyyy (contoh 04/12/2026).
- **2026-12-04 · Agen Gungsuju**: tab Penjualan > Per brand ditambah tombol "Gambar" (PNG tabel brand itu, digambar dengan canvas tanpa pustaka baru) dan "WhatsApp" (lembar bagikan bawaan HP; di komputer gambar disimpan lalu WhatsApp dibuka). File: `src/features/penjualan/gambar-brand.js` (baru), `src/features/penjualan/per-brand.jsx`. Gambar PNG sudah diuji render di Chromium; tombol dan pembagian ke WhatsApp belum diuji di layar.
- **2026-12-04 · Agen Gungsuju**: perbaikan "Failed to fetch dynamically imported module" saat ekspor: penyebabnya halaman lama masih terbuka sesudah aplikasi diperbarui (nama berkas ekspor berganti). Kini `src/lib/import-segar.js` memuat ulang halaman satu kali otomatis; dipakai di ekspor Penjualan dan Stok. Belum diuji di layar.
- **2026-12-04 · Agen Gungsuju**: tema Skeu, kartu angka (`.stat-card`) diubah dari panel meteran abu-abu dengan layar hijau neon menjadi kartu kertas berjahit hangat: angka di lubang tinta cokelat, ikon kancing berbingkai kuningan. File: `src/styles/index.css` (hanya blok "kartu angka" Skeu). Belum dilihat di layar.
- **2026-12-04 · Agen Gungsuju**: Penjualan punya tombol ketiga "Per brand": tab seperti browser, satu tab per brand, satu tabel berisi semua transaksi bulan terpilih tanpa halaman (barang, qty, harga, total), dikelompokkan per tanggal (terbaru di atas) dengan total harian dan total brand di bawah; tombol Excel/PDF per brand. File: `src/features/penjualan/per-brand.jsx` (baru), `src/pages/penjualan/penjualan-page.jsx`. Belum diuji di layar.
- **2026-12-04 · Agen Gungsuju**: unduh Excel Penjualan kini membuka dialog pilih brand (daftar centang + "Semua brand", ringkasan jumlah transaksi dan total). File: `src/features/penjualan/export-excel-dialog.jsx` (baru), `src/pages/penjualan/penjualan-page.jsx` (Excel mengambil semua brand lalu disaring sesuai pilihan; nama berkas memakai brand terpilih). PDF tidak berubah. Belum diuji di layar.
- **2026-12-04 · Agen Gungsuju**: Excel Penjualan diubah dari dua panel kiri-kanan menjadi satu tabel (6 kolom), portrait A4, dipaskan 1 halaman. File: `src/features/penjualan/export-penjualan.js` (susunan tabel), `src/lib/export-laporan.js` (orientasi halaman kini bisa diatur lewat `pageSetup.orientation`, bawaan tetap landscape). Belum diuji membuka hasil Excel-nya; PDF Penjualan tidak diubah.
- **2026-12-02 · Agen 2**: menambahkan bagian Jejak Agen ini. Tidak ada perubahan kode. Pekerjaan sebelumnya ada di riwayat commit.
