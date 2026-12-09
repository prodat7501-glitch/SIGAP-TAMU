# 07 - IMPLEMENTATION PLAN & DEPLOYMENT GUIDE

## 1. Tech Stack & Struktur Repository (GitHub -> Vercel)
- **Framework:** Next.js (App Router) atau React + Vite + TypeScript.
- **Styling:** Tailwind CSS (dengan palet warna khusus di `03-UI-GUIDELINE.md`).
- **Face Detection:** `@mediapipe/tasks-vision` (FaceDetector ringan berjalan lokal di browser tanpa API berbayar).
- **Icons:** `lucide-react`.
- **Environment Variable (`.env.local` & Vercel Project Settings):**
  - `NEXT_PUBLIC_GAS_API_URL=https://script.google.com/macros/s/AKfycbzdBKLCxgidgRLoKqDMWOv3-PK5SQm6Es8BGIghmfOYCiMjEuvfeKS2extjEebNEVuh6Q/exec`

## 2. Tahapan Pengerjaan oleh Antigravity
- **Fase 1 (Backend Google Apps Script):**
  - Menyusun kode `Code.gs` lengkap sesuai `04-DATABASE-SPEC.md` dan `05-API-SPEC.md`.
  - Menyertakan fungsi `setupAwal()` untuk otomatis membuat sheet `STATUS_PIMPINAN`, `DATA_TAMU`, `USERS_INTERNAL`, dan menguji akses tulis ke folder Drive `195nt60UsC7fRb-b387Pz3PIIlnkg9OEk`.
- **Fase 2 (Core Frontend & Design System):**
  - Menginisialisasi proyek frontend dengan konfigurasi warna Maroon-Charcoal-Alabaster (`03-UI-GUIDELINE.md`).
  - Membangun halaman utama (Status Kehadiran Pimpinan + Form Buku Tamu).
- **Fase 3 (Modul Kamera & Deteksi Wajah):**
  - Mengintegrasikan komponen `FaceCaptureCamera.tsx` dengan aturan validasi pada `06-BUSINESS-RULES.md`.
  - Menguji skenario negatif (menutup kamera, mengarahkan ke benda mati) untuk memastikan tombol submit tetap terkunci.
- **Fase 4 (Tiket Tamu, Check-Out & Dashboard Pimpinan/Resepsionis):**
  - Halaman cek status tiket & tombol Check-Out.
  - Panel internal `/panel` untuk mengubah status kehadiran pimpinan dan melakukan disposisi tamu.
- **Fase 5 (GitHub Push & Vercel Deployment):**
  - Pastikan `npm run build` bebas error TypeScript/ESLint.
  - Siapkan file `vercel.json` (jika memakai Vite SPA routing) agar refresh halaman tidak menghasilkan `404 Not Found`.
