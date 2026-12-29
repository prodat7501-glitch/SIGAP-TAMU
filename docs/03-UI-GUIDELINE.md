# 03 - UI & COPYWRITING GUIDELINE

## 1. Prinsip Desain Visual (Formal, Berwibawa, Non-Navy, Non-AI Look)
- **Larangan Warna:** DILARANG menggunakan warna Navy (`#000080`, `#0F172A`, `#1E3A8A`) atau gradasi biru-ungu/indigo generik khas template AI.
- **Palet Warna Resmi (Warm Executive Charcoal, Deep Maroon/Burgundy & Brass Gold):**
  - **Primary Color:** Deep Crimson / Maroon Instansi (`#7F1D1D` / `#881337`) — Tegas, berwibawa, formal.
  - **Secondary / Surface Dark:** Warm Slate Charcoal (`#1C1917` / `#292524`) — Elegan dan modern untuk Top-Header dan elemen kontras tanpa nuansa biru/navy.
  - **Accent Color:** Muted Brass / Warm Gold (`#B45309` / `#D97706`) — Untuk garis aksen kop, penanda status terbatas, bintang penilaian, dan badge penting.
  - **Background Utama:** Warm Alabaster / Off-White (`#FAF9F6` / `#F5F5F4`) — Bersih, nyaman di mata, menyerupai kertas dokumen resmi berkualitas tinggi.
  - **Card Background:** Pure White (`#FFFFFF`) dengan border halus (`#E7E5E4`) dan bayangan tipis (`box-shadow: 0 1px 3px rgba(28, 25, 23, 0.08)`).
  - **Status Indikator Kehadiran Pimpinan/Pejabat:**
    - `ADA_DI_KANTOR` (Label publik ringkas: **`Ada`**): Emerald Forest (`#15803D`)
    - `SEDANG_RAPAT` (Label: `Sedang Rapat`): Amber Ochre (`#B45309`)
    - `DINAS_LUAR` / `TIDAK_DI_TEMPAT`: Terracotta / Muted Red (`#B91C1C`)

## 2. Tata Letak, Kop Resmi & Responsivitas (Opsi 1: Executive Top-Header + Bento Portal)
- **Top-Header Institusional (`SplitLayoutShell.tsx`):**
  - Latar Warm Slate Charcoal (`#1C1917`) bersih tanpa garis ornamen di sisi paling atas, dengan garis aksen Brass Gold (`#B45309`) tipis di bagian bawah header.
  - **Logo & Kop Resmi (Kiri Atas):** Menggunakan `public/logo-kpu.png` (tanpa latar belakang kotak putih; juga digunakan sebagai favicon aplikasi) berukuran proporsional mendampingi 3 baris teks kop:
    1. `KOMISI PEMILIHAN UMUM` (huruf kapital)
    2. **`KABUPATEN GORONTALO`** (huruf kapital, tebal/bold)
    3. `Jl. Katili Dulanimo Kel. Kayumerah Kec. Limboto` (ukuran kecil, jelas dibaca)
  - **Navigasi Desktop:** Horizontal penuh (`Dashboard`, `Rencana Kunjungan`, `Daftar Hadir`, `Survei`, `Cek Tiket`, `Panel Internal`).
  - **Navigasi Ponsel (Mobile-First Responsive):** Drawer menu atas + bilah navigasi bawah tetap (*sticky mobile bottom bar*) berisi 4 pintasan utama (`Beranda`, `Rencana`, `Hadir`, `Survei`) agar nyaman dioperasikan dengan satu tangan di layar handphone.
- **Papan Kehadiran Pimpinan dan Sekretariat Hari Ini di Dashboard (`/` — `LeaderPresenceShowcase.tsx`):**
  - Judul bagian atas: **`Kehadiran Pimpinan dan Sekretariat Hari Ini`**.
  - Menggunakan efek fokus eksekutif (`.sigap-presence-spotlight`): garis aksen atas Maroon–Brass Gold, bingkai berhalo hangat lembut, badge **Status Langsung** berdenyut, pita arahan *Langkah Pertama* agar tamu memeriksa kehadiran pimpinan dan sekretariat sebelum mengisi Daftar Hadir / Rencana Kunjungan, serta pintasan gulir cepat dari Hero.
  - Tata letak **2 Panel Responsif** (`lg:grid-cols-12`, bertumpuk vertikal di ponsel):
    1. **Panel Kiri (`lg:col-span-4` — Slide Foto Bergantian Seluruh Pimpinan & Pegawai Sekretariat):** Menampilkan potret vertikal besar penuh tinggi panel (`flex-1 min-h-[400px] lg:min-h-[510px]`, resolusi `sz=w1200`, `object-cover object-top` tanpa ruang kosong berlebih di bawah kartu) untuk **seluruh pimpinan utama serta pejabat Eselon IV / pegawai sekretariat yang terdaftar**, bergantian otomatis tiap 5 detik (jeda saat *hover*, dilengkapi tombol geser kiri/kanan dan indikator slide adaptif). **Tanpa tulisan label *"Pimpinan X/Y"* di sudut kiri atas foto** — hanya badge status kehadiran hidup di kanan atas, serta nama lengkap, jabatan utuh, NIP, keterangan publik, dan tombol **Bertamu** / **Jadwalkan**.
    2. **Panel Kanan (`lg:col-span-8` — Daftar Pimpinan Utama):** Menampilkan **khusus pimpinan utama** yang bertanda **`Daftar Utama`** (`tampil_dashboard = true`, misal 6 pimpinan utama) dalam grid 2 kolom (`md:grid-cols-2`) lengkap dengan foto bundar `64px`, nama, jabatan utuh, NIP, status berdenyut, sorotan aktif yang sinkron dengan panel kiri (dapat diklik untuk menyorot di panel kiri), serta tombol **Bertamu** dan **Jadwalkan**. Pejabat Eselon IV atau pegawai lain yang disetel **`Hanya di Slide`** (`tampil_dashboard = false`) tetap tampil bergantian di slide foto kiri tanpa memenuhi daftar pimpinan utama sebelah kanan.
