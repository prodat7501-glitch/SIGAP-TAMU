
---

### Dokumen 06: `06-BUSINESS-RULES.md` (Aturan Validasi & Logika Bisnis)
```markdown
# 06 - BUSINESS RULES & VALIDATION LOGIC

## 1. Aturan Deteksi Wajah Swafoto (Anti-Anomali)
Aplikasi wajib menjalankan validasi pada sisi klien sebelum mengizinkan pengiriman data:
1. **Wajib Kamera Live (No File Upload):** Input `<input type="file">` dilarang. Foto hanya boleh berasal dari stream `navigator.mediaDevices.getUserMedia({ video: { facingMode: "user" } })`.
2. **Validasi AI Face Detection (`@mediapipe/tasks-vision` atau `face-api.js`):**
   - **Deteksi Keberadaan Wajah:** Harus terdeteksi minimal **1 wajah manusia** dengan skor keyakinan (*confidence score*) $\ge 0.80$ ($80\%$).
   - **Pencegahan Foto Anomali:** Jika kamera diarahkan ke langit-langit, meja, dinding, lantai, atau layar gelap -> `faceCount === 0` -> Tombol "Ambil Foto" berstatus `disabled`.
   - **Proporsi Wajah:** Luas bounding box wajah minimal mencakup $12\%$ dari area frame kamera (mencegah tamu berdiri terlalu jauh sehingga wajah tidak dapat dikenali).
   - **Kompresi Otomatis:** Sebelum dikirim ke Google Apps Script, gambar di-resize ke lebar maksimal `640px` (format JPEG kualitas `0.78`) agar ukuran Base64 berkisar `60 KB – 120 KB`, menjamin proses upload ke Google Drive selesai dalam waktu $< 2$ detik.

## 2. Logika Status Kehadiran Pimpinan & Pengarahan Tamu
1. Jika status pimpinan adalah **`ADA_DI_KANTOR`**:
   - Opsi tujuan **"Pimpinan Instansi"** tampil di urutan paling atas sebagai pilihan utama.
2. Jika status pimpinan adalah **`SEDANG_RAPAT`**:
   - Opsi **"Pimpinan Instansi"** tetap tersedia, namun muncul kotak informasi natural: *"Pimpinan sedang mengikuti rapat. Permohonan Anda tetap dicatat dan akan diteruskan setelah rapat selesai."*
3. Jika status pimpinan adalah **`DINAS_LUAR`** atau **`TIDAK_DI_TEMPAT`**:
   - Banner utama berubah menjadi warna merah bata lembut dengan keterangan lokasi/jadwal kembali pimpinan.
   - Tamu tetap dapat mengisi buku tamu untuk **Pimpinan Instansi** (bersifat titip pesan/permohonan jadwal ulang) atau diarahkan memilih pejabat/bidang yang mewakili.

## 3. Keamanan & Privasi Data (Standar Perlindungan Data Tamu)
- Nomor WhatsApp dan NIK tamu tidak pernah ditampilkan secara utuh di layar publik lobi (hanya tampil di Dashboard Internal Pimpinan/Resepsionis).
- Google Apps Script menggunakan `LockService.getScriptLock()` saat menulis nomor urut `kode_tiket` agar tidak terjadi tabrakan kode jika dua tamu mendaftar pada detik yang sama.
