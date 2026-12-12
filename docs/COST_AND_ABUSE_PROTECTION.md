# Panduan Perlindungan Biaya & Penyalahgunaan (Task J05)

Dokumen ini merangkum seluruh lapisan perlindungan biaya LLM, kuota tenant/pengguna, pembatasan ukuran & jumlah artikel Confluence, dan notifikasi peringatan biaya pada **Axentra** agar portal aman dicoba juri dan pihak eksternal sampai pengumuman akhir.

---

## 1. Batas Anggaran di Penyedia LLM (Sisi Akun Provider)

Selain guard di aplikasi, **wajib pasang batas biaya langsung di dashboard akun penyedia LLM** sebagai pengaman keras (*hard billing cap*):

- **OpenAI (`platform.openai.com`):**
  1. Buka **Settings → Organization → Limits** (atau **Billing → Usage limits**).
  2. Set **Monthly budget / Hard limit** sesuai anggaran hackathon (mis. `$25` USD) agar API otomatis berhenti jika anggaran tercapai.
  3. Set **Email notification threshold** pada **50%**, **80%**, dan **95%** ke email tim pengelola.
- **Meta AI / Penyedia OpenAI-Compatible Lainnya:**
  1. Buka menu **Billing / Quota Limits** pada akun API.
  2. Aktifkan **monthly spend cap** dan notifikasi email saat pemakaian mencapai **80%**.

---

## 2. Lapisan Perlindungan di Aplikasi Backend (`backend_axentra`)

| Lapisan | Lokasi Kode | Batas Default | Perilaku Saat Batas Tercapai |
|---|---|---|---|
| **Global Monthly LLM Budget** | [aiQuota.service.js](file:///d:/Project/axentra/backend_axentra/src/services/aiQuota.service.js) | `$25/bulan` (~`8.333` pertanyaan @ `$0.003`/tanya) | Mengembalikan HTTP `429` (`GLOBAL_MONTHLY_AI_BUDGET_EXCEEDED`), header `Retry-After`, + kirim alert `critical`. Portal otomatis fallback ke pencarian artikel & eskalasi JSM. |
| **Per-Tenant Daily AI Limit & Kill Switch** | [aiQuota.service.js](file:///d:/Project/axentra/backend_axentra/src/services/aiQuota.service.js), [aiQuota.js](file:///d:/Project/axentra/backend_axentra/src/middleware/aiQuota.js) | `200` pertanyaan/hari/tenant (`tenants.daily_ai_limit`), atau `assistant_enabled = false` | `403` (`ASSISTANT_DISABLED`) bila dimatikan admin; `429` (`TENANT_DAILY_AI_LIMIT_EXCEEDED`) bila kuota harian habis. |
| **Per-User Hourly AI Cap** | [aiQuota.service.js](file:///d:/Project/axentra/backend_axentra/src/services/aiQuota.service.js) | `20` pertanyaan/jam/pengguna | `429` (`USER_HOURLY_AI_LIMIT_EXCEEDED`) untuk pengguna yang spam tanpa memblokir pengguna lain di tenant yang sama. |
| **Per-User Hourly JSM Request Cap** | [rateLimit.js](file:///d:/Project/axentra/backend_axentra/src/middleware/rateLimit.js), [portal.routes.js](file:///d:/Project/axentra/backend_axentra/src/routes/portal.routes.js) | `10` request/jam/pengguna | `429` dengan header `RateLimit-*` dan `Retry-After` pada `POST /portal/:slug/requests`. |
| **Login Magic-Link Rate Limit** | [rateLimit.js](file:///d:/Project/axentra/backend_axentra/src/middleware/rateLimit.js) | `5` percobaan / `15` menit per IP dan per email | Respons netral `429` tanpa membocorkan apakah email terdaftar (anti-spam email Resend & enumerasi). |
| **Confluence Article Count & Size Caps** | [sync.service.js](file:///d:/Project/axentra/backend_axentra/src/services/sync.service.js), [assistant.service.js](file:///d:/Project/axentra/backend_axentra/src/services/assistant.service.js) | Maks `200` artikel/tenant, `500.000` char raw HTML, `20.000` char plain text DB, `5` artikel × `1.500` char di prompt LLM | Halaman lebih dari batas dipotong/dibatasi aman (`articlesCapped`, `articlesTruncated`) dan mencatat alert `sync_article_cap_reached`. |
| **Notifikasi Peringatan Otomatis (80% & 100%)** | [costAlert.service.js](file:///d:/Project/axentra/backend_axentra/src/services/costAlert.service.js), [email.client.js](file:///d:/Project/axentra/backend_axentra/src/clients/email.client.js) | Ambang `80%` (`warning`) & `100%` (`critical`), cooldown deduplikasi `24 jam` | Log terstruktur Pino selalu aktif; email Resend (`COST_ALERT_EMAIL`) & webhook Slack/Discord (`COST_ALERT_WEBHOOK_URL`) terkirim otomatis bila dikonfigurasi. |

---

## 3. Variabel Lingkungan Produksi (Render)

Konfigurasikan variabel berikut di **Render Dashboard → `axentra-backend` → Environment** (seluruh variabel opsional memiliki nilai default aman):

```env
LLM_MONTHLY_BUDGET_USD=25
LLM_ESTIMATED_COST_PER_QUESTION_USD=0.003
LLM_GLOBAL_MONTHLY_QUESTION_LIMIT=0
LLM_ALERT_THRESHOLD_PERCENT=80
AI_TENANT_DAILY_DEFAULT_LIMIT=200
AI_USER_HOURLY_LIMIT=20
PORTAL_REQUEST_HOURLY_LIMIT=10
SYNC_MAX_ARTICLES_PER_TENANT=200
SYNC_MAX_ARTICLE_CHARS=20000
SYNC_MAX_RAW_HTML_CHARS=500000
COST_ALERT_EMAIL=tim-ops@domain-anda.com
COST_ALERT_WEBHOOK_URL=https://discord.com/api/webhooks/...
```

> **Catatan:** Untuk menerima notifikasi email alert di domain selain penerima akun sandbox Resend, pastikan `EMAIL_FROM` menggunakan custom domain terverifikasi (SPF + DKIM dari task `P10`). Jika `COST_ALERT_WEBHOOK_URL` diisi URL webhook Discord/Slack, alert tetap dikirim ke channel tim walaupun email belum aktif.

---

## 4. Memantau Status Anggaran Secara Langsung

Admin Forge dapat memeriksa ringkasan anggaran bulanan global, kuota harian tenant, batas aktif, dan status channel notifikasi melalui endpoint terproteksi FIT:

```http
GET /forge/admin/budget
```

Contoh struktur respons:
- `globalMonthly`: pemakaian pertanyaan bulan UTC berjalan, batas pertanyaan, estimasi biaya USD, persentase, dan status (`ok` / `warning` / `exceeded`).
- `tenantDaily`: status `assistant_enabled`, pemakaian hari ini, dan sisa kuota harian tenant.
- `limits`: seluruh batas aktif (AI per jam/hari, JSM request per jam, maks artikel & ukuran artikel).
- `notifications`: status kesiapan email (`COST_ALERT_EMAIL`) dan webhook (`COST_ALERT_WEBHOOK_URL`).
