# 04 - DATABASE & STORAGE SPECIFICATION

## 1. Penyimpanan File (Google Drive)
- **Root Folder ID:** `195nt60UsC7fRb-b387Pz3PIIlnkg9OEk`
- **Struktur Sub-Folder Otomatis (dibuat oleh GAS jika belum ada):**
  - `SIGAP_TAMU_FOTO_YYYY-MM` (Folder bulanan agar file terorganisir rapi dan tidak menumpuk dalam satu folder).
- **Format Penamaan File Foto:**
  - `TAMU_[YYYYMMDD]_[HHMMSS]_[KODE_TIKET]_[NAMA_DEPAN].jpg`
- **Permission File:** Set file permission ke `ANYONE_WITH_LINK` (View) atau simpan URL `https://drive.google.com/uc?export=view&id=[FILE_ID]` agar dapat ditampilkan di dashboard admin.

## 2. Database Utama (Google Sheets)
Spreadsheet terhubung otomatis dengan Google Apps Script (`SpreadsheetApp.getActiveSpreadsheet()`). Jika sheet belum tersedia, fungsi `initDatabase()` di GAS wajib membuatnya otomatis dengan struktur berikut:

### Sheet 1: `STATUS_PIMPINAN` (Single Source untuk Status Real-Time)
| Kolom | Nama Field | Tipe Data | Keterangan |
|---|---|---|---|
| A | `id_pejabat` | String | Primary Key (contoh: `PIM-01`) |
| B | `nama_pejabat` | String | Nama lengkap & gelar Pimpinan Instansi |
| C | `jabatan` | String | Contoh: Kepala Kantor / Ketua / Pimpinan Instansi |
| D | `status_kehadiran` | Enum | `ADA_DI_KANTOR`, `SEDANG_RAPAT`, `DINAS_LUAR`, `TIDAK_DI_TEMPAT` |
| E | `keterangan_publik` | String | Pesan singkat yang tampil di halaman depan tamu |
| F | `terakhir_diperbarui` | ISO Timestamp | Waktu terakhir status diubah |
| G | `diperbarui_oleh` | String | Nama/Role pengubah status |

### Sheet 2: `DATA_TAMU` (Log Utama Kunjungan)
| Kolom | Nama Field | Tipe Data | Keterangan |
|---|---|---|---|
| A | `kode_tiket` | String | Unique ID format `T-YYMMDD-XXXX` (contoh: `T-261209-0014`) |
| B | `waktu_masuk` | ISO Timestamp | Waktu check-in tamu |
| C | `waktu_keluar` | ISO Timestamp | Waktu check-out (kosong jika masih bertamu) |
| D | `nama_tamu` | String | Nama lengkap pengunjung |
| E | `nik_atau_identitas` | String | Nomor identitas (opsional / tersamarkan sebagian di publik) |
| F | `asal_instansi` | String | Instansi / Perusahaan / Alamat asal |
| G | `no_whatsapp` | String | Nomor kontak aktif (format `628xxx`) |
| H | `tujuan_pejabat` | String | Target kunjungan (Default utama: `Pimpinan Instansi` atau Bidang terkait) |
| I | `kategori_keperluan` | Enum | `AUDIENSI_PIMPINAN`, `KOORDINASI_DINAS`, `LAYANAN_ADMINISTRASI`, `LAINNYA` |
| J | `maksud_tujuan` | Text | Uraian maksud dan tujuan kedatangan |
| K | `jumlah_rombongan` | Integer | Jumlah orang yang datang (default `1`) |
| L | `url_foto_swafoto` | URL String | Link file foto swafoto di Google Drive |
| M | `drive_file_id` | String | ID file di Google Drive |
| N | `skor_deteksi_wajah` | Float | Skor confidence deteksi wajah (contoh: `0.94`) |
| O | `status_kunjungan` | Enum | `MENUNGGU_KONFIRMASI`, `DISETUJUI_MASUK`, `DIALIHKAN`, `DITOLAK_JADWAL_ULANG`, `SELESAI` |
| P | `catatan_pimpinan` | Text | Disposisi atau pesan balasan dari Pimpinan/Sekretaris |
| Q | `rating_layanan` | Integer | Penilaian kepuasan tamu saat check-out (`1` - `5`) |

### Sheet 3: `USERS_INTERNAL` (Akses Pimpinan, Sekretaris, Resepsionis)
| Kolom | Nama Field | Tipe Data | Keterangan |
|---|---|---|---|
| A | `user_id` | String | `USR-01`, dst |
| B | `nama_petugas` | String | Nama user internal |
| C | `role` | Enum | `PIMPINAN`, `SEKRETARIS`, `RESEPSIONIS`, `SUPER_ADMIN` |
| D | `pin_akses` | String (Hash) | PIN 6 digit atau token login internal |
| E | `status_aktif` | Boolean | `TRUE` / `FALSE` |
