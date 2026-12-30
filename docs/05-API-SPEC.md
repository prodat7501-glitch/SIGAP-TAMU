# 05 - API SPECIFICATION (GOOGLE APPS SCRIPT CONTRACT)

**Base URL:** `https://script.google.com/macros/s/AKfycbzdBKLCxgidgRLoKqDMWOv3-PK5SQm6Es8BGIghmfOYCiMjEuvfeKS2extjEebNEVuh6Q/exec`

## 1. Aturan Teknis CORS & Request Google Apps Script
- Karena Google Apps Script melakukan HTTP `302 Redirect` pada request `POST` dan sering memblokir preflight `OPTIONS` jika menggunakan `application/json`, Frontend **WAJIB** mengirimkan `POST` menggunakan `Content-Type: text/plain;charset=utf-8` dengan body berupa `JSON.stringify({ action: "...", payload: {...} })`.
- Backend GAS membaca body melalui `JSON.parse(e.postData.contents)`.
- Semua response mengembalikan format JSON standar:
```json
{
  "status": "success" | "error",
  "message": "Pesan natural dalam Bahasa Indonesia",
  "data": { ... }
}
```
- Autentikasi panel internal menggunakan token bertanda tangan **HMAC-SHA256** (`Utilities.computeHmacSha256Signature`) dengan perbandingan *constant-time* yang berlaku 12 jam, memuat `user_id`, `nama_petugas`, `role`, `id_pejabat`, serta `pv` (*PIN version*) yang diverifikasi ulang secara langsung terhadap `USERS_INTERNAL` (revokasi instan saat akun dinonaktifkan atau PIN diganti).

## 2. Daftar Endpoint Publik (Tanpa Token)
| Action (`POST` / `GET`) | Payload Utama | Fungsi & Output |
|---|---|---|
| `ping` (`GET`) | — | Health check layanan GAS & timestamp server. |
| `getPublicStatus` / `getPublicDashboard` (`GET`/`POST`) | `start_date?`, `end_date?` | Memuat status kehadiran pimpinan & daftar pejabat lengkap (`daftar_pejabat`), `ringkasan_hari_ini` (termasuk `rencana_menunggu` untuk indikator notifikasi `Panel Internal`), metrik KPI publik, tren kunjungan mingguan, distribusi maksud & tujuan kunjungan, dan ringkasan kepuasan (tanpa membocorkan WA/NIK tamu). |
| `submitGuestCheckIn` (`POST`) | `nama_tamu`, `asal_instansi`, `no_whatsapp`, `tujuan_pejabat`, `kategori_keperluan`, `maksud_tujuan`, `jumlah_rombongan`, `jenis_kelamin`, `generasi_usia`, `foto_base64`, `skor_deteksi_wajah`, `kode_rencana?`, `nik_atau_identitas?` | Validasi data & skor wajah ($\ge 0.80$), simpan swafoto ke Drive (`SIGAP_TAMU_FOTO_YYYY-MM`), tulis baris ke `DATA_TAMU` dengan `LockService`, tandai `RENCANA_KUNJUNGAN` menjadi `HADIR` bila ada `kode_rencana`, dan kembalikan data tiket publik (`T-...`). |
| `submitPlannedVisit` (`POST`) | `tanggal_rencana`, `jam_rencana`, `jenis_tamu`, `nama_tamu`, `asal_instansi`, `no_whatsapp`, `tujuan_pejabat`, `kategori_keperluan`, `maksud_tujuan`, `jumlah_rombongan`, `jenis_kelamin`, `generasi_usia`, `alamat?`, `email?`, `nik_atau_identitas?` | Menyimpan rencana kunjungan baru ke `RENCANA_KUNJUNGAN` dan mengembalikan kode rencana (`R-...`). |
| `lookupPlannedVisit` (`POST`) | `kode_rencana`, `verifikasi_wa?` | Mencari data rencana kunjungan (`R-...`) untuk pemantauan status di `/tiket` (mengembalikan `whatsapp_tersamarkan` & `nik_tersamarkan` tanpa WA/NIK mentah) atau mode **Isi Otomatis** di `/buku-tamu` (mengembalikan WA & NIK penuh hanya apabila `verifikasi_wa` cocok dengan 4 digit akhir WA tamu). |
| `getTicketStatus` (`GET`/`POST`) | `kode_tiket` | Mengembalikan status tiket tersanitasi (WA & NIK tersamarkan, **tanpa mengekspos URL foto swafoto Drive**, status disposisi, catatan pimpinan, waktu masuk/keluar). |
| `checkoutGuest` (`POST`) | `kode_tiket`, `rating_layanan?` | Mencatat `waktu_keluar` dan mengubah `status_kunjungan` menjadi `SELESAI` (idempoten; tidak menimpa data tiket yang sudah selesai). |
| `findVisitsForSurvey` (`POST`) | `no_whatsapp` atau `kode_tiket` | Menemukan daftar kunjungan milik tamu berdasarkan nomor WA / kode tiket (tanpa URL swafoto publik) beserta status apakah survei sudah diisi. |
| `submitSurvey` (`POST`) | `kode_tiket`, `skor_keramahan`, `skor_kecepatan`, `skor_kenyamanan`, `skor_informasi`, `saran_masukan?` | Menyimpan penilaian 4 unsur + demografi (`jenis_kelamin`, `generasi_usia`) ke `SURVEI_KEPUASAN` (menolak keras duplikasi: **1 tiket = 1 survei**), memperbarui `rating_layanan` & otomatis melakukan *Check-Out* (`SELESAI`) di `DATA_TAMU`. |
| `getPublicSurveySummary` (`GET`/`POST`) | — | Mengembalikan ringkasan publik IKM: total responden, nilai rata-rata, tingkat kepuasan (%), kode & label mutu (A/B/C/D), demografi `per_jenis_kelamin`, `per_generasi`, 4 `unsur_pelayanan`, serta `saran_publik` (daftar masukan tertulis 100% anonim tanpa nama/WA/tiket). |

