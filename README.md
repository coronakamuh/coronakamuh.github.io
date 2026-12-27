# coronakamuh.github.io

Dhouse Digital: aplikasi Inventory & Sales Management untuk pencatatan penjualan, pengelolaan barang, stok, mutasi barang, dan laporan.

Status: **fitur tulis aktif** sesuai pemetaan database. Penjualan (catat dan ubah), barang masuk/keluar/adjust, tambah dan ubah barang, serta target brand disimpan lewat fungsi database yang sudah ada. Penjualan dan barang tanpa riwayat bisa dihapus (lihat Pengaturan), dan brand bisa dihapus permanen beserta seluruh datanya. Halaman Stok Barang punya detail barang, kebutuhan PO, serta ekspor PDF dan Excel (dibuat di browser, tanpa pustaka tambahan).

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

- **2026-12-27 · Agen 3** (v1.3): di form Catat Penjualan, kolom Jumlah terisi **1** secara bawaan (juga setelah simpan), dan isinya terblok saat kolom disentuh supaya ketikan langsung mengganti. Dialog Ubah Penjualan tetap memakai jumlah tersimpan. File: `penjualan-form.jsx`, `penjualan-fields.jsx`, `config/site.js`. Diuji di Chromium dengan server Supabase tiruan.
- **2026-12-27 · Agen Gungsuju** (v1.2, date picker): tanggal kini bisa DIKETIK (27/12/2026, 5-3, 05032026, 5 Mar 2026) selain dipilih di kalender; ketikan salah/di luar batas menampilkan pesan dan mengosongkan nilai (formulir menolak simpan). Prop `required` (Penjualan, Mutasi): tombol "Hapus" disembunyikan. "Hari ini" di kalender memakai WIB (`todayISO`). File: `src/components/ui/date-picker.jsx`, `src/lib/date.js` (`parseTyped`), `penjualan-fields.jsx`, `mutasi-dialog.jsx`, `export-rekap-dialog.jsx`. Pembaca tanggal diuji Node; tampilan belum diuji di layar.
- **2026-12-27 · Agen Gungsuju** (v1.1): layar awal Impor Excel diringkas jadi tiga poin; tombol "Pilih file Excel" dan "Unduh contoh file" tidak gepeng lagi di HP (penyebab: `flex-1` di susunan kolom). Tanda versi mulai dipakai: `site.version` di `src/config/site.js`, tampil di samping nama aplikasi; NAIKKAN di tiap update. Belum diuji di layar.
- **2026-12-27 · Agen Gungsuju**: Impor Excel: bila judul kolom di baris 1 tidak dikenali (misalnya file Odoo "Product Name" / "Forecasted Quantity"), baris 1 tetap dilewati sebagai judul dan data dibaca mulai baris 2: kolom pertama = Nama Barang, kolom lain yang isinya hampir semua angka = Stok. Pratinjau menampilkan catatan kolom mana yang dipakai. Kalau tidak ada kolom angka, tetap muncul pesan galat format. Stok seperti "3.00" atau "3,00" kini dibaca sebagai 3. Judul yang dikenali tetap dipakai seperti sebelumnya. File: `src/lib/impor-stok.js` (`tebakKolom`, `bacaStok`), `src/features/stok/impor-dialog.jsx`. Logika diuji Node; tampilan belum diuji di layar.
- **2026-12-25 · Agen 3**: tema baru **Laut** (terang bersih, minimalis: latar putih kebiruan, kartu putih bergaris tipis, aksen Navy menjadi biru laut `#0a6c96`; aksen lain tetap bisa dipilih). Pilihan ada di Pengaturan > Tampilan > Tema; tema bawaan tetap Kaca. File: `src/styles/laut.css` (baru), `src/main.jsx` (import), `src/lib/prefs.js`, `src/features/pengaturan/preferensi-card.jsx`, `index.html` (daftar tema di skrip awal agar tidak berkedip). Diuji di Chromium: tema tersimpan langsung dipakai saat dibuka, 5 pilihan muat di layar 390 px, pergantian aksen bekerja. Sidebar, bar bawah, dan Dashboard belum dilihat langsung karena butuh login (memakai token warna yang sama).
- **2026-12-24 · Agen Gungsuju**: batang/tanda scroll disembunyikan di seluruh web (halaman maupun kotak yang bisa digulir); menggulir tetap berfungsi. Blok CSS di akhir `src/styles/index.css`. Belum diuji di layar.
- **2026-12-24 · Agen Gungsuju**: Impor Excel: daftar pratinjau dipertinggi lagi (`max-h` = tinggi layar - 17rem, minimal 20rem). File: `src/features/stok/impor-dialog.jsx`. Belum diuji di layar.
- **2026-12-24 · Agen Gungsuju**: Impor Excel: area daftar pratinjau dilebarkan (dialog `max-w-4xl` lewat prop baru `extraWide` di `Modal`, tinggi daftar mengikuti tinggi layar, bukan 256px tetap). File: `src/components/ui/dialog.jsx`, `src/features/stok/impor-dialog.jsx`. Belum diuji di layar.
- **2026-12-24 · Agen Gungsuju**: Impor Excel: (1) tebakan brand kini membaca SELURUH nama barang, bukan hanya awalan (kata brand di mana saja; di awal sedikit diutamakan); (2) "Ganti nama barang lama": rekomendasi otomatis maksimal 3 barang paling mirip (membandingkan seluruh nama, urutan kata tidak penting, minimal mirip 30%), sisanya lewat kolom cari; (3) kotak centang barang baru kini KOSONG di awal ("Pilih semua" mati). File: `src/lib/impor-stok.js` (`tebakBrand`, `kemiripanNama`), `src/features/stok/impor-dialog.jsx`. Logika diuji Node; tampilan belum diuji di layar.
- **2026-12-24 · Agen Gungsuju**: Impor Excel: setelah "Simpan perubahan" jendela impor TIDAK ditutup lagi. Pratinjau tetap tampil dengan kotak hasil di atas (jumlah barang baru, diganti nama, stok disesuaikan, dan daftar yang gagal). Baris yang sudah tersimpan dikeluarkan dari daftar; yang gagal atau tidak dicentang tetap ada. Tombol "Impor file lain" dan "Tutup" tersedia; layar "hasil" lama dihapus. File: `src/features/stok/impor-dialog.jsx`, `src/services/impor.js` (`selesai`). Belum diuji di layar.
- **2026-12-24 · Agen Gungsuju**: Impor Excel: brand barang baru dipilihkan otomatis dari awalan nama ("Excelent pintu kayu" -> brand Excellent; cocok persis per kata, atau mirip untuk nama brand >= 5 huruf; seri: brand terpanjang), hanya brand aktif. Kolom Brand di file tetap didahulukan. Barang tetap masuk daftar centang dan brandnya bisa diganti; baris bertanda "Brand disarankan dari awalan nama". File: `src/lib/impor-stok.js` (`tebakBrand`), `src/features/stok/impor-dialog.jsx`. Belum diuji di layar.
- **2026-12-24 · Agen Gungsuju**: Impor Excel: tiap nama baru kini punya dua pilihan, "Barang baru" (bawaan, pilih brand) atau "Ganti nama barang lama" (cari/pilih barang lama, urut paling mirip, tombol "Pilih yang mirip"). Ganti nama memakai `ubahBarang` (brand dan riwayat tetap), lalu stok disesuaikan lewat adjust bila angkanya beda. Barang lama yang namanya ada di file tidak bisa jadi target, dan satu barang lama hanya untuk satu baris. File: `src/lib/impor-stok.js` (`cocokIds`, `miripId`), `src/services/impor.js` (`ganti`), `src/features/stok/impor-dialog.jsx`. Belum diuji di layar.
- **2026-12-24 · Agen Gungsuju**: Impor Excel diubah: cukup kolom Nama Barang dan Stok (Qty/Jumlah juga dikenali); kolom Brand opsional (dipakai sebagai pilihan awal bila cocok dan aktif). Nama baru: kotak centang TERISI di awal, tiap baris punya pilihan brand (WAJIB; tombol Simpan terkunci sampai semua yang dicentang punya brand) dan ada "Pasang brand ke semua yang dicentang". Sebelumnya: centang kosong dan brand wajib dari file. File: `src/lib/impor-stok.js`, `src/features/stok/impor-dialog.jsx`. Belum diuji di layar.
- **2026-12-24 · Agen Gungsuju**: fitur Impor Excel di Stok Barang (tombol "Impor"): pilih .xlsx (kolom Nama Barang, Brand, Stok; judul di baris 1), pratinjau dulu (tab Baru, Stok berubah, Dilewati), baru disimpan setelah "Simpan perubahan". Barang lama: stok ditetapkan sesuai file lewat adjust (`catatMutasi`, tanggal hari ini, selisih tercatat, riwayat utuh). Nama baru HANYA dibuat bila dicentang satu per satu (bawaan kosong), diberi tanda bila mirip barang yang ada. Barang yang tidak ada di file tidak diubah. Tanpa password ulang. File: `src/lib/baca-xlsx.js` (pembaca xlsx, dari riwayat git milik Agen andin, bc6b14a), `src/lib/impor-stok.js` (rencana, murni), `src/services/impor.js` (simpan satu per satu), `src/features/stok/impor-dialog.jsx`, `src/pages/stok/stok-page.jsx`. Logika sudah diuji dengan Node (tulis xlsx, baca, susun rencana); dialog dan penyimpanan ke Supabase belum diuji di layar.
- **2026-12-24 · Agen 3**: fitur Hapus brand permanen di Pengaturan > Brand (ikon tempat sampah per baris). Dialog menampilkan jumlah barang, penjualan, dan mutasi yang ikut hilang, dan nama brand harus diketik ulang. Penghapusan lewat fungsi database baru `hapus_brand_aman(p_brand_id, p_nama_konfirmasi)` (atomik: penjualan, mutasi, barang, target, brand; hanya admin; salinan SQL di `supabase/hapus_brand_aman.sql`). Fungsi itu SUDAH diterapkan ke database produksi atas persetujuan pemilik dan diuji dengan data contoh yang di-rollback. File: `src/services/brands.js` (`ringkasanBrand`, `hapusBrand`), `src/features/pengaturan/brand-target.jsx`. Dialog diuji di Chromium dengan server Supabase tiruan; belum dicoba di aplikasi sungguhan.
- **2026-12-16 · Agen 3**: animasi morph halus (200 ms) di semua komponen: transisi bentuk, warna, dan bayangan, dialog dan menu memuai dari pemicunya, isi tab naik pelan. Mati otomatis bila perangkat memilih kurangi gerakan. File: `src/styles/morph.css` (baru), `src/main.jsx` (satu baris import). Diuji di Chromium (tema Skeu); tema lain belum dilihat.
- **2026-12-15 · Agen 3**: kartu angka di Stok Barang diringkas (tinggi 120 px menjadi 94 px di layar 480 px). Dashboard tidak berubah: `StatCard` mendapat opsi `compact` yang hanya dipakai di Stok. File: `src/components/ui/stat-card.jsx`, `src/pages/stok/stok-page.jsx`. Diuji di Chromium (tema Skeu).
- **2026-12-15 · Agen Gungsuju**: Skeu, ikon kartu angka dilembutkan: kancing krem timbul dengan gambar ikon berwarna aksen (tanpa bulatan hijau mengilap dan cincin kuningan). File: `src/styles/index.css` (blok `.stat-ikon` Skeu). Belum dilihat di layar.
- **2026-12-15 · Agen Gungsuju**: Ekspor Rekap Stok (PDF dan Excel) kini bisa memilih brand yang dimasukkan (centang + Semua brand) dan tiap brand boleh diberi rentang tanggal sendiri ("Atur tanggal"); sel di luar rentang brand itu dikosongkan dan legenda ditambah keterangannya. File: `src/features/stok/export-rekap-dialog.jsx`, `export-rekap.js` (`loadRecap(range, plan)`), `src/lib/rekap-stok.js` (`cell.blank`), `src/lib/rekap-rentang.js` (`defaultRange`), `src/pages/stok/stok-page.jsx`. Belum diuji di layar.
- **2026-12-09 · Agen Gungsuju**: perbaikan Per brand di HP: halaman melebar ke samping karena baris tab tidak boleh menyempit (`min-w-0` pada Tabs.Root) dan batang gulir tab menimpa sambungan tab (disembunyikan). File: `per-brand.jsx`, `index.css`. Belum diuji di layar.
- **2026-12-09 · Agen Gungsuju**: tab brand yang dipilih di Penjualan > Per brand kini menyatu dengan kartu di bawahnya (warna sama, garis atas kartu terputus di bawah tab, sudut bawah tab melengkung keluar) di semua tema. File: `src/styles/index.css` (blok "Penjualan > Per brand" di akhir, token `--bt-bg` dan `--bt-line` per tema), `src/features/penjualan/per-brand.jsx`. Di Glass kartu Per brand kini warna polos (bukan transparan) agar tab dan kartu sama persis. Diuji render CSS di Chromium (Glass, Kaca, Skeu); Neumorph dan tampilan penuh di aplikasi belum dilihat.
- **2026-12-07 · Agen andin**: semua perubahan Agen andin di sesi ini DIBATALKAN atas permintaan pemilik (salah project): pencarian nama barang baru (`cari-barang.js`), fitur Impor Excel (`baca-xlsx.js`, `impor.js`, `impor-dialog.jsx`), dan perubahan di `penjualan-fields.jsx`, `stok-page.jsx`, `queries.js`. Keempat berkas itu dikembalikan persis seperti sebelumnya, tiga berkas baru dihapus, dan kolom `barang.harga` di database dihapus lagi. Tidak ada data yang pernah diimpor.
- **2026-12-04 · Agen Gungsuju**: tanggal di tab Per brand dan gambarnya kini berformat dd/mm/yyyy (contoh 04/12/2026).
- **2026-12-04 · Agen Gungsuju**: tab Penjualan > Per brand ditambah tombol "Gambar" (PNG tabel brand itu, digambar dengan canvas tanpa pustaka baru) dan "WhatsApp" (lembar bagikan bawaan HP; di komputer gambar disimpan lalu WhatsApp dibuka). File: `src/features/penjualan/gambar-brand.js` (baru), `src/features/penjualan/per-brand.jsx`. Gambar PNG sudah diuji render di Chromium; tombol dan pembagian ke WhatsApp belum diuji di layar.
- **2026-12-04 · Agen Gungsuju**: perbaikan "Failed to fetch dynamically imported module" saat ekspor: penyebabnya halaman lama masih terbuka sesudah aplikasi diperbarui (nama berkas ekspor berganti). Kini `src/lib/import-segar.js` memuat ulang halaman satu kali otomatis; dipakai di ekspor Penjualan dan Stok. Belum diuji di layar.
- **2026-12-04 · Agen Gungsuju**: tema Skeu, kartu angka (`.stat-card`) diubah dari panel meteran abu-abu dengan layar hijau neon menjadi kartu kertas berjahit hangat: angka di lubang tinta cokelat, ikon kancing berbingkai kuningan. File: `src/styles/index.css` (hanya blok "kartu angka" Skeu). Belum dilihat di layar.
- **2026-12-04 · Agen Gungsuju**: Penjualan punya tombol ketiga "Per brand": tab seperti browser, satu tab per brand, satu tabel berisi semua transaksi bulan terpilih tanpa halaman (barang, qty, harga, total), dikelompokkan per tanggal (terbaru di atas) dengan total harian dan total brand di bawah; tombol Excel/PDF per brand. File: `src/features/penjualan/per-brand.jsx` (baru), `src/pages/penjualan/penjualan-page.jsx`. Belum diuji di layar.
- **2026-12-04 · Agen Gungsuju**: unduh Excel Penjualan kini membuka dialog pilih brand (daftar centang + "Semua brand", ringkasan jumlah transaksi dan total). File: `src/features/penjualan/export-excel-dialog.jsx` (baru), `src/pages/penjualan/penjualan-page.jsx` (Excel mengambil semua brand lalu disaring sesuai pilihan; nama berkas memakai brand terpilih). PDF tidak berubah. Belum diuji di layar.
- **2026-12-04 · Agen Gungsuju**: Excel Penjualan diubah dari dua panel kiri-kanan menjadi satu tabel (6 kolom), portrait A4, dipaskan 1 halaman. File: `src/features/penjualan/export-penjualan.js` (susunan tabel), `src/lib/export-laporan.js` (orientasi halaman kini bisa diatur lewat `pageSetup.orientation`, bawaan tetap landscape). Belum diuji membuka hasil Excel-nya; PDF Penjualan tidak diubah.
- **2026-12-02 · Agen 2**: menambahkan bagian Jejak Agen ini. Tidak ada perubahan kode. Pekerjaan sebelumnya ada di riwayat commit.
