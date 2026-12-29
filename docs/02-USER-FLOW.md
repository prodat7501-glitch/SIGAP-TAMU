# 02 - USER FLOW (ALUR PENGGUNAAN APLIKASI)

## 1. Alur Dashboard Publik (`/`)
1. Tamu membuka aplikasi SIGAP TAMU -> Melihat Kop Resmi **KOMISI PEMILIHAN UMUM KABUPATEN GORONTALO** beserta alamat kantor (`Jl. Katili Dulanimo Kel. Kayumerah Kec. Limboto`), jam lokal WITA, status jam layanan, pintasan cek kehadiran pimpinan, dan 3 kartu aksi cepat (**Daftar Hadir Tamu**, **Rencana Kunjungan**, **Survei Kepuasan**). Apabila terdapat permohonan rencana kunjungan baru yang menunggu konfirmasi (`TERJADWAL`), tombol **Panel Internal** pada header otomatis menampilkan efek kilau notifikasi & angka jumlah rencana tertunda; apabila kosong, tombol tampil normal tanpa efek.
2. Tamu langsung diarahkan fokus ke papan berbingkai khusus **Kehadiran Pimpinan & Pejabat Hari Ini** dengan tata letak 2 bagian: **panel kiri** menampilkan foto besar pimpinan secara bergantian otomatis (tiap 5 detik, jeda saat kursor diarahkan, lengkap dengan nama, jabatan, status kehadiran, dan tombol aksi) serta **panel kanan** menampilkan keseluruhan jajaran pimpinan dalam grid 2 kolom (klik salah satu pejabat di kanan langsung menampilkannya pada foto besar di kiri).
3. Dari kartu pejabat, tamu dapat langsung menekan tombol **Bertamu** (membuka `/buku-tamu` dengan tujuan otomatis terisi pejabat tersebut) atau **Jadwalkan** (membuka `/rencana-kunjungan` dengan tujuan otomatis terisi).
4. Di bagian bawah tersedia tab analitik publik (Tren Kunjungan, Maksud & Kategori, serta Jumlah Per Tujuan) dengan pembaruan latar belakang senyap (*silent background refresh*) setiap 2 menit.

## 2. Alur Rencana Kunjungan (`/rencana-kunjungan`)
1. **Langkah 1 (Identitas & Kontak):** Memilih jenis tamu (**Eksternal** / **Internal**), mengisi jumlah rombongan, **Jenis Kelamin**, **Generasi Usia**, Nomor WhatsApp, Email (opsional), Nama Lengkap, NIK/NIP (opsional), Asal Instansi, dan Alamat (opsional).
2. **Langkah 2 (Jadwal & Tujuan):** Memilih Tanggal & Perkiraan Jam Kunjungan, memilih **Tujuan Kunjungan** (default `-- Pilih --`; saat pejabat dipilih muncul kartu pratinjau Foto, Nama & Jabatan; jika memilih `Lainnya` muncul kartu petunjuk dan kolom isian manual; tersedia juga panel bantuan Tupoksi), memilih **Maksud Kunjungan** (11 pilihan + `Lainnya` manual), mengisi Topik Kunjungan, dan mencentang persetujuan Kebijakan Privasi (`/privasi`).
3. **Konfirmasi:** Server menyimpan ke sheet `RENCANA_KUNJUNGAN` dan menampilkan kartu **Terima Kasih** beserta kode rencana (`R-...`), tombol **Pantau Status Rencana** (`/tiket?kode=R-...`), serta tombol **Lanjut Daftar Hadir**.

## 3. Alur Daftar Hadir Tamu / Check-In (`/buku-tamu`)
1. **Opsional Isi Otomatis:** Jika tamu sudah memiliki kode rencana kunjungan (`R-...`), cukup masukkan kode tersebut dan klik **Isi Otomatis** agar seluruh data identitas, demografi, tujuan, dan keperluan terisi otomatis.
2. **Langkah 1 (Identitas & Kontak):** Mengisi/memeriksa Jenis Tamu, Jumlah Rombongan, **Jenis Kelamin**, **Generasi Usia**, Nomor WhatsApp, Nama Lengkap, NIK/NIP (opsional), dan Asal Instansi.
3. **Langkah 2 (Tujuan & Keperluan):** Memilih **Tujuan Kunjungan** (default `-- Pilih --`, muncul pratinjau Foto/Nama/Jabatan pejabat terpilih atau kotak petunjuk jika `Lainnya`), memilih **Maksud Kunjungan** (11 opsi + `Lainnya`), menguraikan Topik/Keperluan, dan menyetujui Kebijakan Privasi.
4. **Langkah 3 (Verifikasi Swafoto Wajib Deteksi Wajah):**
   - Aplikasi meminta izin kamera depan (*live camera*, tanpa tombol unggah berkas).
   - MediaPipe memindai wajah secara real-time (kepercayaan $\ge 80\%$, proporsi wajah $\ge 12\%$, pencahayaan memadai).
   - Jika wajah belum valid, tombol **Ambil Foto** terkunci dengan pesan panduan natural.
   - Jika 1 wajah valid terdeteksi, tombol aktif -> Preview hasil -> Klik **Kirim Daftar Hadir**.
