# Axentra

**Audience-Scoped Client Knowledge Base Portal & AI Assistant** untuk **Atlassian Confluence** dan **Jira Service Management (JSM)** — dibangun untuk **Codegeist 2026**.

Axentra memungkinkan tim support menggunakan satu knowledge base Confluence untuk banyak organisasi klien JSM tanpa kebocoran artikel antar klien. Klien masuk lewat *magic link*, hanya melihat artikel `aud-all` dan `aud-org-<KODE>` miliknya (aturan *default-deny*), bertanya ke asisten AI dengan konteks yang sudah tersaring di database, dan melakukan eskalasi ke tiket JSM dalam satu klik.

> Dokumen induk proyek: [`docs/Axentra_Panduan_Lengkap.md`](./docs/Axentra_Panduan_Lengkap.md)

---

## Ringkasan Arsitektur & Tech Stack

| Komponen | Direktori | Tech Stack | Hosting |
|---|---|---|---|
| **Portal Klien** | [`frontend_axentra/`](./frontend_axentra) | React, Vite, TypeScript/JS, Tailwind CSS, `react-i18next` | Vercel / Netlify |
| **Backend API** | [`backend_axentra/`](./backend_axentra) | Node.js, Express, PostgreSQL (`pg`), `zod`, `pino`, `cors`, `helmet` | Render (Web Service + PostgreSQL) |
| **App Forge & Konsol Admin** | [`forge_axentra/`](./forge_axentra) | Atlassian Forge CLI, Forge Remote (`manifest.yml`), React Custom UI | Atlassian Forge Cloud |

---

## Rekomendasi Struktur Folder (Clean Architecture)

Struktur di bawah menggunakan tiga direktori utama yang sudah ada di workspace (`backend_axentra/`, `forge_axentra/`, `frontend_axentra/`) agar konsisten dengan setup tim, sekaligus memetakan penamaan dari [`docs/Axentra_Panduan_Lengkap.md`](./docs/Axentra_Panduan_Lengkap.md) (`backend`, `forge-app`, `portal`).

