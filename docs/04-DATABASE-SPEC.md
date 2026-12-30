# 04 - DATABASE & STORAGE SPECIFICATION

## 1. Penyimpanan File (Google Drive)
- **Root Folder ID:** `195nt60UsC7fRb-b387Pz3PIIlnkg9OEk`
- **Struktur Sub-Folder Otomatis (dibuat oleh GAS jika belum ada):**
  1. `SIGAP_TAMU_FOTO_YYYY-MM` — Menyimpan foto swafoto tamu secara bulanan agar terorganisir rapi.
  2. `SIGAP_TAMU_FOTO_PEJABAT` — Menyimpan potret resmi pimpinan dan pejabat tujuan yang diunggah melalui Panel Super Admin.
- **Format Penamaan File:**
  - Swafoto Tamu: `TAMU_[YYYYMMDD]_[HHMMSS]_[KODE_TIKET]_[NAMA_DEPAN].jpg`
  - Foto Pejabat: `PEJABAT_[ID_PEJABAT]_[NAMA_SLUG]_[TIMESTAMP].jpg`
- **Permission & Akses Gambar:**
  - GAS mencoba mengatur `ANYONE_WITH_LINK` (View) dengan fallback aman `DOMAIN_WITH_LINK` / warisan izin folder (dibungkus `try/catch` agar tidak memicu error `Access denied: DriveApp.` pada domain Google Workspace).
  - Frontend merender gambar Drive melalui `https://drive.google.com/thumbnail?id=[FILE_ID]&sz=w640` dengan fallback ke URL tersimpan (`https://drive.google.com/uc?export=view&id=[FILE_ID]`).

## 2. Database Utama (Google Sheets)
Spreadsheet terhubung otomatis dengan Google Apps Script (`SpreadsheetApp.getActiveSpreadsheet()`). Fungsi `setupAwal()` / `initDatabase()` otomatis membuat sheet yang belum ada dan menyelaraskan header kolom baru tanpa menimpa data yang sudah tersimpan.

### Sheet 1: `STATUS_PIMPINAN` (Master Pejabat Tujuan & Status Kehadiran Real-Time)
| Kolom | Nama Field | Tipe Data | Keterangan |
|---|---|---|---|
| A | `id_pejabat` | String | Primary Key (contoh: `PIM-01`, `SEK-01`, `BID-01`, `PEJ-05`) |
| B | `nama_pejabat` | String | Nama lengkap & gelar pejabat |
| C | `jabatan` | String | Jabatan / Divisi / Subbagian |
| D | `status_kehadiran` | Enum | `ADA_DI_KANTOR`, `SEDANG_RAPAT`, `DINAS_LUAR`, `TIDAK_DI_TEMPAT` |
| E | `keterangan_publik` | String | Pesan singkat yang tampil di halaman publik |
| F | `terakhir_diperbarui` | ISO Timestamp | Waktu terakhir status/profil diubah |
| G | `diperbarui_oleh` | String | Nama/peran petugas pengubah |
| H | `nip_pejabat` | String | NIP pejabat (opsional) |
| I | `fungsi_tupoksi` | Text | Ringkasan tugas & fungsi pejabat/bidang untuk panduan tamu |
| J | `url_foto_pejabat` | URL String | URL foto pejabat di Google Drive / eksternal |
| K | `drive_foto_pejabat_id` | String | ID file foto pejabat di Google Drive (dipertahankan saat edit profil tanpa ganti foto) |
| L | `tampil_dashboard` | Boolean | `TRUE` = tampil pada papan Kehadiran Pimpinan di Dashboard publik (sekaligus cakupan akses `SEKRETARIS`) |
| M | `no_whatsapp_pejabat` | String | Opsional, **khusus internal** (dihapus otomatis di `getPublicStatus` agar tidak bocor ke publik) — nomor WA pejabat/sekretariat untuk tombol **Kabari WA Pimpinan / Sekr.** Front Office |

