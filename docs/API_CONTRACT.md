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
| `GET`, `POST` | `/forge/admin/orgs/:orgId/members` | Daftar anggota organisasi & tambah anggota manual `{email, name?}` |
| `DELETE` | `/forge/admin/orgs/:orgId/members/:userId` | Hapus anggota manual (anggota hasil sinkron JSM ditolak `409 MEMBER_FROM_JSM`) |
| `GET` | `/forge/admin/articles` | Daftar artikel, audiens, & filter tanpa label |
| `GET` | `/forge/admin/preview/search` | Pratinjau pencarian sebagai klien/organisasi tertentu |
| `GET` | `/forge/admin/questions` | Pertanyaan klien yang tidak terjawab |
| `GET` | `/forge/admin/stats` | Metrik dasbor 7 hari |
| `POST` | `/forge/admin/demo/load` | Muat data demo (`is_demo = true`) |
| `POST` | `/forge/admin/demo/clear` | Hapus data demo tanpa menyentuh data asli |

## 3. Portal Klien Endpoints (`/portal/:slug/*`)
Endpoint publik (`/public-info`, `/auth/request-link`, `/auth/verify`, `/auth/demo-personas`, `/auth/demo-login`, `/auth/logout`) dapat dipanggil tanpa cookie sesi; endpoint lainnya wajib melewati middleware `requireSession` (cookie `httpOnly`).

| Method | Path | Deskripsi |
|---|---|---|
| `GET` | `/portal/:slug/public-info` | Metadata publik portal (slug, judul, bahasa default, status demo) atau `404` bila slug tidak terdaftar |
| `POST` | `/portal/:slug/auth/request-link` | Kirim magic link (respons selalu netral untuk email dikenal/tidak dikenal) |
| `GET` | `/portal/:slug/auth/verify` | Verifikasi token sekali pakai & set cookie sesi |
| `GET` | `/portal/:slug/auth/demo-personas` | Daftar persona demo (kosong bila bukan tenant `demo_mode`) |
| `POST` | `/portal/:slug/auth/demo-login` | Masuk sebagai persona demo `{email}`; hanya user `is_demo` pada tenant `demo_mode`, selain itu 404 |
| `POST` | `/portal/:slug/auth/logout` | Hapus sesi & cookie |
| `GET` | `/portal/:slug/me` | Data pengguna, daftar organisasi, & bahasa |
| `PATCH` | `/portal/:slug/me` | Perbarui preferensi bahasa pengguna (`en`/`id`) |
| `GET` | `/portal/:slug/home` | Konten beranda (artikel organisasi, umum, permintaan terakhir) |
| `GET` | `/portal/:slug/search?q=&limit=` | Pencarian artikel tersaring oleh `audienceFilter` (`limit` opsional) |
| `GET` | `/portal/:slug/articles/:id` | Detail artikel + status feedback tersimpan (`404` jika tidak berhak atau tidak ada) |
| `POST` | `/portal/:slug/articles/:id/feedback` | Kirim umpan balik `helpful: boolean` |
| `POST` | `/portal/:slug/chat` | Kirim pertanyaan ke asisten AI (mendukung `conversationId` multi-turn, konteks tersaring) |
| `GET` | `/portal/:slug/conversations?limit=` | Riwayat percakapan klien (`limit` opsional) |
| `POST` | `/portal/:slug/requests` | Buat permintaan (eskalasi) ke JSM (mendukung `conversationId`, `orgName`, `priority`) |
| `GET` | `/portal/:slug/requests?limit=&refresh=1` | Daftar permintaan & statusnya (`refresh=1` menyegarkan status live dari JSM) |
