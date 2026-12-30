# 06 - BUSINESS RULES & VALIDATION LOGIC

## 1. Aturan Deteksi Wajah Swafoto (Anti-Anomali)
Aplikasi wajib menjalankan validasi pada sisi klien (`src/components/FaceCaptureCamera.tsx`) dan diverifikasi ulang skornya di server sebelum mengizinkan pendaftaran tamu:
1. **Wajib Kamera Live (No File Upload):** Input `<input type="file">` dilarang mutlak pada alur Buku Tamu / Daftar Hadir. Foto tamu hanya boleh berasal dari stream `navigator.mediaDevices.getUserMedia({ video: { facingMode: "user" } })`. *(Unggah foto file hanya diperbolehkan khusus Super Admin saat mengelola potret resmi pejabat di `AdminSettingsTab.tsx`.)*
2. **Validasi AI Face Detection (`@mediapipe/tasks-vision`):**
   - **Deteksi Keberadaan Wajah:** Harus terdeteksi minimal **1 wajah manusia** dengan skor keyakinan (*confidence score*) $\ge 0.80$ ($80\%$).
   - **Pencegahan Foto Anomali:** Jika kamera diarahkan ke langit-langit, meja, dinding, lantai, atau kondisi terlalu gelap -> tombol **Ambil Foto** terkunci (`disabled`) dengan pesan panduan natural.
   - **Proporsi Wajah:** Luas bounding box wajah minimal mencakup $12\%$ dari area frame kamera agar wajah tamu dapat dikenali jelas.
   - **Kompresi Otomatis:** Sebelum dikirim ke GAS, gambar di-resize ke lebar maksimal `640px` (format JPEG kualitas `0.78`) sehingga ukuran Base64 tetap ringan (`60 KB – 120 KB`).

## 2. Aturan Formulir Tujuan, Maksud Kunjungan & Demografi
1. **Default Kosong / `-- Pilih --`:** Baik pada `/rencana-kunjungan` maupun `/buku-tamu` (serta formulir penjadwalan ulang di Panel Internal), pilihan default **Tanggal Rencana Kunjungan** wajib kosong (`''`, tidak mempra-isi tanggal besok), **Perkiraan Jam Kedatangan** wajib `-- Pilih --` (tidak mempra-isi `09:00`), serta **Generasi Usia**, **Tujuan Kunjungan**, dan **Maksud Kunjungan** wajib `-- Pilih --` (kecuali bila dipra-isi langsung dari tombol **Bertamu** / **Jadwalkan** pada kartu pejabat di Dashboard atau **Isi Otomatis** kode rencana). Pada Daftar Hadir (`/buku-tamu`), tanggal & jam kedatangan dicatat otomatis oleh sistem secara *real-time* WITA saat tamu *check-in*, dan seluruh isian di-reset kembali ke kosong / `-- Pilih --` saat tombol pendaftaran tamu berikutnya ditekan.
2. **Format Opsi, Pratinjau Pejabat & Opsi `Lainnya`:**
   - Seluruh pejabat pada daftar **Tujuan Kunjungan** (termasuk `PIM-01` di urutan teratas) ditampilkan seragam dengan format **Nama Lengkap + Jabatan** (tanpa menuliskan *"Pimpinan Instansi (...)"*) menggunakan komponen `ModernSelect` berfitur pencarian cepat; kompatibilitas mundur terhadap data historis `"Pimpinan Instansi"` tetap dijaga.
   - Saat tamu memilih pejabat dari daftar, aplikasi menampilkan kartu pratinjau berisi **Foto (atau avatar inisial default), Nama Lengkap, dan Jabatan** (`SelectedOfficialCard.tsx`).
   - Jika tamu memilih **`Lainnya`** (*Sebutkan pejabat atau bagian secara manual*), tampil kartu petunjuk merah lembut (*"Tuliskan bagian atau pejabat yang ingin Anda temui..."*) dan kolom isian manual wajib diisi.