```text
axentra/
├── .github/
│   └── workflows/
│       └── ci.yml                       # Lint, unit test, & automated leakage tests (B13)
├── assets/                              # Aset visual & branding (pindahkan PNG logo/mockup ke sini)
│   ├── Axentra Clarity.png
│   └── Axentra Trust.png
├── docs/                                # Dokumentasi proyek & materi juri
│   ├── Axentra_Panduan_Lengkap.md       # Dokumen induk proyek
│   ├── JUDGING_INSTRUCTIONS.md          # Panduan instalasi & uji juri (wajib English - J04)
│   └── API_CONTRACT.md                  # Kontrak request/response Portal & Forge API
│
├── backend_axentra/                     # (Panduan: backend/) Node.js + Express + PostgreSQL
│   ├── src/
│   │   ├── config/
│   │   │   ├── env.js                   # Validasi environment variables dengan zod
│   │   │   └── logger.js                # Konfigurasi pino logger
│   │   ├── db/
│   │   │   ├── pool.js                  # Koneksi PostgreSQL pool
│   │   │   ├── migrate.js               # Runner migrasi SQL
│   │   │   └── migrations/              # Skema 15 tabel + GIN index tsvector
│   │   │       ├── 001_init_tenants_and_tokens.sql
│   │   │       ├── 002_orgs_users_articles.sql
│   │   │       ├── 003_auth_chat_requests.sql
│   │   │       └── 004_logs_usage_sync.sql
│   │   ├── middleware/
│   │   │   ├── verifyFit.js             # Verifikasi Forge Invocation Token (FIT) & appId
│   │   │   ├── requireSession.js        # Validasi cookie httpOnly portal & tenant slug
│   │   │   ├── rateLimit.js             # Pembatasan login IP/email & kuota AI harian
│   │   │   ├── validate.js              # Middleware validasi request pakai zod
│   │   │   └── errorHandler.js          # Penangan error seragam (tanpa bocor stack trace)
│   │   ├── routes/
│   │   │   ├── health.routes.js         # GET /health
│   │   │   ├── forge.routes.js          # POST /forge/sync, /forge/token-refresh
│   │   │   ├── admin.routes.js          # /forge/admin/* (overview, settings, orgs, articles, preview, demo)
│   │   │   └── portal.routes.js         # /portal/:slug/* (auth, me, home, search, articles, chat, requests)
│   │   ├── services/
│   │   │   ├── audienceFilter.service.js # SINGLE SOURCE OF TRUTH penyaring audiens (default-deny)
│   │   │   ├── sync.service.js          # Orkestrasi sinkron Confluence + JSM (upsert & prune)
│   │   │   ├── labelParser.service.js   # Parser aud-all, aud-org-*, aud-internal
│   │   │   ├── htmlToText.service.js    # Konversi storage Confluence -> teks polos
│   │   │   ├── tenant.service.js        # Auto-registrasi tenant & enkripsi token sistem
│   │   │   ├── auth.service.js          # Magic link (hash-only, 15m TTL, single-use) & session
│   │   │   ├── search.service.js        # Full-text search PostgreSQL ('simple' tsvector)
│   │   │   ├── assistant.service.js     # Prompt builder aman (artikel = data) & fallback AI
│   │   │   ├── jsmRequest.service.js    # Eskalasi percakapan ke JSM request
│   │   │   └── demo.service.js          # Load / clear data demo (flag is_demo)
│   │   ├── clients/
│   │   │   ├── atlassian.client.js      # Wrapper Confluence REST v2 & JSM API via apiBaseUrl
│   │   │   ├── llm.client.js            # Wrapper penyedia LLM + timeout & budget guard
│   │   │   └── email.client.js          # Wrapper Resend / Postmark / SMTP
│   │   ├── app.js                       # Setup Express app, helmet, cors, routes
│   │   └── index.js                     # Entry point server
│   ├── tests/
│   │   ├── setup/                       # Test helpers & seed multi-tenant (Alfa, Beta, Gamma)
│   │   ├── leakage/                     # WAJIB M1: uji isolasi lintas-klien, default-deny, multi-org
│   │   ├── auth.test.js                 # Uji magic link kedaluwarsa, reuse, & respons netral
│   │   └── fit.test.js                  # Uji penolakan FIT palsu / appId salah
│   ├── .env.example
│   └── package.json
│
├── frontend_axentra/                    # (Panduan: portal/) React + Vite + Tailwind + i18n
│   ├── public/
│   ├── src/
│   │   ├── app/
│   │   │   ├── App.tsx                  # Root provider (Router, i18n, AuthContext)
│   │   │   └── routes.tsx               # Route /portal/:slug/*
│   │   ├── components/
│   │   │   ├── ui/                      # Komponen dasar aksesibel (Button, Input, Badge, Card, EmptyState, Skeleton)
│   │   │   └── layout/                  # PortalShell, Header, LanguageSwitcher, ErrorBoundary
│   │   ├── features/
│   │   │   ├── auth/                    # Layar Masuk (magic link) & Link tidak valid
│   │   │   ├── home/                    # Beranda (pencarian, artikel organisasi, umum, permintaan terakhir)
│   │   │   ├── search/                  # Hasil pencarian + URL query sync (?q=)
│   │   │   ├── article/                 # Detail artikel + tombol Membantu/Tidak + artikel terkait
│   │   │   ├── assistant/               # Layar Asisten AI, source chips, fallback ke pencarian
│   │   │   ├── requests/                # Buat permintaan JSM, layar Sukses, & Permintaan saya
│   │   │   └── profile/                 # Pengaturan bahasa & keluar
│   │   ├── hooks/                       # useAuth, useDebounce, usePortalSlug
│   │   ├── i18n/
│   │   │   ├── index.ts
│   │   │   └── locales/
│   │   │       ├── en.json              # Bahasa bawaan (default juri)
│   │   │       └── id.json              # Bahasa Indonesia (opsional)
│   │   ├── mocks/                       # Data tiruan (Alfa, Beta, Gamma) untuk kerja paralel UI (6–13 Des)
│   │   │   ├── handlers.ts              # Switch otomatis via VITE_USE_MOCK=true
│   │   │   └── fixtures.ts
│   │   ├── services/
│   │   │   └── apiClient.ts             # Fetch wrapper dengan credentials: 'include' & error mapping
│   │   ├── types/                       # TypeScript interfaces (Article, Org, Message, Request)
│   │   └── main.tsx
│   ├── .env.example                     # VITE_API_BASE_URL, VITE_USE_MOCK
│   ├── index.html
│   └── package.json
│
├── forge_axentra/                       # (Panduan: forge-app/) App Forge + Custom UI Konsol Admin
│   ├── manifest.yml                     # endpoint, scheduledTrigger (hour), webtrigger, remotes, adminPage, scopes
│   ├── package.json
│   ├── src/
│   │   └── index.js                     # Handler minimal bila ada fungsi/resolver Forge lokal
│   └── static/
│       └── admin-ui/                    # React Custom UI (konsol admin di dalam Confluence)
│           ├── src/
│           │   ├── components/          # Komponen UI bersama + PreviewModeBanner
│           │   ├── features/
│           │   │   ├── wizard/          # Wizard 4 langkah (Space, JSM Project, Slug, Sync awal)
│           │   │   ├── orgs/            # Manajemen organisasi JSM & kode label
│           │   │   ├── articles/        # Daftar artikel, status audiens, filter Tanpa label
│           │   │   ├── preview/         # Lihat sebagai klien (memakai API pratinjau admin)
│           │   │   ├── questions/       # Pertanyaan tak terjawab
│           │   │   ├── dashboard/       # Kartu metrik 7 hari
│           │   │   └── settings/        # AI toggle, batas harian, Sync now, Load/Clear demo data
│           │   ├── services/
│           │   │   └── forgeRemote.ts   # Panggilan ke backend via @forge/bridge invokeRemote
│           │   ├── App.tsx
│           │   └── main.tsx
│           └── package.json
│
├── .gitignore                           # Mengecualikan node_modules, .env, dist, build, .forge
├── .env.example                         # Ringkasan variabel lingkungan lintas layanan
└── README.md                            # File ini
```