- **Efek Notifikasi Kondisional pada Menu `Panel Internal` (`.sigap-panel-alert`):**
  - Aktif **hanya** ketika terdapat Rencana Kunjungan tertunda (`rencana_menunggu > 0`) atau Daftar Hadir menunggu konfirmasi (`menunggu_konfirmasi > 0`): tombol **Panel Internal** di header desktop (serta tombol menu & drawer di ponsel) menampilkan pendaran hangat Maroon–Brass Gold, sapuan kilau lembut, titik indikator berdenyut, dan angka total permohonan/tamu yang menunggu konfirmasi.
  - Ketika tidak ada rencana kunjungan maupun tamu yang menunggu (`0`), tombol **Panel Internal** tampil normal dan tenang tanpa efek maupun badge.
  - Seluruh animasi menghormati preferensi aksesibilitas `@media (prefers-reduced-motion: reduce)`.
- **Tata Letak Panel Internal (`/panel`):**
  - Tab operasional (**Antrean & Disposisi**, **Rencana Kunjungan**, **Riwayat Tamu**, **Bantu Input Tamu**, **Laporan & Survei**, **Pejabat & Akun**) ditempatkan di bagian paling atas tepat di bawah banner cakupan akses. Tab **Antrean & Disposisi** khusus menampilkan tamu aktif di lobi (`MENUNGGU_KONFIRMASI`, `DISETUJUI_MASUK`, `DIALIHKAN`) dan rencana disetujui yang akan berkunjung (`DISETUJUI`); tab **Rencana Kunjungan** khusus menampilkan rencana yang belum hadir (`TERJADWAL`, `DISETUJUI`, `JADWAL_ULANG`); sedangkan tamu yang sudah selesai kunjungan (`SELESAI` / Check-Out), dijadwalkan ulang dari lobi (`DITOLAK_JADWAL_ULANG`), serta rencana yang sudah **`HADIR`** atau **`DIBATALKAN`** otomatis berpindah ke tab **Riwayat Tamu** (dengan tombol **Hapus** khusus `SUPER_ADMIN` tetap tersedia di rincian riwayat). Khusus akun **`PIMPINAN` / `PEJABAT`**, kartu ringkas **Status Kehadiran Anda Saat Ini** (1 baris) ditempatkan paling atas sebelum judul **Manajemen Pelayanan Tamu** agar pejabat langsung dapat mengubah status kehadirannya begitu membuka panel, sedangkan untuk akun **`SUPER_ADMIN` / `RESEPSIONIS` / `SEKRETARIS`** daftar kolektif **Status Kehadiran Masing-Masing Pejabat** tetap ditempatkan di bawah konten tab agar operasional antrean tamu menjadi fokus utama. Badge oranye (`#B45309`) hanya digunakan untuk tugas aktif yang perlu ditindaklanjuti (**Antrean & Disposisi** dan **Rencana Kunjungan**), sedangkan penghitung informasi pada **Riwayat Tamu** dan **Laporan & Survei** menggunakan warna abu-abu netral. Pada tab **Laporan & Survei**, daftar **Saran, Masukan & Hasil Survei Kepuasan** ditempatkan langsung di bawah 4 KPI (di atas grafik) agar Super Admin langsung melihat nama responden beserta saran perbaikan tanpa harus menggulir jauh.