3. **Maksud Kunjungan:** Menyediakan 11 pilihan standar pelayanan kantor termasuk opsi **`Lainnya`** yang membuka kolom isian manual tersendiri.
4. **Data Demografi Responden:** Field **Jenis Kelamin** (`Laki-laki` / `Perempuan`) dan **Generasi Usia** (`Gen Z`, `Milenial`, `Gen X`, `Baby Boomer / Lansia`) wajib diisi pada Rencana Kunjungan dan Daftar Hadir Tamu agar grafik demografi responden pada halaman **Survei IKM** terisi secara otomatis saat tamu menyelesaikan survei.

## 3. Aturan Hak Akses Berbasis Peran & Pejabat (RBAC)
Isolasi data **WAJIB** ditegakkan di sisi server (`Code.gs`), bukan hanya disembunyikan di UI:
1. **Pimpinan / Pejabat Individu (`PIMPINAN` / `PEJABAT`):**
   - Wajib tertaut ke satu `id_pejabat` pada `USERS_INTERNAL`.
   - Hanya menerima & dapat memproses tamu/rencana yang targetnya cocok dengan pejabat tertaut tersebut.
   - Hanya dapat mengubah status kehadiran dirinya sendiri (tidak dapat mengubah `tampil_dashboard` atau kehadiran pejabat lain).
2. **Sekretaris Pimpinan (`SEKRETARIS`):**
   - **Hanya boleh melihat dan mengelola seluruh tamu serta rencana kunjungan jajaran Pimpinan** (pejabat dengan `tampil_dashboard === true` serta target `"Pimpinan Instansi"`).
   - Dapat mengubah status kehadiran jajaran Pimpinan dan membantu input tamu, namun tidak melihat tamu milik bidang/subbagian non-pimpinan atau tujuan `Lainnya`.
3. **Front Office / Resepsionis (`RESEPSIONIS`):**
   - Melihat seluruh tamu & rencana kunjungan dari semua tujuan termasuk `Lainnya`.
   - Berwenang mengarahkan / mengalihkan tujuan kunjungan tamu maupun rencana kunjungan ke pejabat tujuan terdaftar atau memilih **`Lainnya (Sebutkan nama / tujuan secara manual)`** dengan kolom nama tujuan yang otomatis terisi mengikuti tujuan yang diisi tamu (`DIALIHKAN` / `Arahkan Tujuan`); setelah diarahkan ke pejabat terdaftar, data tersebut otomatis muncul di panel pejabat tujuan.
   - **Tidak berwenang menyetujui rencana kunjungan (`DISETUJUI`)** — ditolak di server maupun disembunyikan di UI. Persetujuan jadwal kunjungan hanya dilakukan oleh **Pejabat Tujuan**, **Sekretaris Pimpinan**, atau **Super Admin**, dan setiap perubahan status/pengarahan otomatis mencatat stempel **nama petugas, peran, serta jam WITA**.
   - Dapat mengelola kehadiran semua pejabat dan pengaturan tampil di dashboard.
4. **Super Admin (`SUPER_ADMIN`):**
   - Memiliki seluruh wewenang Front Office ditambah otoritas tunggal untuk mengelola master pejabat (`manageOfficial`), master akun internal (`getUsersInternal`, `manageInternalUser`), serta menghapus data kunjungan tamu (`deleteGuestVisit` — termasuk memindahkan foto swafoto di Google Drive ke Sampah & menghapus survei terkait) dan rencana kunjungan (`deletePlannedVisit`) melalui konfirmasi ganda di UI.

