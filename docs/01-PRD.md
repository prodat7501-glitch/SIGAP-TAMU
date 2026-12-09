# 01 - PRODUCT REQUIREMENTS DOCUMENT (PRD)
**Nama Aplikasi:** SIGAP TAMU (Sistem Informasi Gerbang Administrasi Pelayanan Tamu)
**Arsitektur Deployment:**
- **Frontend:** Web App (Next.js / React + Vite) -> Push ke GitHub -> Deploy via Vercel.
- **Backend & Database:** Google Apps Script (GAS) Web App + Google Sheets + Google Drive.
- **Endpoint GAS Aktif:** `https://script.google.com/macros/s/AKfycbzdBKLCxgidgRLoKqDMWOv3-PK5SQm6Es8BGIghmfOYCiMjEuvfeKS2extjEebNEVuh6Q/exec`
- **Target Folder Penyimpanan Foto & Berkas (Google Drive ID):** `195nt60UsC7fRb-b387Pz3PIIlnkg9OEk`

## 1. Latar Belakang & Tujuan
SIGAP TAMU adalah sistem resepsionis digital dan manajemen kunjungan tamu instansi yang menggantikan buku tamu manual. Aplikasi ini memastikan transparansi ketersediaan pimpinan di kantor, memverifikasi identitas visual tamu secara akurat melalui deteksi wajah real-time, serta meneruskan permohonan audiensi/kunjungan langsung ke Pimpinan Instansi atau Sekretaris/Ajudan.

## 2. Role & Hak Akses Pengguna
1. **Tamu / Pengunjung (Public Kiosk / Mobile Web):**
   - Melihat status kehadiran pimpinan secara real-time (Ada di Tempat / Rapat / Dinas Luar / Tidak di Tempat).
   - Mengisi formulir buku tamu digital.
   - Melakukan swafoto wajib dengan validasi deteksi wajah.
   - Mendapatkan Kode Tiket Kunjungan (QR/Kode Booking) & memantau status persetujuan kunjungan.
   - Melakukan *Check-Out* (Selesai Kunjungan) & mengisi survei kepuasan singkat.
2. **Resepsionis / Petugas Piket (Front Desk Admin):**
   - Memverifikasi kedatangan tamu di lokasi.
   - Membantu input tamu (jika tamu kesulitan menggunakan perangkat).
   - Mencetak/menampilkan kartu akses digital tamu.
   - Memperbarui status kehadiran pimpinan atas arahan sekretariat.
3. **Pimpinan Instansi & Sekretaris/Ajudan (Executive Dashboard):**
   - Mengubah status kehadiran pimpinan secara real-time (1-klik toggle + catatan singkat).
   - Menerima notifikasi/daftar tamu yang meminta bertemu langsung.
   - Memberikan disposisi/keputusan cepat: **Terima Tamu**, **Jadwalkan Ulang**, atau **Delegasikan ke Pejabat Terkait**.
4. **Super Admin:**
   - Mengelola daftar Pejabat/Tujuan Kunjungan, konfigurasi sistem, dan mengunduh laporan rekapitulasi kunjungan (CSV/PDF).

## 3. Ruang Lingkup Fitur Utama (Standar Pelayanan Tamu Global)
1. **Live Executive Presence Board:** Papan status kehadiran pimpinan di halaman utama yang informatif tanpa membocorkan detail agenda rahasia.
2. **Smart Digital Guestbook:** Formulir pendaftaran kunjungan terstruktur dengan pilihan tujuan langsung ke Pimpinan atau Bidang terkait, keperluan, jumlah rombongan, dan nomor WhatsApp aktif.
3. **AI Face-Detection Selfie Capture:** Kamera wajib di browser (WebRTC + MediaPipe/face-api.js) yang mendeteksi keberadaan wajah manusia secara nyata sebelum tombol "Ambil Foto & Kirim" aktif (mencegah foto langit-langit, lantai, benda mati, atau layar kosong).
4. **Digital Visitor Pass & Check-Out System:** Kode tiket unik untuk setiap kunjungan guna mencatat durasi kunjungan (*Check-In* hingga *Check-Out*).
5. **Executive Triage & Disposition:** Panel khusus pimpinan/sekretaris untuk merespons tamu yang menunggu di lobi.
6. **Dashboard Analitik & Log Kunjungan:** Statistik jumlah tamu harian/bulanan, rata-rata durasi tunggu, dan ekspor laporan.