- **Navigasi Fokus & Auto-Scroll Otomatis (`src/lib/scroll-focus.ts` & `.sigap-focus-flash`):**
  - Setiap klik tombol edit/aksi (seperti **Ubah Profil & Foto**, **Ubah Akun / PIN**, **Catatan**, **Arahkan Tujuan**, atau tombol disposisi inline) otomatis menggulir halus langsung ke formulir isian, memfokuskan kolom input pertama, dan memberi kilas sorotan hangat; setelah tombol **Simpan** berhasil, tampilan otomatis kembali menggulir ke baris/kartu hasil pembaruan dengan kilas sorotan sehingga petugas tidak perlu menggulir manual naik-turun.
  - Setiap perpindahan menu atas, footer, navigasi bawah ponsel, maupun perpindahan tab Panel Internal (termasuk tombol pintasan **Status Kehadiran** di bar operasional) otomatis menggulir halus ke area konten tujuan.
- **Aturan CSS Tailwind v4:**
  - Seluruh class utilitas kustom (`.sigap-input`, `.sigap-card`, `.sigap-btn-primary`, `.sigap-btn-secondary`, `.sigap-dropdown-in`, `.sigap-scrollbar`) wajib berada di dalam `@layer components` pada `src/app/globals.css` agar utilitas padding seperti `pl-10` untuk input berikon tidak tertimpa dan tidak menutupi teks *placeholder*.
- **Dropdown Modern Terpadu (`ModernSelect.tsx`):**
  - Seluruh dropdown pada aplikasi (tujuan kunjungan, maksud kunjungan, generasi usia, jam kedatangan, pengarahan petugas, tautan pejabat, peran akun, dan pemilih tiket survei) menggunakan komponen kustom `ModernSelect` menggantikan `<select>` bawaan peramban yang memiliki sorotan biru sistem.
  - Menampilkan panel mengambang halus berpalet Alabaster–Maroon–Charcoal, fitur pencarian cepat instan saat opsi banyak (> 7 item), tata letak dua baris (**Nama Lengkap** tebal + **Jabatan / Divisi** di bawahnya), serta opsi pejabat paling atas (Ketua/`PIM-01`) berformat seragam **`Nama — Jabatan`** tanpa label awalan *"Pimpinan Instansi (...)"*.

## 3. Tipografi & Ikonografi
- **Font Heading:** `Plus Jakarta Sans` atau `Merriweather` (formal, tajam, institusional).
- **Font Body & Form:** `Plus Jakarta Sans` / `Inter` dengan keterbacaan tinggi (`line-height: 1.6`).
- **Ikon:** Menggunakan ikon vektor monokrom (`Lucide Icons`, `strokeWidth={1.75}`), hindari emoji berlebihan pada tombol atau header formal.

## 4. Standar Bahasa & Copywriting (100% Natural Bahasa Indonesia Baku-Komunikatif)
- **Aturan Anti-AI Copywriting:** Hindari kalimat kaku terjemahan mesin atau jargon hiperbolis seperti *"Selamat datang di masa depan pelayanan digital"* atau *"Swafoto biometrik cerdas"*.
- **Frasa Resmi yang Digunakan:**
  - Hero Utama: *"Selamat Datang di Sistem Informasi Gerbang Administrasi Pelayanan Tamu"*
  - Tombol Kunjungan di Kartu Pejabat: **"Bertamu"** dan **"Jadwalkan"**
  - Default Dropdown Tujuan, Maksud Kunjungan, Generasi Usia, serta Tanggal & Jam Rencana Kunjungan: `-- Pilih --` / kosong secara bawaan (tidak mempra-isi tanggal besok, jam `09:00`, maupun langsung mengarah ke Pimpinan agar tamu memilih secara sadar). Pada Daftar Hadir (`/buku-tamu`), waktu kedatangan dicatat otomatis secara *real-time* WITA oleh sistem, dan seluruh dropdown (`Generasi Usia`, `Pejabat / Bidang yang Dituju`, `Maksud Kunjungan`) juga default `-- Pilih --`.
  - Kartu Petunjuk Tujuan `Lainnya`: *"Tuliskan bagian atau pejabat yang ingin Anda temui. Bila ragu, pilih Sekretaris atau tanyakan kepada petugas resepsionis."*
  - Panduan Kamera: *"Arahkan wajah Anda ke dalam bingkai kamera dengan pencahayaan yang cukup."*
  - Pesan Error Kamera: *"Wajah belum terlihat jelas. Mohon posisikan wajah menghadap lurus ke kamera."*
  - Konfirmasi Sukses & Ucapan Terima Kasih: Menggunakan komponen terpadu (`ThankYouBannerCard`) setelah pengisian Rencana Kunjungan, Daftar Hadir Tamu, dan Survei Kepuasan.
  - **Standar Format Tanggal (`DD-MM-YYYY`):** Seluruh tampilan tanggal di aplikasi publik, Panel Internal, stempel jejak audit, draf pesan WhatsApp, maupun notifikasi Bot Telegram (termasuk pesan uji coba) wajib menggunakan format **`DD-MM-YYYY`** (misal: `03-01-2027` atau `03-01-2027, 14:00 WITA`), sementara penyimpanan internal Google Sheets dan atribut `value` input HTML tetap menggunakan format ISO `YYYY-MM-DD`.