## 4. Keamanan PIN, Privasi Data, Anti-Injeksi & Stabilitas Transaksi
1. **Manajemen PIN, Anti Brute-Force & Revokasi Sesi Instan:**
   - PIN minimal 6 karakter (maksimal 24 karakter, tanpa spasi) dan disimpan sebagai hash **SHA-256** (PIN plaintext manual di Spreadsheet otomatis dimigrasi menjadi hash SHA-256 pada login pertama yang berhasil).
   - **Anti Brute-Force Login:** Maksimal 5 kali percobaan PIN gagal dalam 5 menit; jika terlampaui, login dikunci sementara selama 15 menit menggunakan `CacheService`.
   - **Keunikan PIN:** Satu PIN tidak boleh digunakan oleh lebih dari satu akun (dicek baik saat `manageInternalUser` oleh Super Admin maupun `changeOwnPin` oleh user).
   - **Token HMAC-SHA256 & Revokasi Sesi:** Token ditandatangani dengan `Utilities.computeHmacSha256Signature` + perbandingan *constant-time*, serta diverifikasi ulang terhadap `USERS_INTERNAL` (status aktif & versi PIN) sehingga penonaktifan akun atau perubahan PIN langsung mencabut seluruh sesi lama seketika.
   - **Normalisasi Role & Proteksi Lockout Super Admin:** Server otomatis menormalisasi penulisan role (spasi/tanda hubung menjadi underscore) dan mencegah pengubahan/penonaktifan akun `SUPER_ADMIN` aktif terakhir agar sistem tidak pernah terkunci.
2. **Privasi Publik, Anti-Enumerasi & Kiosk Safety (UU PDP):**
   - **Kode Unik Non-Sekuensial:** Seluruh kode `T-...`, `R-...`, dan `S-...` menggunakan sufiks acak 4 karakter (`T-YYMMDD-XXXX-RRRR`) untuk mencegah enumerasi IDOR.
   - **Perlindungan WA, NIK & Swafoto Publik:** Nomor WA dan NIK mentah tidak pernah ditampilkan di halaman publik (`/`, `/tiket`, `/survei`); pada `lookupPlannedVisit`, WA & NIK mentah hanya dibuka jika tamu memverifikasi **4 digit terakhir WA**. URL foto swafoto Drive tidak diekspos pada endpoint publik `getTicketStatus` (hanya tampil segel *Swafoto Terverifikasi*, sementara foto penuh hanya tampil di Panel Internal terautentikasi).
   - **Keamanan Perangkat Lobi Bersama (Kiosk):** Kode tiket/rencana terakhir disimpan di `sessionStorage` (bukan `localStorage` permanen) dan halaman `/tiket` menyediakan tombol **Bersihkan** untuk mengosongkan layar seketika.
   - **Privasi Saran & Masukan Survei:** Di halaman publik (`/survei`), saran & masukan pengunjung selalu ditampilkan **100% anonim** tanpa nama, nomor WA, maupun kode tiket. Di Panel Internal (`/panel` → Tab **Laporan & Survei**), nama tamu & kode tiket responden survei **hanya ditampilkan untuk `SUPER_ADMIN`** (disaring langsung di server `Code.gs`); untuk peran internal lainnya (`RESEPSIONIS`, `SEKRETARIS`, `PIMPINAN`, `PEJABAT`), responden disamarkan menjadi **`Responden Anonim`**.
