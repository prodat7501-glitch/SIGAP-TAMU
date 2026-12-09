# SIGAP TAMU — Sistem Informasi Gerbang Administrasi Pelayanan Tamu

Aplikasi buku tamu digital dan manajemen kunjungan pimpinan instansi berbasis **Next.js (App Router + TypeScript + Tailwind CSS)** untuk antarmuka web (deploy via GitHub & Vercel) serta **Google Apps Script + Google Sheets + Google Drive** sebagai backend dan penyimpanan data.

## Fitur Utama
1. **Papan Status Kehadiran Pimpinan Real-Time (`/`)** — Menampilkan ketersediaan pimpinan (`Ada di Kantor`, `Sedang Rapat`, `Dinas Luar`, `Tidak di Tempat`) beserta keterangan publik tanpa membuka agenda internal.
2. **Buku Tamu Digital & Verifikasi Swafoto Kamera Langsung** — Validasi deteksi wajah menggunakan `@mediapipe/tasks-vision` (wajib 1 wajah terdeteksi dengan skor keyakinan ≥ 80%, luas wajah ≥ 12% dari bingkai, pencahayaan memadai, tanpa unggah berkas manual) serta kompresi otomatis JPEG maksimal lebar `640px`.
3. **Kartu Tiket Tamu Digital & Check-Out (`/tiket`)** — Kode tiket unik `T-YYMMDD-XXXX` dengan kode QR, penyamaran otomatis NIK & nomor WhatsApp pada layar publik, pemantauan disposisi pimpinan, serta Check-Out disertai survei kepuasan 1–5 bintang.
4. **Panel Internal Pimpinan, Sekretaris, Resepsionis & Super Admin (`/panel`)** — Login PIN 6 digit, kontrol status kehadiran pimpinan 1-klik, disposisi cepat tamu (Silakan Masuk, Mohon Menunggu, Alihkan Pejabat, Jadwalkan Ulang, Check-Out), bantuan input tamu oleh resepsionis, analitik kunjungan, ekspor CSV, dan pengelolaan daftar pejabat/akun.

---

## 1. Setup Backend Google Apps Script (`backend-gas/Code.gs`)

1. Buka Google Spreadsheet yang akan digunakan sebagai database SIGAP TAMU.
2. Pilih menu **Extensions → Apps Script**.
3. Salin seluruh isi file `backend-gas/Code.gs` ke dalam editor `Code.gs`.
4. Pastikan Folder ID Google Drive sudah sesuai (`195nt60UsC7fRb-b387Pz3PIIlnkg9OEk`).
5. Jalankan fungsi **`setupAwal()`** sekali dari editor Apps Script untuk:
   - Membuat otomatis sheet `STATUS_PIMPINAN`, `DATA_TAMU`, dan `USERS_INTERNAL` beserta header dan data awal.
   - Menguji akses tulis ke folder Google Drive penyimpanan foto (`SIGAP_TAMU_FOTO_YYYY-MM`).
6. Klik **Deploy → Manage Deployments** (atau **New Deployment**):
   - Type: **Web App**
   - Execute as: **Me**
   - Who has access: **Anyone**

### PIN Akses Awal (Dibuat oleh `setupAwal()`)
PIN disimpan dalam bentuk hash SHA-256 pada sheet `USERS_INTERNAL`. Segera ganti setelah pengujian awal melalui tab **Pejabat & Akun** (Super Admin) atau langsung di Google Sheets:

| User ID | Role | PIN Bawaan |
|---|---|---|
| `USR-01` | `PIMPINAN` | `112233` |
| `USR-02` | `SEKRETARIS` | `223344` |
| `USR-03` | `RESEPSIONIS` | `334455` |
| `USR-04` | `SUPER_ADMIN` | `998877` |

---

## 2. Menjalankan Frontend Secara Lokal

```bash
npm install
npm run dev
```

Buka `http://localhost:3000`. Variabel lingkungan sudah disiapkan di `.env.local`:

```env
NEXT_PUBLIC_GAS_API_URL=https://script.google.com/macros/s/AKfycbzdBKLCxgidgRLoKqDMWOv3-PK5SQm6Es8BGIghmfOYCiMjEuvfeKS2extjEebNEVuh6Q/exec
```

---

## 3. Push ke GitHub & Deploy ke Vercel

1. Inisialisasi dan push repository ini ke GitHub:
   ```bash
   git init
   git add .
   git commit -m "Initial release SIGAP TAMU"
   git branch -M main
   git remote add origin <URL_REPO_GITHUB_ANDA>
   git push -u origin main
   ```
2. Masuk ke [Vercel](https://vercel.com), pilih **Add New → Project**, lalu impor repository GitHub Anda.
3. Pada **Environment Variables**, tambahkan:
   - Key: `NEXT_PUBLIC_GAS_API_URL`
   - Value: `https://script.google.com/macros/s/AKfycbzdBKLCxgidgRLoKqDMWOv3-PK5SQm6Es8BGIghmfOYCiMjEuvfeKS2extjEebNEVuh6Q/exec`
4. Klik **Deploy**.
