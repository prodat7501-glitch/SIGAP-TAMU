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