3. **Anti Formula Injection, Validasi Upload & Rate Limiting:**
   - **Sanitasi Formula Sheets & CSV:** Seluruh input teks yang ditulis ke Google Sheets (`sanitizeSheetCell_`) maupun ekspor CSV (`escapeCsv`) otomatis menetralisir karakter awal `=`, `+`, `-`, `@`, `\t`, dan `\r` dengan prefiks kutip tunggal (`'`).
   - **Validasi Berkas Gambar & URL:** Server membatasi ukuran Base64 (maks. ~520 KB swafoto, ~950 KB potret pejabat), memverifikasi *magic bytes* JPG/PNG asli, dan mewajibkan protokol `https://` untuk URL foto manual.
   - **Proteksi 1 Tiket = 1 Survei & Rate Limit Publik:** `handleSubmitSurvey_` menolak keras pengisian survei ganda untuk `kode_tiket` yang sama; endpoint tulis publik dilindungi rate limit 30 kiriman per 5 menit.
   - **HTTP Security Headers:** `next.config.ts` menerapkan `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy` (`camera=(self)`), `HSTS`, dan `Content-Security-Policy`.
   - **Akses Berbasis Peran & Riwayat Tamu (`guest-history.ts`):** Deteksi riwayat tamu (pencocokan WA 10 digit akhir, NIK, atau nama persis bila tanpa konflik WA) dijalankan di atas dataset `daftar_tamu` dan `daftar_rencana` yang sudah disaring RBAC di server sehingga setiap pejabat hanya melihat riwayat tamu yang pernah ditujukan kepadanya. Status `JADWAL_ULANG` / `DITOLAK_JADWAL_ULANG` memicu banner peringatan prioritas dan pengingat sebelum menjadwalkan ulang kembali.
   - **Notifikasi Bot Telegram 24/7, Menu Interaktif & Asisten AI (Terisolasi RBAC):** Server GAS mengirim notifikasi instan (`sendMessage` HTML ter-escape) saat ada **Rencana Kunjungan (`R-...`)** maupun **Daftar Hadir (`T-...`)** baru **hanya** ke akun aktif yang lolos `canUserAccessTarget_` dan memiliki `telegram_chat_id` (plus grup internal cadangan bila diatur, tanpa tombol aksi di grup agar tidak salah tekan). Di obrolan pribadi akun tertaut, pengguna dapat memakai **menu interaktif `/menu`**, **tombol aksi langsung** (`Setujui`, `Jadwalkan Ulang` dengan input alasan, `Silakan Masuk`, `Selesai`, `Ubah Status`) yang tetap lolos RBAC & *Decision Lock*, serta **Asisten Tanya-Jawab AI baca-saja via Gemini API** (kunci disimpan di `PropertiesService` `GEMINI_API_KEY`, konteks disaring RBAC tanpa NIK/WA mentah/PIN; pengguna belum tertaut hanya menerima info publik).
   - **Privasi Nomor WhatsApp Pejabat (`no_whatsapp_pejabat`):** Nomor WA pimpinan/sekretariat hanya dikembalikan pada endpoint terautentikasi (`getDashboardData`) untuk tombol **Kabari WA Pimpinan / Sekr.** milik Front Office & Super Admin (`RESEPSIONIS` / `SUPER_ADMIN`), dan selalu dihapus dari respons publik `getPublicStatus`.
   - **Penguncian Keputusan Anti Klik-Ganda (*Decision Lock*):** Setelah status **Rencana Kunjungan (`R-...`)** diputuskan dari `TERJADWAL` menjadi `DISETUJUI`, `JADWAL_ULANG`, `HADIR`, atau `DIBATALKAN`, tombol keputusan (`Setujui Jadwal`, `Arahkan Tujuan`, `Jadwalkan Ulang`) otomatis dinonaktifkan/dikunci di UI maupun ditolak di server `Code.gs` (pendaftaran `HADIR` via Daftar Hadir tetap berjalan). Pada **Daftar Hadir (`T-...`)**, keputusan `DITOLAK_JADWAL_ULANG` dan `SELESAI` terkunci penuh, sedangkan `DISETUJUI_MASUK` mengunci seluruh tombol keputusan lain dan hanya menyisakan **Tandai Selesai (Check-Out)**.
4. **Konkurensi & Silent Background Refresh:**
   - GAS menggunakan `LockService.getScriptLock()` saat menerbitkan kode unik dan memperbarui PIN, serta men-cache inisialisasi database (`ensureDatabaseReady_`) agar respons tetap cepat.
   - Pembaruan data otomatis di Dashboard publik berjalan senyap di latar belakang setiap **2 menit** tanpa memicu ulang animasi loading penuh.