5. **Submit & Kartu Tiket:**
   - GAS menyimpan foto ke Google Drive Folder (`195nt60UsC7fRb-b387Pz3PIIlnkg9OEk` sub-folder bulanan `SIGAP_TAMU_FOTO_YYYY-MM`) dan mencatat baris baru ke `DATA_TAMU`.
   - Layar menampilkan ucapan **Terima Kasih** dan **Kartu Tiket Tamu Digital** (Kode Tiket `T-...`, Nama, Tujuan, Status: *Menunggu Konfirmasi*).

## 4. Alur Pantau Tiket (`/tiket`) & Survei Kepuasan (`/survei`)
1. **Cek Tiket & Status Rencana (`/tiket`):** Tamu dapat memasukkan **Kode Tiket Daftar Hadir (`T-...`)** maupun **Kode Rencana Kunjungan (`R-...`)** di halaman yang sama:
   - Untuk **`R-...`**: Menampilkan status rencana terkini (**Menunggu Konfirmasi**, **Jadwal Disetujui**, **Dijadwalkan Ulang**, **Sudah Hadir**, atau **Dibatalkan**) beserta kotak sorotan **Catatan Pimpinan / Sekretariat** (alasan & usulan jadwal pengganti), kontak WA tersamarkan, serta tombol tindak lanjut (**Ajukan Jadwal Kunjungan Baru** bila dijadwalkan ulang, atau **Isi Daftar Hadir** bila disetujui).
   - Untuk **`T-...`**: Menampilkan kartu tiket digital, status disposisi, dan tombol **Selesai Kunjungan / Check-Out** yang langsung membuka **Formulir Survei 4 Unsur** secara instan tanpa perlu mengetik ulang nomor WhatsApp.
2. **Halaman Survei (`/survei`):**
   - Secara default menampilkan transparansi publik **Hasil Survei Kepuasan Masyarakat (IKM)**: 4 kartu KPI (Total Responden, Nilai IKM, Tingkat Kepuasan, Mutu Pelayanan), grafik donat **Data Responden Berdasarkan Generasi Usia** & proporsi **Jenis Kelamin**, daftar skor 4 **Unsur Pelayanan (SIGAP TAMU)**, serta daftar **Saran & Masukan Pengunjung (Anonim)** tanpa nama, nomor WA, maupun kode tiket.
   - Saat tamu datang dari tombol **Selesai Kunjungan / Check-Out** pada tiketnya sendiri (`/survei?isi=1&kode=T-...`), modal langsung menampilkan **Form Survei 4 Unsur** tanpa meminta nomor WhatsApp; sedangkan jika dibuka mandiri melalui tombol **Selesai Bertamu? Isi Survei**, tamu memasukkan Nomor WhatsApp yang dipakai saat daftar hadir terlebih dahulu:
     - **Tahap 1 (hanya bila dibuka mandiri tanpa kode tiket):** Masukkan Nomor WhatsApp yang dipakai saat daftar hadir, lalu pilih kunjungan yang ingin dinilai.
     - **Tahap 2:** Berikan penilaian bintang 1–5 untuk 4 unsur (**Keramahan Pelayanan**, **Kecepatan Pelayanan**, **Kenyamanan Ruangan**, **Kejelasan Informasi**) dan saran/masukan (opsional).
     - **Tahap 3:** Server menyimpan ke `SURVEI_KEPUASAN` (termasuk data Jenis Kelamin & Generasi Usia tamu), otomatis mencatat `waktu_keluar` & status `SELESAI` (*Check-Out*) di `DATA_TAMU`, lalu menampilkan kartu ucapan **Terima Kasih**.