## 3. Daftar Endpoint Panel Internal (Wajib Autentikasi)
| Action (`POST`) | Role Diizinkan | Payload Utama | Fungsi & Otorisasi |
|---|---|---|---|
| `loginInternal` | Publik (verifikasi PIN) | `pin` | Memverifikasi PIN (SHA-256) pada `USERS_INTERNAL` aktif, mengembalikan `{ user, token, expires_in_hours }`. |
| `getDashboardData` | Semua Role Aktif | `token` | Mengembalikan `daftar_tamu`, `daftar_rencana`, `daftar_survei`, `statistik` yang **sudah disaring di server sesuai hak akses role**, `daftar_pejabat` (penuh untuk opsi pengalihan), serta `daftar_pejabat_kelola` (hanya pejabat yang boleh diubah status kehadirannya oleh user). |
| `updateLeaderStatus` | Semua Role Aktif (cek target) | `token`, `id_pejabat`, `status_kehadiran`, `keterangan_publik`, `tampil_dashboard?` | Memperbarui kehadiran pejabat jika diizinkan (`PIMPINAN`/`PEJABAT` hanya diri sendiri; `SEKRETARIS` hanya pejabat Pimpinan; `RESEPSIONIS`/`SUPER_ADMIN` semua pejabat + hak ubah `tampil_dashboard`). |
| `updateGuestDisposition` | Semua Role Aktif (cek target) | `token`, `kode_tiket`, `status_kunjungan`, `catatan_pimpinan?`, `tujuan_pejabat?` | Memperbarui disposisi tamu jika tamu berada dalam cakupan akses user dan otomatis menyematkan stempel jejak audit (nama, peran, waktu WITA). Bila `tujuan_pejabat` diubah, tamu langsung berpindah ke inbox pejabat tujuan baru. |
| `updatePlannedVisitStatus` | Semua Role Aktif (cek target; `DISETUJUI` dilarang untuk `RESEPSIONIS`) | `token`, `kode_rencana`, `status_rencana`, `catatan_petugas?`, `tujuan_pejabat?` | Menyetujui / menjadwalkan ulang / mengarahkan ulang tujuan rencana kunjungan sesuai cakupan akses user dengan stempel audit otomatis (`Disetujui/Diarahkan oleh Nama (Peran) • dd/MM/yyyy HH:mm WITA`). |
| `changeOwnPin` | Semua Role Aktif | `token`, `pin_lama`, `pin_baru`, `konfirmasi_pin?` | Memungkinkan setiap user mengganti PIN pribadinya sendiri setelah verifikasi `pin_lama` dan pengecekan agar `pin_baru` unik, sekaligus menerbitkan `token` baru dan mencabut sesi di perangkat lain secara instan. |
| `manageOfficial` | `SUPER_ADMIN` | `token`, `mode` (`upsert`/`delete`), `id_pejabat?`, `nama_pejabat`, `jabatan`, `nip_pejabat?`, `fungsi_tupoksi?`, `foto_base64?`, `url_foto_pejabat?`, `hapus_foto?`, `tampil_dashboard?`, `no_whatsapp_pejabat?` | Mengelola master pejabat di `STATUS_PIMPINAN`, menyimpan potret ke folder Drive `SIGAP_TAMU_FOTO_PEJABAT`, mempertahankan foto lama saat edit profil, dan menyimpan nomor WA internal pejabat (disembunyikan dari `getPublicStatus`). |
| `getUsersInternal` | `SUPER_ADMIN` | `token` | Mengembalikan seluruh akun di `USERS_INTERNAL` (termasuk `telegram_chat_id`, tanpa mengekspos hash PIN). |
| `manageInternalUser` | `SUPER_ADMIN` | `token`, `user_id?`, `nama_petugas`, `role`, `pin_akses?`, `status_aktif?`, `id_pejabat?`, `telegram_chat_id?` | Membuat/mengubah akun internal, menautkan `id_pejabat` & `telegram_chat_id`, mengecek keunikan PIN, dan mereset PIN user. |
| `getTelegramConfig` | `SUPER_ADMIN` | `token` | Mengembalikan status konfigurasi Bot Telegram (`configured`, `bot_username`, `default_chat_id`, `app_url`, `linked_users_count`, `webhook_active`, `webhook_url`, `ai_configured`, `ai_model`) tanpa pernah mengekspos Token Bot, secret webhook, atau Gemini API Key. |
| `saveTelegramConfig` | `SUPER_ADMIN` | `token`, `bot_token?`, `clear_token?`, `default_chat_id?`, `app_url?`, `gemini_api_key?`, `clear_ai_key?` | Memvalidasi & menyimpan Token Bot Telegram, Chat ID grup cadangan, URL aplikasi publik, dan **Gemini API Key** opsional secara aman di `PropertiesService` GAS (`TELEGRAM_BOT_TOKEN`, `GEMINI_API_KEY`). |
| `setupTelegramWebhook` | `SUPER_ADMIN` | `token`, `app_url?` | Mendaftarkan webhook Telegram ke relay Vercel (`<app_url>/api/telegram-webhook`) dengan `allowed_updates: ['message', 'callback_query', 'my_chat_member']`, `secret_token` acak, serta daftar perintah `setMyCommands`. |
| `removeTelegramWebhook` | `SUPER_ADMIN` | `token` | Memanggil `deleteWebhook` pada Telegram Bot API dan menghapus `TELEGRAM_WEBHOOK_URL` / `TELEGRAM_WEBHOOK_SECRET` dari `PropertiesService`. |
| `telegramWebhook` | Relay Vercel (verifikasi `webhook_secret`) | `webhook_secret`, `update` | Endpoint internal yang diteruskan oleh `src/app/api/telegram-webhook/route.ts`; memverifikasi `TELEGRAM_WEBHOOK_SECRET` secara constant-time, menangani perintah interaktif (`/menu`, `/antrean`, `/status`, `/ringkasan`, `/start`, `/id`, `/batal`), `callback_query` tombol aksi ber-RBAC & terkunci, serta tanya-jawab baca-saja via Gemini AI. |
| `testTelegramNotification` | `SUPER_ADMIN` | `token`, `chat_id?` | Mengirim pesan uji coba Bot Telegram ke `chat_id` tujuan (atau default/akun admin) untuk memastikan koneksi aktif. |
| `deleteGuestVisit` | `SUPER_ADMIN` | `token`, `kode_tiket`, `hapus_survei?` | Menghapus baris kunjungan di `DATA_TAMU`, memindahkan foto swafoto (`drive_file_id`) ke Sampah Google Drive, serta menghapus survei kepuasan terkait di `SURVEI_KEPUASAN` (bila `hapus_survei` bukan `false`). |
| `deletePlannedVisit` | `SUPER_ADMIN` | `token`, `kode_rencana` | Menghapus baris rencana kunjungan di `RENCANA_KUNJUNGAN`. |