### Sheet 2: `DATA_TAMU` (Log Utama Daftar Hadir Kunjungan)
| Kolom | Nama Field | Tipe Data | Keterangan |
|---|---|---|---|
| A | `kode_tiket` | String | Unique ID berformat `T-YYMMDD-XXXX-RRRR` dengan sufiks acak 4 karakter non-sekuensial (contoh: `T-261211-0001-K7P4`) |
| B | `waktu_masuk` | ISO Timestamp | Waktu check-in tamu |
| C | `waktu_keluar` | ISO Timestamp | Waktu check-out (terisi saat Check-Out manual atau submit Survei) |
| D | `nama_tamu` | String | Nama lengkap pengunjung |
| E | `nik_atau_identitas` | String | Nomor identitas (opsional; tidak pernah dibuka utuh di layar publik) |
| F | `asal_instansi` | String | Instansi / Lembaga / Masyarakat Umum |
| G | `no_whatsapp` | String | Nomor kontak aktif (format `628xxx`, selalu dikonversi ke String) |
| H | `tujuan_pejabat` | String | Target kunjungan (Nama Pejabat, `Pimpinan Instansi`, atau `Lainnya: ...`) |
| I | `kategori_keperluan` | Enum | `AUDIENSI_PIMPINAN`, `KOORDINASI_DINAS`, `LAYANAN_ADMINISTRASI`, `LAINNYA` |
| J | `maksud_tujuan` | Text | Uraian maksud kunjungan (termasuk label 11 opsi maksud + topik) |
| K | `jumlah_rombongan` | Integer | Jumlah orang yang hadir (default `1`) |
| L | `url_foto_swafoto` | URL String | Link file foto swafoto tamu di Google Drive |
| M | `drive_file_id` | String | ID file swafoto di Google Drive |
| N | `skor_deteksi_wajah` | Float | Skor confidence deteksi wajah MediaPipe ($\ge 0.80$) |
| O | `status_kunjungan` | Enum | `MENUNGGU_KONFIRMASI`, `DISETUJUI_MASUK`, `DIALIHKAN`, `DITOLAK_JADWAL_ULANG`, `SELESAI` |
| P | `catatan_pimpinan` | Text | Disposisi atau catatan dari Pimpinan / Pejabat / Front Office |
| Q | `rating_layanan` | Float/Integer | Nilai rata-rata kepuasan tamu (`1` – `5`) |
| R | `jenis_kelamin` | String | `Laki-laki` atau `Perempuan` |
| S | `generasi_usia` | String | `Gen Z`, `Milenial`, `Gen X`, atau `Baby Boomer / Lansia` |

### Sheet 3: `USERS_INTERNAL` (Akun & Hak Akses Panel Internal)
| Kolom | Nama Field | Tipe Data | Keterangan |
|---|---|---|---|
| A | `user_id` | String | Unique ID (`USR-01`, `USR-02`, dst.) |
| B | `nama_petugas` | String | Nama pengguna / pejabat |
| C | `role` | Enum | `PIMPINAN`, `PEJABAT`, `SEKRETARIS`, `RESEPSIONIS`, `SUPER_ADMIN` |
| D | `pin_akses` | String (SHA-256) | Hash SHA-256 PIN unik (minimal 6 karakter, tidak boleh duplikat antar-akun) |
| E | `status_aktif` | Boolean | `TRUE` / `FALSE` |
| F | `id_pejabat` | String | Tautan ke `STATUS_PIMPINAN.id_pejabat` (wajib untuk `PIMPINAN` & `PEJABAT`; kosong untuk `SEKRETARIS`, `RESEPSIONIS`, `SUPER_ADMIN`) |
| G | `telegram_chat_id` | String | Opsional — ID Telegram akun untuk menerima notifikasi instan 24/7 sesuai cakupan RBAC (Token Bot, `TELEGRAM_WEBHOOK_URL`, & `TELEGRAM_WEBHOOK_SECRET` disimpan di `PropertiesService`, bukan di sheet) |

