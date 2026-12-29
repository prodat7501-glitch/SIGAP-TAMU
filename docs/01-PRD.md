# 01 - PRODUCT REQUIREMENTS DOCUMENT (PRD)
**Nama Aplikasi:** SIGAP TAMU (Sistem Informasi Gerbang Administrasi Pelayanan Tamu)
**Instansi:** Komisi Pemilihan Umum (KPU) Kabupaten Gorontalo — Jl. Katili Dulanimo Kel. Kayumerah Kec. Limboto
**Arsitektur Deployment:**
- **Frontend:** Next.js 15 (App Router) + React + TypeScript + Tailwind CSS v4 -> Push ke GitHub (`https://github.com/prodat7501-glitch/SIGAP-TAMU.git`, branch `main`) -> Auto-Deploy via Vercel.
- **Backend & Database:** Google Apps Script (GAS) Web App + Google Sheets + Google Drive.
- **Endpoint GAS Aktif:** `https://script.google.com/macros/s/AKfycbzdBKLCxgidgRLoKqDMWOv3-PK5SQm6Es8BGIghmfOYCiMjEuvfeKS2extjEebNEVuh6Q/exec`
- **Target Folder Penyimpanan Foto & Berkas (Google Drive ID):** `195nt60UsC7fRb-b387Pz3PIIlnkg9OEk`

## 1. Latar Belakang & Tujuan
SIGAP TAMU adalah sistem resepsionis digital, penjadwalan kunjungan, dan survei kepuasan pelayanan tamu pada **KPU Kabupaten Gorontalo** yang menggantikan buku tamu manual. Aplikasi ini memastikan transparansi ketersediaan pimpinan & pejabat secara langsung, memverifikasi identitas visual tamu melalui deteksi wajah real-time, menyediakan formulir rencana kunjungan serta survei Indeks Kepuasan Masyarakat (IKM), serta mengatur hak akses disposisi tamu secara terisolasi per pejabat tujuan.

## 2. Role & Hak Akses Pengguna
1. **Tamu / Pengunjung (Publik / Kiosk / Mobile Web):**
   - Melihat dashboard publik: jam layanan & jam lokal WITA, ringkasan KPI kunjungan, daftar pejabat/pimpinan yang tampil di dashboard (foto, nama lengkap, jabatan, NIP, dan status kehadiran), serta grafik statistik kunjungan publik.
   - Mengajukan **Rencana Kunjungan** sebelum tiba di kantor dan memperoleh kode rencana (`R-...`) untuk mempercepat isi daftar hadir.
   - Mengisi **Daftar Hadir Tamu** (Buku Tamu Digital) lengkap dengan jenis kelamin, generasi usia, tujuan kunjungan, maksud kunjungan, persetujuan privasi, serta swafoto wajib berdeteksi wajah.
   - Mendapatkan **Kartu Tiket Tamu Digital** (`T-...`), memantau status disposisi kunjungan di halaman **Cek Tiket**, melakukan *Check-Out*, dan mengisi **Survei Kepuasan (4 unsur pelayanan)**.
   - Melihat transparansi publik hasil **Indeks Kepuasan Masyarakat (IKM)** beserta demografi responden berdasarkan Generasi Usia dan Jenis Kelamin.
2. **Pimpinan / Komisioner (`PIMPINAN`) & Pejabat / Kepala Bagian (`PEJABAT`) — Tertaut `id_pejabat`:**
   - **Hanya melihat** tamu, rencana kunjungan, dan statistik yang ditujukan kepada **dirinya sendiri**.
   - Mengubah status kehadiran **dirinya sendiri** secara langsung (`ADA_DI_KANTOR`, `SEDANG_RAPAT`, `DINAS_LUAR`, `TIDAK_DI_TEMPAT`) beserta keterangan publik.
   - Memberikan disposisi atas tamu yang menuju kepadanya: **Silakan Masuk**, **Mohon Menunggu**, **Alihkan ke Pejabat Lain**, **Jadwalkan Ulang**, atau **Tandai Selesai (Check-Out)**.
   - Mengganti PIN akses pribadinya secara mandiri melalui menu **Ubah PIN**.
3. **Sekretaris Pimpinan (`SEKRETARIS`):**
   - **Hanya melihat** seluruh tamu, rencana kunjungan, dan statistik yang ditujukan kepada **jajaran Pimpinan** (pejabat yang tampil di dashboard publik serta tujuan `"Pimpinan Instansi"`).
   - Mengelola status kehadiran seluruh jajaran Pimpinan.
   - Memberikan disposisi tamu Pimpinan, mengelola rencana kunjungan Pimpinan, membantu pendaftaran tamu (*Bantu Input Tamu*), dan mengganti PIN akses pribadinya secara mandiri.
4. **Front Office / Resepsionis (`RESEPSIONIS`):**
   - Melihat **seluruh** tamu dan rencana kunjungan dari semua tujuan (termasuk yang memilih tujuan **`Lainnya`**).
   - Mengarahkan / mengalihkan tujuan kunjungan tamu maupun rencana kunjungan ke pejabat yang tepat (tanpa kewenangan menekan **Setujui Jadwal** — persetujuan jadwal hanya dilakukan oleh Pejabat Tujuan, Sekretaris Pimpinan, atau Super Admin).
   - Membantu pendaftaran tamu di meja depan (*Bantu Input Tamu*), memantau check-in/check-out, mengelola status kehadiran semua pejabat dan pengaturan tampil di dashboard, serta mengganti PIN akses pribadinya secara mandiri.
