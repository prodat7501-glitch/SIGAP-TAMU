# 07 - IMPLEMENTATION PLAN & DEPLOYMENT GUIDE

## 1. Tech Stack & Struktur Repository (GitHub -> Vercel)
- **Framework:** Next.js 15 (App Router) + React 19 + TypeScript.
- **Styling:** Tailwind CSS v4 dengan palet Maroon–Warm Charcoal–Brass Gold–Alabaster (`src/app/globals.css`, seluruh class `.sigap-*` terbungkus dalam `@layer components`).
- **Face Detection:** `@mediapipe/tasks-vision@0.10.35` (WASM dimuat dari CDN jsDelivr dengan fallback unpkg agar repository Git tetap ringan tanpa file WASM 33 MB).
- **Icons:** `lucide-react` (`strokeWidth={1.75}`).
- **Aset Resmi:** `public/logo-kpu.png` (digunakan untuk Kop Top-Header dan favicon di `src/app/layout.tsx`).
- **Repository GitHub:** `https://github.com/prodat7501-glitch/SIGAP-TAMU.git` (branch `main`, terhubung auto-deploy ke Vercel).
- **Keamanan HTTP (`next.config.ts`):** Menerapkan header `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy` (`camera=(self)`), `Strict-Transport-Security`, dan `Content-Security-Policy`.
- **Environment Variable (`.env.local` & Vercel Project Settings):**
  - `NEXT_PUBLIC_GAS_API_URL=https://script.google.com/macros/s/AKfycbzdBKLCxgidgRLoKqDMWOv3-PK5SQm6Es8BGIghmfOYCiMjEuvfeKS2extjEebNEVuh6Q/exec`

## 2. Struktur Halaman & Modul Utama
- **Halaman Publik:**
  - `/` (`src/app/page.tsx`) — Executive Bento Dashboard, jam WITA live, 4 KPI, papan kehadiran pimpinan 2 panel (`LeaderPresenceShowcase.tsx`: sorotan foto besar bergantian kiri + daftar keseluruhan pimpinan kanan) dengan tombol `Bertamu` & `Jadwalkan`, *silent refresh* 2 menit, dan grafik analitik publik (`PublicDashboardCharts.tsx`).
  - `/rencana-kunjungan` (`src/app/rencana-kunjungan/page.tsx`) — Wizard 2 langkah pengajuan jadwal + demografi + pratinjau pejabat + kartu Terima Kasih.
  - `/buku-tamu` (`src/app/buku-tamu/page.tsx`) — Wizard 3 langkah Daftar Hadir Tamu + auto-fill kode rencana + swafoto deteksi wajah (`FaceCaptureCamera.tsx`) + Tiket Digital (`DigitalVisitorPass.tsx`).
  - `/tiket` (`src/app/tiket/page.tsx`) — Cek status disposisi tiket & tombol arahkan ke Survei + Check-Out.
  - `/survei` (`src/app/survei/page.tsx`) — Transparansi Hasil IKM publik, grafik donat Generasi Usia & proporsi Jenis Kelamin, 4 Unsur Pelayanan SIGAP TAMU, serta modal pengisian survei berbasis nomor WA / kode tiket.
  - `/privasi` (`src/app/privasi/page.tsx`) — Kebijakan Privasi & perlindungan data pengunjung.
- **Panel Internal (`/panel`):**
  - `src/app/panel/page.tsx` — Login PIN, banner cakupan akses sesuai role, tombol **Ubah PIN** mandiri (`ChangePinModal.tsx`), dan navigasi tab berbasis peran.
  - `src/components/panel/LeaderStatusControl.tsx` — Kontrol kehadiran per pejabat (sesuai cakupan role).
  - `src/components/panel/GuestDispositionList.tsx` — Daftar disposisi & pengarahan tujuan tamu (`Arahkan / Alihkan Tujuan` untuk Front Office & Super Admin) beserta lencana riwayat tamu & peringatan *reschedule*.
  - `src/components/panel/PlannedVisitsList.tsx` — Persetujuan, penjadwalan ulang (dengan pengingat bila tamu pernah di-*reschedule*), dan pengarahan tujuan rencana kunjungan.
  - `src/components/panel/GuestHistoryTab.tsx` & `src/components/panel/GuestHistoryBadge.tsx` + `src/lib/guest-history.ts` — Tab **Riwayat Tamu** (rekap pengunjung unik, filter *Pernah Dijadwalkan Ulang* / *Pernah Diterima* / *Tamu Berulang*) serta komponen peringatan & linimasa riwayat pada kartu antrean/rencana.
  - `src/components/panel/AnalyticsReportTab.tsx` — Rekap analitik internal & ekspor CSV / cetak laporan.
  - `src/components/panel/NotifyLeaderWaButton.tsx` — Tombol **Kabari WA Pimpinan / Sekr.** khusus `RESEPSIONIS` (Front Office) & `SUPER_ADMIN` dengan draf pesan resmi otomatis ke nomor WA pejabat tujuan / Sekretariat (atau pemilih kontak WA bila nomor belum diisi).
  - `src/components/panel/AdminSettingsTab.tsx` — Khusus `SUPER_ADMIN`: CRUD master pejabat (Nama, NIP, Jabatan, Tupoksi, **No. WA Internal**, upload Foto Drive, tampil dashboard), CRUD akun internal tertaut `id_pejabat` & `telegram_chat_id`, serta panel konfigurasi **Notifikasi Bot Telegram 24/7**, aktivasi **Menu Interaktif & Balasan `/start`**, dan **Gemini API Key (Asisten AI opsional)**.

## 3. Panduan Update Backend Google Apps Script (Setiap Perubahan `backend-gas/Code.gs`)
1. Buka editor Google Apps Script yang terikat ke Google Sheets database SIGAP TAMU.
2. Salin-tempel seluruh isi terbaru dari `backend-gas/Code.gs`, lalu tekan **Save** (`Ctrl+S`).
3. Jalankan fungsi **`setupAwal()`** sekali dari editor Apps Script apabila ada penambahan kolom/sheet baru (aman bagi data yang sudah tersimpan; otomatis menyelaraskan header kolom dan menguji izin Google Drive).
4. Klik **Deploy** → **Manage deployments** → klik ikon pensil (**Edit**) → pilih **New version** → klik **Deploy** (pastikan *Execute as: Me* dan *Who has access: Anyone*).

## 4. Checklist Verifikasi Sebelum Push & Deploy
1. **Validasi Sintaks GAS:** `node -e "const fs = require('fs'); const vm = require('vm'); new vm.Script(fs.readFileSync('backend-gas/Code.gs', 'utf8'));"`
2. **Validasi Warna & Kamera:** Pastikan tidak ada class/hex terlarang (`#000080`, `#0F172A`, `#1E3A8A`, `blue-`, `indigo-`, `purple-`, `violet-`) dan tidak ada `<input type="file">` di `FaceCaptureCamera.tsx`.
3. **Typecheck & Production Build:** Jalankan `npx tsc --noEmit` dan `npm run build` hingga selesai dengan exit code `0`.
4. **Sinkronisasi Dokumentasi:** Pastikan setiap perubahan fitur ikut diperbarui pada dokumen terkait di folder `docs/` sebelum commit & push ke GitHub (`main`).
