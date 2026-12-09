# 02 - USER FLOW (ALUR PENGGUNAAN APLIKASI)

## 1. Alur Tamu (Check-In Mandiri / Kiosk)
1. **Landing Page:** Tamu membuka aplikasi SIGAP TAMU -> Melihat panel status kehadiran Pimpinan Instansi saat ini (misal: *"Pimpinan: Ada di Kantor"* atau *"Pimpinan: Sedang Dinas Luar"*).
2. **Mulai Pendaftaran:** Tamu menekan tombol **"Isi Buku Tamu"**.
3. **Input Data Kunjungan:**
   - Nama Lengkap & NIK/NIP (opsional/sesuai kebutuhan instansi).
   - Asal Instansi / Perusahaan / Masyarakat Umum.
   - Nomor WhatsApp aktif.
   - Tujuan Kunjungan: Pilih langsung **Pimpinan Instansi** (atau pejabat/bidang lain jika pimpinan sedang dinas luar).
   - Waktu Kedatangan (otomatis terisi timestamp saat ini) & Estimasi Keperluan.
   - Maksud dan Tujuan Kedatangan (detail singkat).
   - Jumlah Tamu yang hadir.
4. **Verifikasi Swafoto (Wajib Deteksi Wajah):**
   - Aplikasi meminta izin kamera depan.
   - Sistem memindai wajah secara real-time dengan indikator bingkai (*bounding box* halus).
   - Jika wajah tidak terdeteksi / terlalu gelap / lebih dari 3 wajah / tertutup masker penuh -> Tombol ambil foto terkunci dengan pesan panduan natural.
   - Jika 1 wajah terdeteksi jelas -> Tombol **"Ambil Foto"** aktif -> Preview hasil -> Konfirmasi.
5. **Submit & Tiket Kunjungan:**
   - Data + Foto Base64 dikirim ke Endpoint Google Apps Script.
   - GAS menyimpan foto ke Google Drive Folder (`195nt60UsC7fRb-b387Pz3PIIlnkg9OEk`) dan mencatat baris baru di Google Sheets.
   - Layar menampilkan **Kartu Tiket Tamu Digital** (Kode Tiket, Nama, Tujuan, Status: *Menunggu Konfirmasi*).
6. **Check-Out Tamu:**
   - Saat selesai bertamu, tamu atau resepsionis menekan tombol **"Selesai Kunjungan / Check-Out"** menggunakan Kode Tiket, lalu mengisi penilaian pelayanan (1–5 bintang).

## 2. Alur Pimpinan / Sekretaris (Manajemen Kehadiran & Disposisi)
1. **Login Panel Internal:** Masuk menggunakan PIN/Kredensial Pimpinan atau Sekretaris.
2. **Update Status Kehadiran:**
   - Memilih status: `ADA_DI_KANTOR`, `SEDANG_RAPAT`, `DINAS_LUAR`, atau `TIDAK_DI_TEMPAT`.
   - Menambahkan keterangan singkat untuk publik (contoh: *"Dapat ditemui hingga pukul 15.00 WITA"* atau *"Diwakili oleh Sekretaris"*).
3. **Respon Tamu Masuk:**
   - Melihat kartu daftar tamu yang menargetkan Pimpinan lengkap dengan foto swafoto dan maksud tujuan.
   - Memilih tindakan: **Silakan Masuk (Disetujui)**, **Mohon Menunggu (Antre)**, atau **Dialihkan ke Pejabat Lain** (dengan catatan).

## 3. Alur Resepsionis (Monitoring Lobi)
1. Memantau daftar tamu aktif hari ini (Status: *Menunggu*, *Sedang Bertamu*, *Selesai*).
2. Membantu *Check-In* atau *Check-Out* tamu.
3. Melihat log audit seluruh kunjungan.