> **Catatan:** Struktur folder di atas sudah diimplementasikan sebagai kerangka awal (*scaffold*) siap pakai di workspace ini.

---

## Prinsip Clean Architecture untuk Axentra

1. **Satu Gerbang Izin (`audienceFilter.service.js`)**
   Semua endpoint yang mengembalikan artikel ke klien (`home`, `search`, `articles/:id`, `assistant`, dan `admin/preview`) **wajib** memakai satu fungsi/query penyaring yang sama:
   - Selalu menyertakan `tenant_id`.
   - Menerapkan aturan `aud-all` / `aud-org-<KODE>`, menolak `aud-internal`, dan menerapkan *default-deny* untuk artikel tanpa label.
   - Artikel yang tidak boleh diakses harus mengembalikan respons `404` yang identik dengan artikel yang tidak ada.
2. **Batas Data vs Instruksi AI (`assistant.service.js`)**
   Teks artikel yang belum lolos `audienceFilter` tidak boleh pernah masuk ke prompt LLM. AI hanya menerima teks artikel yang sah sebagai data (tanpa *tool calling*), sehingga tidak ada celah *cross-tenant prompt injection*.
3. **Pengembangan Paralel UI & Backend (`frontend_axentra/src/mocks/`)**
   UI Portal dikembangkan paralel mulai 6 Desember dengan data tiruan (`VITE_USE_MOCK=true`), lalu dihubungkan ke API asli (`VITE_USE_MOCK=false`) tanpa mengubah komponen tampilan—cukup lewat lapisan `services/apiClient.ts`.
4. **Konfigurasi Eksplisit per Lingkungan**
   Backend di Render menggunakan Root Directory `backend_axentra`. Portal di Vercel/Netlify menggunakan Root Directory `frontend_axentra`. App Forge di-deploy dari `forge_axentra`. Jangan pernah meng-commit `.env`, token Atlassian, atau kunci LLM.

---

## Standar UI/UX (`web-design-guidelines`)

Karena proyek masih berada pada tahap awal (belum ada komponen React di `frontend_axentra/`), gunakan checklist dari **Vercel Web Interface Guidelines** berikut saat membangun layar Portal Klien dan Konsol Admin:

- **Semantik & Aksesibilitas:** Gunakan `<button>` untuk aksi dan `<a href>`/`<Link>` untuk navigasi (hindari `<div onClick>`). Setiap tombol ikon (seperti tombol kirim chat, tutup modal, salin tautan) wajib memiliki `aria-label`. Gunakan `aria-live="polite"` untuk status *loading* asisten, pesan sukses *magic link*, dan validasi form.
- **Focus States:** Jangan pernah menghapus outline tanpa pengganti; gunakan `focus-visible:ring-2` agar navigasi keyboard tetap jelas. Pastikan header *sticky* tidak menutupi elemen yang sedang fokus.
- **Form & Magic Link UX:**
  - Wajib pakai `<label htmlFor="...">`, `type="email"`, `autoComplete="email"`, dan `spellCheck={false}` pada input email maupun kode organisasi.
  - Jangan pernah memblokir *paste* (`onPaste`).
  - Tampilkan error validasi tepat di sebelah field terkait dan arahkan fokus ke error pertama saat submit.
  - Biarkan tombol submit aktif sampai request berjalan, lalu tampilkan indikator *loading* selama request berlangsung.