### Sheet 4: `RENCANA_KUNJUNGAN` (Jadwal Kunjungan Pra-Kedatangan)
| Kolom | Nama Field | Tipe Data | Keterangan |
|---|---|---|---|
| A | `kode_rencana` | String | Unique ID berformat `R-YYMMDD-XXXX-RRRR` dengan sufiks acak 4 karakter non-sekuensial (contoh: `R-261211-0001-M9X2`) |
| B | `waktu_dibuat` | ISO Timestamp | Waktu pengajuan jadwal |
| C | `tanggal_rencana` | String (`YYYY-MM-DD`) | Tanggal rencana kedatangan |
| D | `jam_rencana` | String (`HH:mm`) | Perkiraan jam kedatangan |
| E | `jenis_tamu` | Enum | `EKSTERNAL` atau `INTERNAL` |
| F | `nama_tamu` | String | Nama lengkap tamu |
| G | `nik_atau_identitas` | String | NIK/NIP (opsional) |
| H | `asal_instansi` | String | Asal instansi / masyarakat |
| I | `alamat` | String | Alamat domisili/kantor (opsional) |
| J | `no_whatsapp` | String | Nomor WhatsApp aktif (disimpan & dibaca sebagai String) |
| K | `email` | String | Alamat email (opsional) |
| L | `tujuan_pejabat` | String | Pejabat/bidang yang dituju (dapat diarahkan ulang oleh Front Office/Super Admin) |
| M | `kategori_keperluan` | Enum | Kategori keperluan |
| N | `maksud_tujuan` | Text | Uraian maksud & topik kunjungan |
| O | `jumlah_rombongan` | Integer | Jumlah orang |
| P | `status_rencana` | Enum | `TERJADWAL`, `DISETUJUI`, `JADWAL_ULANG`, `HADIR`, `DIBATALKAN` |
| Q | `catatan_petugas` | Text | Catatan persetujuan / pengarahan petugas |
| R | `jenis_kelamin` | String | `Laki-laki` atau `Perempuan` |
| S | `generasi_usia` | String | Kategori generasi usia |

### Sheet 5: `SURVEI_KEPUASAN` (Data Responden & Unsur IKM)
| Kolom | Nama Field | Tipe Data | Keterangan |
|---|---|---|---|
| A | `id_survei` | String | Unique ID berformat `S-YYMMDD-XXXX-RRRR` dengan sufiks acak 4 karakter non-sekuensial |
| B | `waktu_survei` | ISO Timestamp | Waktu pengisian survei |
| C | `kode_tiket` | String | Referensi ke `DATA_TAMU.kode_tiket` (1 tiket hanya dapat mengisi survei 1 kali) |
| D | `nama_tamu` | String | Nama pengunjung |
| E | `tujuan_pejabat` | String | Pejabat tujuan kunjungan |
| F | `rating_utama` | Float | Rata-rata 4 unsur pelayanan (skala `1.00` – `5.00`) |
| G | `skor_keramahan` | Integer | Skor 1–5 Unsur Keramahan Pelayanan |
| H | `skor_kecepatan` | Integer | Skor 1–5 Unsur Kecepatan Pelayanan |
| I | `skor_kenyamanan` | Integer | Skor 1–5 Unsur Kenyamanan Ruangan |
| J | `skor_informasi` | Integer | Skor 1–5 Unsur Kejelasan Informasi |
| K | `saran_masukan` | Text | Masukan atau saran perbaikan (opsional) |
| L | `jenis_kelamin` | String | Otomatis diambil dari data kunjungan (`Laki-laki` / `Perempuan`) |
| M | `generasi_usia` | String | Otomatis diambil dari data kunjungan (`Gen Z`, `Milenial`, `Gen X`, `Baby Boomer / Lansia`) |
