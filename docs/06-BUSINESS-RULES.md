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
1. **Default Dropdown `-- Pilih --`:** Baik pada `/rencana-kunjungan` maupun `/buku-tamu`, pilihan default **Tujuan Kunjungan** dan **Maksud Kunjungan** wajib `-- Pilih --` (kecuali bila dipra-isi langsung dari tombol **Bertamu** / **Jadwalkan** pada kartu pejabat di Dashboard atau **Isi Otomatis** kode rencana).
2. **Pratinjau Pejabat & Opsi `Lainnya`:**
   - Saat tamu memilih pejabat dari daftar, aplikasi menampilkan kartu pratinjau berisi **Foto (atau avatar inisial default), Nama Lengkap, dan Jabatan** (`SelectedOfficialCard.tsx`).
   - Jika tamu memilih **`Lainnya (Sebutkan secara manual)`**, tampil kartu petunjuk merah lembut (*"Tuliskan bagian atau pejabat yang ingin Anda temui..."*) dan kolom isian manual wajib diisi.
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
   - Memiliki seluruh wewenang Front Office ditambah otoritas tunggal untuk mengelola master pejabat (`manageOfficial`) dan master akun internal (`getUsersInternal`, `manageInternalUser`).

## 4. Keamanan PIN, Privasi Data & Stabilitas Transaksi
1. **Manajemen PIN & Perlindungan Akun Super Admin:**
   - PIN minimal 6 karakter (maksimal 24 karakter, tanpa spasi) dan disimpan sebagai hash **SHA-256**.
   - **Keunikan PIN:** Satu PIN tidak boleh digunakan oleh lebih dari satu akun (dicek baik saat `manageInternalUser` oleh Super Admin maupun `changeOwnPin` oleh user).
   - **Ubah PIN Mandiri (`changeOwnPin`):** Setiap user yang login dapat mengubah PIN-nya sendiri dengan memverifikasi **PIN Lama** terlebih dahulu. Super Admin tetap dapat melakukan reset PIN jika user lupa.
   - **Normalisasi Role & Proteksi Lockout Super Admin:** Server otomatis menormalisasi penulisan role (spasi/tanda hubung menjadi underscore, misalnya `SUPER ADMIN` -> `SUPER_ADMIN`) dan mencegah pengubahan/penonaktifan akun `SUPER_ADMIN` aktif terakhir agar sistem tidak pernah terkunci.
2. **Privasi Publik & Anonimitas Survei (UU PDP):**
   - Nomor WhatsApp dan NIK/Identitas tamu tidak pernah ditampilkan utuh di halaman publik (`/`, `/tiket`, `/survei`); hanya tampil di Panel Internal sesuai cakupan akses akun.
   - **Privasi Saran & Masukan Survei:** Di halaman publik (`/survei`), saran & masukan pengunjung selalu ditampilkan **100% anonim** tanpa nama, nomor WA, maupun kode tiket. Di Panel Internal (`/panel` → Tab **Analitik & Laporan**), nama tamu & kode tiket responden survei **hanya ditampilkan untuk `SUPER_ADMIN`** (disaring langsung di server `Code.gs`); untuk peran internal lainnya (`RESEPSIONIS`, `SEKRETARIS`, `PIMPINAN`, `PEJABAT`), responden disamarkan menjadi **`Responden Anonim`**.
3. **Konkurensi & Konsistensi Tipe Data:**
   - GAS menggunakan `LockService.getScriptLock()` saat menerbitkan `kode_tiket`, `kode_rencana`, `id_survei`, dan saat memperbarui PIN agar bebas bentrok data.
   - Nomor WhatsApp dan NIK selalu dikonversi ke `String(...)` di backend maupun frontend agar tidak bermasalah oleh konversi tipe angka otomatis Google Sheets.
4. **Silent Background Refresh:**
   - Pembaruan data otomatis di Dashboard publik berjalan senyap di latar belakang setiap **2 menit** tanpa memicu ulang animasi loading penuh yang mengganggu pandangan pengguna.