- **Layout & Penanganan Konten:**
  - Semua container teks di daftar artikel dan chip sumber asisten wajib siap menangani judul panjang (`truncate` atau `line-clamp-*` dengan `min-w-0` di dalam flex child).
  - Rancang *empty state* yang membantu (mis. saat pencarian kosong → tampilkan tombol *Tanya asisten* dan *Buat permintaan*; saat artikel tanpa label → tampilkan tautan panduan pelabelan).
- **Navigasi & Aksi Destruktif:**
  - Sinkronkan query pencarian dan filter aktif ke URL (`?q=...`) agar dapat di-*refresh* atau dibagikan.
  - Aksi destruktif di Konsol Admin seperti **Hapus data demo** wajib memakai dialog konfirmasi sebelum dieksekusi.
- **Mobile & Motion:**
  - Ukuran font `<input>` minimal `16px` di mobile agar iOS Safari tidak melakukan auto-zoom saat fokus.
  - Target klik/sentuh minimal `44x44px` di mobile.
  - Hormati `prefers-reduced-motion` pada semua transisi dan animasi *skeleton*.

> Setelah komponen UI mulai ditulis di `frontend_axentra/src/`, jalankan review otomatis dengan memanggil `/web-design-guidelines`.

---

## Rekomendasi Agent Skills (`/find-skills`)

Untuk mempercepat pengembangan dengan AI coding agent sesuai tech stack Axentra, berikut skill yang direkomendasikan:

### Sudah Terpasang di Lingkungan Ini
- `web-design-guidelines` — Audit aksesibilitas, semantik, form UX, dan layout UI React/Tailwind.
- `frontend-design` & `ui-ux-pro-max` — Arahan desain visual, tipografi, palet warna, dan sistem desain untuk portal & konsol admin.
- `test-driven-development` — Sangat cocok untuk menulis **tes kebocoran (M1)** dan **verifikasi FIT** sebelum implementasi route.
- `systematic-debugging` & `verification-before-completion` — Debugging dan verifikasi menyeluruh sebelum merge ke `main`.

### Rekomendasi Tambahan dari Ekosistem (`skills.sh`)
1. **Atlassian Forge Skills** *(resmi dari Atlassian)* — Membantu *scaffolding*, `manifest.yml`, debugging Forge Remote, dan security review.
   ```bash
   npx skills add atlassian/forge-skills
   ```
2. **Vercel Agent Skills (`vercel-react-best-practices` & `web-design-guidelines`)** *(resmi dari Vercel)* — Optimasi performa React (eliminasi waterfall, ukuran bundle, re-render) dan standar UI.
   ```bash
   npx skills add vercel-labs/agent-skills
   ```
3. **PostgreSQL Best Practices** *(dari Supabase)* — Optimasi skema, indeks GIN `tsvector`, dan query multi-tenant PostgreSQL.
   ```bash
   npx skills add supabase/agent-skills
   ```
4. **Vite Tooling Skill** *(dari antfu)* — Praktik terbaik konfigurasi Vite, environment variable, dan build portal.
   ```bash
   npx skills add antfu/skills --skill vite
   ```

> Eksplorasi skill lainnya dapat dicari melalui CLI `npx skills find <kata-kunci>` atau di [skills.sh](https://skills.sh/).

---

## Quick Start (Pengembangan Lokal)

### 1. Database PostgreSQL Lokal
```bash
docker run --name axentra-db -e POSTGRES_PASSWORD=dev -e POSTGRES_DB=axentra -p 5432:5432 -d postgres:16
```

### 2. Backend (`backend_axentra/`)
```bash
cd backend_axentra
cp .env.example .env
npm install
npm run migrate
npm run dev
# Cek health: GET http://localhost:3000/health
# Jalankan tes kebocoran: npm test
```

### 3. Portal Klien (`frontend_axentra/`)
```bash
cd frontend_axentra
cp .env.example .env
npm install
npm run dev
```

### 4. Forge App & Konsol Admin (`forge_axentra/`)
```bash
cd forge_axentra/static/admin-ui
npm install && npm run build

cd ../..
forge lint
forge deploy
forge install --upgrade
```

---

## Konvensi Git & Tim
- `main` selalu dalam keadaan stabil dan siap deploy.
- Gunakan branch per tugas (contoh: `feat/b02-verify-fit`, `feat/d08-portal-home`).
- Setiap PR wajib ditinjau minimal 1 anggota tim lain sebelum merge ke `main`.
- **Milestone kritis:** M1 (11 Des: sinkron & tes kebocoran hijau), M2 (16 Des: alur klien E2E), M3 (19 Des: jalan di site bersih), Code Freeze (20 Des), Submit (21 Des).