5. **Super Admin (`SUPER_ADMIN`):**
   - Memiliki seluruh hak akses Front Office.
   - Mengelola master **Pejabat / Tujuan Kunjungan** (Nama, NIP, Jabatan, Tupoksi, Foto Pejabat ke Google Drive, dan opsi tampil di dashboard).
   - Mengelola **Akun & PIN Panel Internal** (membuat/mengubah akun, menautkan akun ke `id_pejabat`, mengaktifkan/menonaktifkan akun, serta mereset PIN jika ada pengguna lupa PIN).
   - Mengganti PIN akses pribadinya secara mandiri serta mengunduh laporan rekapitulasi kunjungan (CSV / Cetak Laporan).

## 3. Ruang Lingkup Fitur Utama
1. **Executive Bento Portal & Live Presence Board:** Tampilan utama dengan Top-Header Charcoal-Maroon, Kop resmi KPU Kabupaten Gorontalo, jam WITA live, 3 kartu aksi cepat, 4 KPI, papan **Kehadiran Pimpinan dan Sekretariat Hari Ini** berbingkai fokus eksekutif 2 panel (kiri: **Sorotan Foto Besar Bergantian** menampilkan seluruh pimpinan utama beserta pejabat Eselon IV / pegawai sekretariat terdaftar secara otomatis tiap 5 detik tanpa label teks *"Pimpinan X/Y"* di atas foto, lengkap dengan nama, jabatan, NIP, badge status kehadiran hidup, navigasi geser, dan tombol `Bertamu` & `Jadwalkan`; kanan: **Daftar Pimpinan Utama** khusus pejabat bertanda `Daftar Utama` / `tampil_dashboard = true` dalam grid 2 kolom yang tersinkronisasi dengan sorotan kiri), indikator notifikasi aktif pada tombol **Panel Internal** (muncul saat ada rencana kunjungan `TERJADWAL` maupun daftar hadir `MENUNGGU_KONFIRMASI`), *silent background refresh* tiap 2 menit, dan responsif penuh di layar ponsel (termasuk *mobile bottom navigation bar*).
2. **Rencana Kunjungan & Auto-Fill Daftar Hadir:** Wizard 2 langkah untuk pendaftaran jadwal kunjungan sebelumnya (dengan kode `R-...`) yang dapat ditarik otomatis pada halaman Daftar Hadir Tamu.
3. **Smart Digital Guestbook & AI Face-Detection Selfie Capture:** Wizard 3 langkah dengan data demografi (Jenis Kelamin & Generasi Usia), kartu pratinjau foto/jabatan pejabat terpilih, panduan Tupoksi, 11 opsi Maksud Kunjungan (+ `Lainnya`), petunjuk tujuan `Lainnya`, serta validasi deteksi wajah real-time via `@mediapipe/tasks-vision` (tanpa unggah file).
4. **Digital Visitor Pass, Pantau Status Rencana (`R-...`) & Tiket (`T-...`), Check-Out & Ucapan Terima Kasih:** Tiket kunjungan digital, halaman `/tiket` terpadu untuk memantau status Tiket Daftar Hadir (`T-...`) maupun Rencana Kunjungan (`R-...`, termasuk status *Disetujui* / *Dijadwalkan Ulang* beserta catatan alasan & jadwal pengganti), tombol 1-klik **Kirim Kabar WA** dengan draf pesan resmi otomatis di Panel Internal, serta kartu ucapan terima kasih terpadu setelah Rencana Kunjungan, Daftar Hadir, dan Survei.
5. **Transparansi Survei IKM, Demografi Responden & Saran Anonim:** Halaman `/survei` menampilkan nilai IKM, mutu pelayanan (A/B/C/D), grafik donat **Generasi Usia**, proporsi **Jenis Kelamin**, rincian 4 Unsur Pelayanan SIGAP TAMU, daftar **Saran & Masukan Pengunjung secara 100% anonim**, serta modal pengisian survei berbasis nomor WhatsApp / kode tiket yang otomatis mencatat *Check-Out*. Pada Panel Internal (`/panel` → Tab **Analitik & Laporan**), daftar saran & masukan survei ditampilkan dengan identitas nama tamu **hanya terlihat oleh `SUPER_ADMIN`**, sedangkan peran internal lainnya melihat sebagai **Responden Anonim**.
6. **Panel Internal Berbasis Peran (RBAC), Riwayat Tamu, Notifikasi Bot Telegram & Manajemen PIN Mandiri:** Akses panel `/panel` menggunakan PIN unik terenkripsi SHA-256 dengan isolasi data di server, **notifikasi instan Bot Telegram 24/7 terisolasi RBAC** (langsung terkirim dari server GAS meski kantor tutup/aplikasi tidak dibuka, dilengkapi **balasan otomatis `/start`, `/id`, `/chatid`** via relay webhook Vercel `/api/telegram-webhook` yang otomatis membalas angka Chat ID pribadi maupun grup sehingga pimpinan tidak perlu membuka `@userinfobot`), fitur pengarahan tujuan oleh Front Office, **tab & lencana otomatis Riwayat Tamu** (penanda peringatan *Pernah Dijadwalkan Ulang* beserta tanggal/catatan sebelumnya & badge *Pernah Diterima* agar pimpinan memprioritaskan tamu yang pernah diminta *reschedule*), manajemen master pejabat & akun oleh Super Admin, serta tombol **Ubah PIN** mandiri di setiap akun.
