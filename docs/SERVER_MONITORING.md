# Panduan Pemantauan Server & Biaya LLM Harian (Task Q05)

Dokumen ini merangkum sistem pemantauan uptime 5-menitan, keterbacaan log error di Render, dan prosedur cepat pengecekan biaya LLM harian sampai **15 Februari 2027**.

---

## 1. Pemantauan `/health` & `/health/db` Tiap 5 Menit

### A. Monitor Otomatis via GitHub Actions (Sudah Terpasang di Repo)
Workflow [.github/workflows/health-monitor.yml](file:///d:/Project/axentra/.github/workflows/health-monitor.yml) menjalankan [checkServerHealth.js](file:///d:/Project/axentra/backend_axentra/scripts/checkServerHealth.js) setiap **5 menit** (`*/5 * * * *`):
- Memeriksa `GET /health` dan `GET /health/db` dengan timeout 15 detik + 1 kali retry (menghindari *false positive* cold start Render).
- Jika gagal setelah retry, otomatis mengirim notifikasi **critical** ke:
  1. **Email tim** via Resend (`COST_ALERT_EMAIL`)
  2. **Grup tim** via Webhook Discord/Slack (`COST_ALERT_WEBHOOK_URL`)
  3. **Email notifikasi kegagalan workflow GitHub Actions**

**Secrets yang perlu diisi di GitHub Repository → Settings → Secrets and variables → Actions:**
| Secret | Contoh Nilai | Wajib |
|---|---|---|
| `BACKEND_HEALTH_URL` | `https://axentra-backend-0kv9.onrender.com` | Opsional *(default sudah ke URL ini)* |
| `COST_ALERT_EMAIL` | `a3flow.studio@gmail.com` | Disarankan |
| `COST_ALERT_WEBHOOK_URL` | `https://discord.com/api/webhooks/...` | Disarankan |
| `EMAIL_API_KEY` | `re_...` *(Resend API key)* | Jika pakai `COST_ALERT_EMAIL` |
| `EMAIL_FROM` | `Axentra Alert <no-reply@domain-anda.com>` | Jika pakai `COST_ALERT_EMAIL` |

### B. Monitor Cadangan Opsional (UptimeRobot Free Tier)
Untuk redundansi tambahan di luar GitHub Actions:
1. Buat monitor HTTP(s) baru di **UptimeRobot** (gratis, interval 5 menit).
2. URL 1: `https://axentra-backend-0kv9.onrender.com/health` (keyword `"status":"ok"`).
3. URL 2: `https://axentra-backend-0kv9.onrender.com/health/db` (keyword `"db":"ok"`).
4. Tambahkan Alert Contact ke email tim (`a3flow.studio@gmail.com`) dan webhook grup Discord/Telegram.

### C. Cek Manual Kapan Saja dari Terminal
```powershell
cd d:\Project\axentra\backend_axentra
npm run monitor:health
```

---

## 2. Keterbacaan Log Error di Render

[logger.js](file:///d:/Project/axentra/backend_axentra/src/config/logger.js) dan [errorHandler.js](file:///d:/Project/axentra/backend_axentra/src/middleware/errorHandler.js) sudah dikonfigurasi agar mudah dibaca & dicari di **Render Dashboard → `axentra-backend` → Logs**:
- **Level teks terbaca:** `"level":"error"`, `"level":"warn"`, `"level":"info"` *(bukan kode angka Pino `50`/`40`/`30`)*.
- **Timestamp ISO-8601 UTC:** `"time":"2026-12-14T..."`.
- **Konteks request error lengkap:** setiap error menyertakan `event`, `method`, `path`, `status`, `code`, dan `errMessage`.
- **Redaksi otomatis:** `authorization`, `cookie`, `apiKey`, `systemToken`, `password`, dan `token` selalu disensor `[REDACTED]`.

**Filter cepat di Render Logs:**
- Semua error: `"level":"error"`
- Masalah kuota / biaya AI: `ai_quota_blocked` atau `ai_budget_`
- Kegagalan sinkronisasi Confluence/JSM: `sync`

---

## 3. Cara Cepat Mengecek Tagihan & Pemakaian LLM Harian

Tersedia 3 cara cepat (< 30 detik):
1. **CLI lokal/CI:**
   ```powershell
   cd d:\Project\axentra\backend_axentra
   npm run check:cost
   ```
2. **Endpoint Admin Forge:** `GET /forge/admin/budget` (menampilkan pemakaian bulanan global, estimasi USD, persentase anggaran, dan kuota harian tenant).
3. **Dashboard Billing Penyedia LLM:** cek halaman Usage / Billing pada akun OpenAI / Meta AI.

### Jadwal Penanggung Jawab Cek Tagihan LLM Harian (s/d 15 Februari 2027)
| Peran | Penanggung Jawab | Tugas Harian / Mingguan |
|---|---|---|
| **Pengecek Utama (Harian)** | **Zanuar Aldi Syahputra** *(pemilik `X01` & Render)* | Cek dashboard billing LLM + Render Logs (`"level":"error"`) tiap pagi/malam. |
| **Backup & Alert Responder** | **Agung Nugroho** | Menerima email/webhook alert `80%`/`100%` & downtime, siap bantu restart/cek `GET /forge/admin/budget`. |
| **Koordinasi Juri & Devpost** | **Albani Rajata Malik** *(pemilik `X02`)* | Pantau email Devpost & laporkan segera ke grup jika juri melapor kendala akses. |
