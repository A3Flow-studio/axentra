# Axentra API Contract

Referensi endpoint backend sesuai [`Axentra_Panduan_Lengkap.md`](./Axentra_Panduan_Lengkap.md) (Bagian 10).

## 1. Health Check
- `GET /health` → `{ "status": "ok" }`

## 2. Forge Remote Endpoints (`/forge/*`)
Semua endpoint `/forge/*` wajib melewati middleware `verifyFit` (validasi Bearer FIT + `appId`).

| Method | Path | Deskripsi |
|---|---|---|
| `POST` | `/forge/sync` | Sinkron artikel Confluence & organisasi JSM (scheduled / webtrigger / manual) |
| `POST` | `/forge/token-refresh` | Menyegarkan token sistem (`x-forge-oauth-system`) |
| `GET` | `/forge/admin/overview` | Ringkasan status untuk wizard & dasbor |
| `GET`, `PUT` | `/forge/admin/settings` | Baca & ubah pengaturan tenant (slug, bahasa, AI toggle, batas harian) |
| `GET`, `PUT` | `/forge/admin/orgs` | Daftar organisasi JSM & ubah kode label (`code`) |
| `GET` | `/forge/admin/articles` | Daftar artikel, audiens, & filter tanpa label |
| `GET` | `/forge/admin/preview/search` | Pratinjau pencarian sebagai klien/organisasi tertentu |
| `GET` | `/forge/admin/questions` | Pertanyaan klien yang tidak terjawab |
| `GET` | `/forge/admin/stats` | Metrik dasbor 7 hari |
| `POST` | `/forge/admin/demo/load` | Muat data demo (`is_demo = true`) |
| `POST` | `/forge/admin/demo/clear` | Hapus data demo tanpa menyentuh data asli |

## 3. Portal Klien Endpoints (`/portal/:slug/*`)
Endpoint selain `/auth/request-link` dan `/auth/verify` wajib melewati middleware `requireSession` (cookie `httpOnly`).

| Method | Path | Deskripsi |
|---|---|---|
| `POST` | `/portal/:slug/auth/request-link` | Kirim magic link (respons selalu netral untuk email dikenal/tidak dikenal) |
| `GET` | `/portal/:slug/auth/verify` | Verifikasi token sekali pakai & set cookie sesi |
| `GET` | `/portal/:slug/auth/demo-personas` | Daftar persona demo (kosong bila bukan tenant `demo_mode`) |
| `POST` | `/portal/:slug/auth/demo-login` | Masuk sebagai persona demo `{email}`; hanya user `is_demo` pada tenant `demo_mode`, selain itu 404 |
| `POST` | `/portal/:slug/auth/logout` | Hapus sesi & cookie |
| `GET` | `/portal/:slug/me` | Data pengguna, daftar organisasi, & bahasa |
| `GET` | `/portal/:slug/home` | Konten beranda (artikel organisasi, umum, permintaan terakhir) |
| `GET` | `/portal/:slug/search?q=` | Pencarian artikel tersaring oleh `audienceFilter` |
| `GET` | `/portal/:slug/articles/:id` | Detail artikel (mengembalikan `404` jika tidak berhak atau tidak ada) |
| `POST` | `/portal/:slug/articles/:id/feedback` | Kirim umpan balik `helpful: boolean` |
| `POST` | `/portal/:slug/chat` | Kirim pertanyaan ke asisten AI (hanya konteks tersaring) |
| `GET` | `/portal/:slug/conversations` | Riwayat percakapan klien |
| `POST` | `/portal/:slug/requests` | Buat permintaan (eskalasi) ke JSM |
| `GET` | `/portal/:slug/requests` | Daftar permintaan & statusnya |