## 5. Alur Panel Internal (`/panel`)
1. **Login PIN:** Petugas/pejabat masuk menggunakan PIN unik (minimal 6 digit, diverifikasi SHA-256). Server menerbitkan token sesi 12 jam yang memuat `role` dan `id_pejabat`.
2. **Banner Cakupan Akses & Tab Operasional (Urutan Atas -> Bawah):**
   - Bagian atas langsung menampilkan tab operasional (**Antrean & Disposisi**, **Rencana Kunjungan**, **Riwayat Tamu**, **Bantu Input Tamu**, **Laporan & Survei**, serta **Pejabat & Akun** khusus Super Admin), sementara panel **Status Kehadiran Masing-Masing Pejabat** ditempatkan di bagian bawah agar petugas langsung fokus memproses tamu dan rencana kunjungan tanpa harus menggulir jauh.
   - **Deteksi Riwayat Tamu & Pengingat Reschedule Otomatis:** Setiap kartu tamu lobi maupun rencana kunjungan otomatis mencocokkan riwayat kunjungan & rencana sebelumnya milik tamu tersebut (berdasarkan nomor WA, NIK, atau nama lengkap yang sama). Bila tamu pernah diminta menjadwalkan ulang (`JADWAL_ULANG` / `DITOLAK_JADWAL_ULANG`), tampil banner peringatan amber/merah beserta tanggal & catatan sebelumnya, pengingat tambahan di dalam formulir **Jadwalkan Ulang**, serta rincian linimasa yang dapat dibuka. Tab **Riwayat Tamu** juga merangkum seluruh pengunjung unik lengkap filter *Pernah Dijadwalkan Ulang*, *Pernah Diterima*, dan *Tamu Berulang*.
   - Pada tab **Antrean & Disposisi**, tamu yang rencana kunjungannya sudah berstatus **`DISETUJUI`** otomatis tampil pada bagian **Rencana Kunjungan Disetujui (Menunggu Daftar Hadir)** lengkap dengan pintasan **Proses Daftar Hadir** (`/buku-tamu?rencana=...`), berdampingan dengan daftar tamu yang sudah Check-In di lobi.
   - **Auto-Scroll & Sorotan Fokus:** Setiap klik tombol edit (mis. **Ubah Profil & Foto**, **Ubah Akun / PIN**, **Catatan**, **Arahkan Tujuan**) langsung menggulir halaman ke panel isian dan memfokuskan input; setelah disimpan, layar otomatis kembali ke baris/kartu yang baru diperbarui disertai sorotan kilas halus. Perpindahan tab dan klik tombol pintasan **Status Kehadiran** juga langsung menggulir mulus ke bagian tujuan.
   - **Penjadwalan Ulang & Kirim Kabar WA 1-Klik:** Saat tombol **Jadwalkan Ulang** ditekan pada kartu rencana kunjungan, muncul formulir inline untuk mengisi **usulan tanggal & jam pengganti (opsional)** serta **alasan/pesan untuk tamu**. Setelah status **Disetujui** atau **Dijadwalkan Ulang** tersimpan, muncul tombol 1-klik **Kirim Kabar WA** dengan draf pesan resmi otomatis yang sudah menyertakan nama tamu, kode `R-...`, catatan alasan/jadwal, serta tautan cek status `/tiket?kode=R-...`.
   - **Pimpinan / Pejabat Individu (`PIMPINAN` / `PEJABAT`):** Hanya melihat & mengelola status kehadirannya sendiri, serta tamu/rencana kunjungan yang ditujukan kepada dirinya sendiri.
   - **Sekretaris Pimpinan (`SEKRETARIS`):** Hanya melihat seluruh tamu & rencana kunjungan jajaran Pimpinan, mengelola status kehadiran Pimpinan, serta dapat membantu input tamu.
   - **Front Office (`RESEPSIONIS`):** Melihat seluruh tamu & rencana kunjungan (termasuk tujuan `Lainnya`), mengarahkan/mengalihkan tujuan ke pejabat terdaftar maupun opsi **`Lainnya (Sebutkan nama / tujuan secara manual)`** yang otomatis terisi sesuai tujuan yang diketik tamu (`Arahkan / Alihkan Tujuan` & `Arahkan Tujuan`), membantu input tamu, dan mengatur kehadiran semua pejabat. Tombol **Setujui Jadwal** disembunyikan bagi Front Office (hanya dapat disetujui oleh Pejabat Tujuan, Sekretaris Pimpinan, atau Super Admin), dan setiap persetujuan/pengarahan otomatis mencantumkan stempel **nama + peran + waktu WITA**.
   - **Super Admin (`SUPER_ADMIN`):** Semua akses Front Office ditambah tab **Pejabat & Akun** untuk menambah/mengedit/menghapus profil & foto pejabat serta mengelola akun/PIN internal.
3. **Ubah PIN Mandiri (Semua Role):**
   - Setiap user yang sudah login dapat menekan tombol **Ubah PIN** di bilah atas panel.
   - Memasukkan **PIN Lama**, **PIN Baru** (6–24 karakter tanpa spasi), dan **Ulangi PIN Baru**.
   - Server memverifikasi PIN lama dan memastikan PIN baru belum dipakai akun lain, lalu menyimpan hash SHA-256 baru. Jika lupa PIN, Super Admin dapat meresetnya melalui tab **Pejabat & Akun**.
