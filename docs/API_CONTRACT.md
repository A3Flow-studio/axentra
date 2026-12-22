# Axentra API Contract

Referensi endpoint backend sesuai implementasi aktual di `backend_axentra/src/routes/` (diselaraskan dengan [`Axentra_Panduan_Lengkap.md`](./Axentra_Panduan_Lengkap.md) Bagian 10).

## 1. Health Check
- `GET /health` → `{ "status": "ok", "service": "axentra-backend" }`
- `GET /health/db` → `{ "status": "ok", "service": "axentra-backend", "db": "ok" }` (atau `503` `{ "status": "error", "service": "axentra-backend", "db": "unavailable" }` bila database tidak tersedia)

## 2. Forge Remote Endpoints (`/forge/*`)
Semua endpoint `/forge/*` wajib melewati middleware `verifyFit` (validasi Bearer FIT + `appId`). Seluruh endpoint `/forge/admin/*`, `/forge/sync`, dan `/forge/token-refresh` juga melewati `ensureTenant`.

| Method | Path | Deskripsi |
|---|---|---|
| `GET`, `POST` | `/forge/ping` | Cek konektivitas & validasi FIT (`ok`, `cloudId`, `apiBaseUrl`, `appId`, `hasPrincipal`) |
| `POST` | `/forge/sync` | Sinkron artikel Confluence & organisasi JSM (scheduled / webtrigger / manual). Menyimpan `x-forge-oauth-system` bila tersedia, lalu secara best-effort menandai `setupCompleted` & menyelesaikan `jsmRequestTypeId`. Mengembalikan `409 SYNC_IN_PROGRESS` bila sinkronisasi masih berjalan |
| `POST` | `/forge/token-refresh` | Menyegarkan token sistem (`x-forge-oauth-system`) |
| `GET` | `/forge/admin/overview` | Ringkasan status untuk wizard & dasbor |
| `GET`, `PUT` | `/forge/admin/settings` | Baca & ubah pengaturan tenant (`kbSpaceId`, `jsmProjectKey`, `jsmServiceDeskId`, `jsmRequestTypeId`, `portalTitle`, `slug`, `defaultLanguage`, `assistantEnabled`, `dailyAiLimit`, `setupCompleted`) |
| `GET`, `PUT` | `/forge/admin/orgs` | Daftar organisasi JSM & ubah kode label (`code`) |
| `GET`, `POST` | `/forge/admin/orgs/:orgId/members` | Daftar anggota organisasi & tambah anggota manual `{email, name?}` |
| `DELETE` | `/forge/admin/orgs/:orgId/members/:userId` | Hapus anggota manual (anggota hasil sinkron JSM ditolak `409 MEMBER_FROM_JSM`) |
| `GET` | `/forge/admin/articles` | Daftar artikel, audiens, & filter tanpa label |
| `GET` | `/forge/admin/preview/search` | Pratinjau pencarian sebagai klien/organisasi tertentu (`?orgs=&q=`) |
| `GET` | `/forge/admin/questions` | Pertanyaan klien yang tidak terjawab (`?limit=`) |
| `GET` | `/forge/admin/stats` | Metrik dasbor 7 hari |
| `GET` | `/forge/admin/sync-runs?limit=` | Riwayat eksekusi sinkronisasi tenant |
| `GET` | `/forge/admin/budget` | Ringkasan anggaran bulanan global LLM, kuota harian tenant, batas aktif, & status channel notifikasi |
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
| `POST` | `/portal/:slug/auth/demo-login` | Masuk sebagai persona demo `{email}`; hanya user `is_demo` pada tenant `demo_mode`, selain itu `404` |
| `POST` | `/portal/:slug/auth/logout` | Hapus sesi & cookie |
| `GET` | `/portal/:slug/me` | Data pengguna, daftar organisasi, & bahasa |
| `PATCH` | `/portal/:slug/me` | Perbarui preferensi bahasa pengguna (`en`/`id`) |
| `GET` | `/portal/:slug/home` | Konten beranda (artikel organisasi, umum, permintaan terakhir) |
| `GET` | `/portal/:slug/search?q=&limit=` | Pencarian artikel tersaring oleh `audienceFilter` (`limit` opsional) |
| `GET` | `/portal/:slug/articles/:id` | Detail artikel + status feedback tersimpan (`404` jika tidak berhak atau tidak ada) |
| `POST` | `/portal/:slug/articles/:id/feedback` | Kirim umpan balik `helpful: boolean` |
| `POST` | `/portal/:slug/chat` | Kirim pertanyaan ke asisten AI (mendukung `conversationId` multi-turn, konteks tersaring) |
| `GET` | `/portal/:slug/conversations?limit=` | Riwayat percakapan klien (`limit` opsional) |
| `POST` | `/portal/:slug/requests` | Buat permintaan (eskalasi) ke JSM — mengembalikan `201`, menerima `summary`, `details` (atau `description`), `conversationId`, `orgName`, dan `priority` (`High`/`Normal`/`Low`) |
| `GET` | `/portal/:slug/requests?limit=&refresh=1` | Daftar permintaan & statusnya (`refresh=1` menyegarkan status live dari JSM) |

## 4. Konvensi Error & Kode Stabil
- **Error `5xx` & upstream non-domain:** `errorHandler` mencatat detail teknis di log server saja dan mengembalikan tepat `{ "error": "Internal server error" }` tanpa membocorkan stack trace, error database, atau pesan mentah upstream.
- **JSON tidak valid (`SyntaxError` / `entity.parse.failed`):** mengembalikan `400` `{ "error": "Invalid request payload", "code": "INVALID_JSON" }`.
- **Kode stabil `4xx` (domain, validasi, rate limit, & kuota):** menyertakan field `code` agar frontend memetakannya ke pesan ramah pengguna (EN/ID), antara lain:
  - `VALIDATION_ERROR`
  - `ARTICLE_NOT_FOUND`
  - `CONVERSATION_NOT_FOUND`
  - `INVALID_MAGIC_LINK`
  - `DEMO_UNAVAILABLE`
  - `ASSISTANT_DISABLED`
  - `TENANT_DAILY_AI_LIMIT_EXCEEDED`
  - `USER_HOURLY_AI_LIMIT_EXCEEDED`
  - `GLOBAL_MONTHLY_AI_BUDGET_EXCEEDED`
