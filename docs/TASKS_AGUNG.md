# Daftar Task Axentra — Agung Nugroho

> Disinkronkan dari Notion workspace **A2Flow’s Space** ([Database Axentra](https://app.notion.com/p/42b9281641a980fd9bc7e006f692963c?v=4e27b39826314e959dade680df073497)), hasil audit mendalam `frontend_axentra` (**17 Desember 2026**), dan hasil review UI/UX, teknis, Web Interface Guidelines, serta CodeRabbit CLI `forge_axentra` (**18 Desember 2026**).
> Mencakup seluruh task aktif milik **Agung Nugroho** yang berstatus **Dalam Proses**, **Belum mulai**, serta backlog perbaikan hasil audit (`FE-01` s/d `FE-09` dan `FG-01` s/d `FG-07`, terkait `Q03`).

## Ringkasan

| Kategori | Jumlah Task | Total Estimasi |
|---|---:|---:|
| **Dalam Proses** | 2 | 12 jam |
| **Belum mulai (Notion)** | 3 | 7 jam |
| **Audit Frontend (`FE-01` s/d `FE-09` — 0 Belum Mulai, 9 Selesai)** | 0 | 0 jam |
| **Audit Forge Admin (`FG-01` s/d `FG-07` — 6 Dalam Proses, 0 Belum Mulai, 1 Selesai)** | 6 | 13 jam |
| **Total Aktif** | **11** | **32 jam** |

## Ringkasan Cepat (Urut Status & Tenggat)

| Cek | Task | Status | Prioritas | Bagian | Jadwal | Est. |
|---|---|---|---|---|---|---:|
| [ ] | [J08 Opsional - Rovo agent Audience Auditor dan modul MCP](https://app.notion.com/p/42b9281641a980f1a289c775f29d24dd) | Dalam Proses | Rendah | Forge | 2026-12-19 -> 2026-12-20 | 6 j |
| [ ] | [Q03 Perbaiki bug dari semua uji](https://app.notion.com/p/42b9281641a980a8a9d7dd11e036095a) | Dalam Proses | Tinggi | Manajemen | 2026-12-19 -> 2026-12-20 | 6 j |
| [x] | **FE-01** Auth, Isolasi Sesi Multi-Tenant, Race `/me` & Kebocoran Mock `PT Alfa` | Selesai | Kritis | Frontend Portal | 2026-12-17 -> 2026-12-18 | 3 j |
| [x] | **FE-02** Riwayat Percakapan (`GET /conversations`), `conversationId` & Isolasi AI | Selesai | Kritis | Frontend + Backend | 2026-12-17 -> 2026-12-18 | 4 j |
| [x] | **FE-03** Sinkronisasi `assistantEnabled`, Error `403`/`429` & Validasi Chat | Selesai | Tinggi | Frontend Portal | 2026-12-18 -> 2026-12-18 | 2 j |
| [x] | **FE-04** Hidrasi Feedback Artikel, Empty State 404 & Related Guides | Selesai | Tinggi | Frontend Portal | 2026-12-18 -> 2026-12-18 | 2 j |
| [x] | **FE-05** Lengkapi Fitur Requests (Refresh/Sync, Status, `?ticket=`, `priority`/`orgName`) | Selesai | Tinggi | Frontend + Backend | 2026-12-18 -> 2026-12-19 | 2 j |
| [x] | **FE-06** Konfigurasi Deploy (`.env.production`, `.env.real`, `apiFetch` `204`) & Split `604 kB` | Selesai | Sedang | Frontend Infra | 2026-12-19 -> 2026-12-19 | 2 j |
| [x] | **FE-07** Persistensi Bahasa (`preferredLanguage`), Teks Hardcoded EN & ReDoS/429 | Selesai | Sedang | Frontend + Backend | 2026-12-19 -> 2026-12-19 | 2 j |
| [x] | **FE-08** Poles UX, Aksesibilitas & Pembersihan Kode Mati (`frontend_axentra`) | Selesai | Rendah | Frontend Portal | 2026-12-19 -> 2026-12-19 | 1 j |
| [x] | **FE-09** Workspace Rule & Handler Peringatan Ramah Pengguna (FE + BE) Tanpa Istilah Kode | Selesai | Sedang | Frontend + Backend | 2026-12-19 -> 2026-12-19 | 2 j |
| [x] | **FG-01** Kegagalan Async Senyap (Infinite Skeleton), Friendly Errors & Validasi Wizard | Selesai | Kritis | Forge Admin + Backend | 2026-12-18 -> 2026-12-19 | 3 j |
| [ ] | **FG-02** Simulasi Keamanan, Isolasi Client-Side, `hidden_unmatched` & Auth Webtrigger | Dalam Proses | Kritis | Forge Admin + Backend | 2026-12-18 -> 2026-12-19 | 2 j |
| [ ] | **FG-03** Refresh Pasca-Sync, Race Condition `PUT /orgs`, Konfirmasi Aman & Retry `POST` | Dalam Proses | Tinggi | Forge Admin UI | 2026-12-18 -> 2026-12-19 | 2 j |
| [ ] | **FG-04** Hapus Mock/Dev URL dari Bundle Produksi, Grafik Fallback & Optimasi Performa | Dalam Proses | Tinggi | Forge Admin + Infra | 2026-12-18 -> 2026-12-19 | 2 j |
| [ ] | **FG-05** Standarisasi Token Visual, Fix `font-size: 14px`, Kontras WCAG & Dark Mode | Dalam Proses | Tinggi | Forge Admin UI | 2026-12-18 -> 2026-12-19 | 3 j |
| [ ] | **FG-06** Deep-Link Antar Tab, Skalabilitas Matrix/Overview & Responsivitas Iframe | Dalam Proses | Sedang | Forge Admin UI | 2026-12-18 -> 2026-12-19 | 2 j |
| [ ] | **FG-07** Kepatuhan Web Interface Guidelines, A11y Lanjutan, Copy & Pembersihan Kode | Dalam Proses | Rendah | Forge Admin UI | 2026-12-18 -> 2026-12-19 | 2 j |
| [ ] | [Q06 Bekukan kode dan deploy production terakhir](https://app.notion.com/p/42b9281641a98043bd24c2f6c26d88c2) | Belum mulai | Tinggi | Manajemen | 2026-12-20 -> 2026-12-20 | 1 j |
| [ ] | [V02 Rekam dan edit video tanpa musik berhak cipta](https://app.notion.com/p/42b9281641a980afa570d80a85e69a0b) | Belum mulai | Tinggi | Video | 2026-12-20 -> 2026-12-21 | 5 j |
| [ ] | [V06 Uji link instalasi terakhir kali](https://app.notion.com/p/42b9281641a980eca195d0562316174a) | Belum mulai | Tinggi | Forge | 2026-12-21 -> 2026-12-21 | 1 j |

---

## 1. Dalam Proses (2 Task)

### J08 Opsional - Rovo agent Audience Auditor dan modul MCP

- **Status:** Dalam Proses | **Prioritas:** Rendah | **Estimasi:** 6 jam
- **Fase:** 09 Demo dan juri | **Bagian:** Forge
- **Jadwal:** 2026-12-19 s/d 2026-12-20 | **Kerjakan Setelah:** -
- **Selesai Bila:** Agent menandai artikel tanpa label atau berlabel janggal, atau modul rovo:mcp tampil di server MCP Atlassian
- **Notion:** [Buka di Notion](https://app.notion.com/p/42b9281641a980f1a289c775f29d24dd)

**Deskripsi:**  
Hanya dikerjakan bila M3 selesai sebelum 19 Desember. Untuk mengejar bonus Best Agents dan MCP.

**Tutorial & Langkah Kerja:**
1. Baca dokumentasi modul rovo:agent, rovo:action, dan rovo:mcp.
2. Buat satu action yang mengembalikan daftar artikel tanpa label dari server kita.
3. Hubungkan ke agent atau jadikan tool lewat modul rovo:mcp.
4. Uji dari Rovo atau klien MCP.
5. Dokumentasikan di penjelasan teknologi.
Kalau macet: Waktu mepet: lewati tugas ini. Hasil tidak boleh mengganggu alur utama.

---

### Q03 Perbaiki bug dari semua uji

- **Status:** Dalam Proses | **Prioritas:** Tinggi | **Estimasi:** 6 jam
- **Fase:** 10 Poles dan uji | **Bagian:** Manajemen
- **Jadwal:** 2026-12-19 s/d 2026-12-20 | **Kerjakan Setelah:** -
- **Selesai Bila:** Daftar bug prioritas tinggi kosong
- **Notion:** [Buka di Notion](https://app.notion.com/p/42b9281641a980a8a9d7dd11e036095a)

**Deskripsi:**  
Semua temuan dari J07, Q01, dan Q02 harus selesai.

**Tutorial & Langkah Kerja:**
1. Kumpulkan semua bug di satu tempat di Notion.
2. Urutkan: izin, alur utama, tampilan.
3. Kerjakan dari yang paling berbahaya.
4. Uji ulang setelah diperbaiki.

---

## 2. Belum Mulai (3 Task)

### Q06 Bekukan kode dan deploy production terakhir

- **Status:** Belum mulai | **Prioritas:** Tinggi | **Estimasi:** 1 jam
- **Fase:** 10 Poles dan uji | **Bagian:** Manajemen
- **Jadwal:** 2026-12-20 s/d 2026-12-20 | **Kerjakan Setelah:** Q03
- **Selesai Bila:** Versi final ter-deploy dan hanya perbaikan darurat yang boleh mengubahnya
- **Notion:** [Buka di Notion](https://app.notion.com/p/42b9281641a98043bd24c2f6c26d88c2)

**Deskripsi:**  
Setelah ini tidak ada fitur baru. Fokus ke video dan submit.

**Tutorial & Langkah Kerja:**
1. Buat tag rilis di GitHub.
2. Deploy `forge deploy -e production` dan server.
3. Jalankan uji cepat sekali lagi.
4. Setelah ini perubahan hanya untuk perbaikan darurat dengan persetujuan dua orang.

---

### V02 Rekam dan edit video tanpa musik berhak cipta

- **Status:** Belum mulai | **Prioritas:** Tinggi | **Estimasi:** 5 jam
- **Fase:** 11 Video dan submit | **Bagian:** Video
- **Jadwal:** 2026-12-20 s/d 2026-12-21 | **Kerjakan Setelah:** V01, Q06
- **Selesai Bila:** Video kurang dari 5 menit, jelas, dan memperlihatkan alur penuh serta bonus yang diikuti
- **Notion:** [Buka di Notion](https://app.notion.com/p/42b9281641a980afa570d80a85e69a0b)

**Deskripsi:**  
Rekaman layar dengan narasi.

**Tutorial & Langkah Kerja:**
1. Siapkan akun dan data demo agar rekaman sekali jalan.
2. Rekam layar 1080p dengan narasi bahasa Inggris.
3. Jangan memakai musik berhak cipta atau logo pihak ketiga.
4. Pastikan semua alur penting muncul: label, sinkron, dua klien, asisten, request JSM, lihat sebagai klien.
5. Tambahkan subtitle bila perlu.
6. Pastikan durasi di bawah 5 menit.

---

### V06 Uji link instalasi terakhir kali

- **Status:** Belum mulai | **Prioritas:** Tinggi | **Estimasi:** 1 jam
- **Fase:** 11 Video dan submit | **Bagian:** Forge
- **Jadwal:** 2026-12-21 s/d 2026-12-21 | **Kerjakan Setelah:** Q06
- **Selesai Bila:** Pemasangan berhasil dari link yang akan di-submit
- **Notion:** [Buka di Notion](https://app.notion.com/p/42b9281641a980eca195d0562316174a)

**Deskripsi:**  
Pastikan link final bekerja setelah semua perubahan terakhir.

**Tutorial & Langkah Kerja:**
1. Minta orang lain memasang dari link final di site baru.
2. Jalankan skenario singkat sampai request JSM muncul.
3. Pastikan server dan database sehat.

---

## 3. Task Audit Frontend Portal (`FE-01` s/d `FE-09` — 9 Selesai, 0 Belum Mulai)

> Seluruh task di bawah ini berasal dari audit mendalam [frontend_axentra](file:///d:/Project/axentra/frontend_axentra) dan masuk sebagai rincian teknis pelaksanaan **Q03 (Perbaiki bug dari semua uji)**.

### FE-01 Perbaiki Auth, Isolasi Sesi Multi-Tenant, Race Condition `/me` & Kebocoran Mock `PT Alfa`

- **Status:** Selesai | **Prioritas:** Kritis | **Estimasi:** 3 jam
- **Bagian:** Frontend Portal | **Terkait:** Q03
- **File Target:** `PortalSessionContext.tsx`, `PortalTenantGuard.tsx`, `authApi.ts`, `VerifyLinkPage.tsx`, `apiClient.ts`, `App.tsx`
- **Selesai Bila:** User nyata tidak pernah mendapat org mock `PT Alfa`, pindah `/portal/a` → `/portal/b` mereset sesi bersih, tidak ada race condition `/me` vs `/verify`, URL `%` malformed tidak crash, dan `verifyMagicLink` mengikuti flag `USE_REAL_AUTH_EMAIL`.

**Langkah Kerja:**
1. Di `PortalSessionContext.tsx`: jangan baca `axentra_verified_email` lintas-slug saat `USE_MOCK=false`, hapus `MOCK_PORTAL_USERS` fallback (`PT Alfa`) di production, pakai `useState(() => loadInitialState())`, tangani `decodeURIComponent` dalam `try/catch` + pasang Error Boundary di `App.tsx`.
2. Jangan panggil `GET /me` di rute publik (`/login`, `/verify`, `/invalid-link`); gunakan `AbortController` dan reset `authenticated` + `sessionStorage` pada error non-200 (`401`/`403`/`500`) saat ganti slug.
3. Tunggu `hydrateFromMe` selesai di `setVerifiedSession` sebelum navigasi agar tidak terjadi *double-fetch*.
4. Di `PortalTenantGuard.tsx`: tambah `cancelled`/abort guard dan set `state = 'loading'` sebelum merender `<Outlet />` saat slug berubah.
5. Di `authApi.ts`: samakan gate `verifyMagicLink` dengan `USE_REAL_AUTH_EMAIL` dan hapus caching 3 detik untuk promise gagal di `VerifyLinkPage.tsx`.

---

### FE-02 Implementasi Riwayat Percakapan (`GET /conversations`), Multi-Turn `conversationId` & Isolasi AI

- **Status:** Selesai | **Prioritas:** Kritis | **Estimasi:** 4 jam
- **Bagian:** Frontend + Backend | **Terkait:** Q03
- **File Target:** `assistantApi.ts`, `AssistantSidePanel.tsx`, `AssistantPage.tsx`, `requestsApi.ts`, `RequestsPage.tsx`, `api_contract` (`API_CONTRACT.md`)
- **Selesai Bila:** Chat mendukung multi-turn dengan `conversationId` konsisten, riwayat percakapan dimuat dari `GET /portal/:slug/conversations`, eskalasi tiket melampirkan `conversationId` ke JSM, dan jawaban AI tidak pernah bocor lintas-organisasi.

**Langkah Kerja:**
1. Tambahkan `getConversations(slug, limit)` di `assistantApi.ts` yang memanggil `GET /portal/:slug/conversations`.
2. Kirim dan simpan `conversationId` pada `askAssistant`, muat percakapan terakhir/daftar riwayat saat panel dibuka, dan siapkan tombol "New chat" / reset.
3. Teruskan `conversationId` dari konteks chat ke `createRequest` (`RequestsPage.tsx`, `AssistantSidePanel.tsx`, `AssistantPage.tsx`) agar transkrip otomatis terlampir di JSM.
4. Pasang `AbortController` + guard epoch + reset saat `slug` atau `user.id` berubah di `AssistantSidePanel.tsx` & `AssistantPage.tsx`; hilangkan double-mount `{panelBody}` di `AssistantSidePanel.tsx` agar fokus input & auto-scroll desktop berfungsi normal; cegah duplikasi bubble saat retry & kirim pertanyaan spesifik bubble saat eskalasi.

---

### FE-03 Sinkronkan Status `assistantEnabled`, Error `403`/`429` & Validasi Panjang Chat

- **Status:** Selesai | **Prioritas:** Tinggi | **Estimasi:** 2 jam
- **Bagian:** Frontend Portal | **Terkait:** Q03
- **File Target:** `AssistantPage.tsx`, `PortalOverviewCards.tsx`, `PortalStageExplorer.tsx`, `HeaderInlineSearch.tsx`, `RequestsMasterDetailStage.tsx`, `ArticlePage.tsx`, `SearchPage.tsx`, `assistantApi.ts`, `en.json`, `id.json`
- **Selesai Bila:** Ketika `assistantEnabled = false`, semua tombol "Ask AI" tersembunyi dan `/portal/:slug/assistant` diblokir bersih; error `403` & variasi `429` menampilkan pesan spesifik (bukan gelembung kosong); pertanyaan <2 atau >1000 karakter tervalidasi di UI.

**Langkah Kerja:**
1. Baca `assistantEnabled` dari `usePortalSession()` di ke-6 komponen CTA "Ask AI" (`PortalOverviewCards`, `PortalStageExplorer`, `HeaderInlineSearch`, `RequestsMasterDetailStage`, `ArticlePage`, `SearchPage`) serta di `AssistantPage.tsx`.
2. Kembalikan `code` / `message` terstruktur di `assistantApi.ts` untuk `403 ASSISTANT_DISABLED` dan tiga kode `429` (`TENANT_DAILY_AI_LIMIT_EXCEEDED`, `GLOBAL_MONTHLY_AI_BUDGET_EXCEEDED`, `USER_HOURLY_AI_LIMIT_EXCEEDED`) tanpa merender bubble kosong.
3. Tambahkan validasi panjang pertanyaan `2..1000` karakter dan nonaktifkan submit ganda saat `submitting`.

---

### FE-04 Hidrasi Feedback Artikel, Empty State 404 & Perbaikan Related Guides / Kategori

- **Status:** Selesai | **Prioritas:** Tinggi | **Estimasi:** 2 jam
- **Bagian:** Frontend Portal | **Terkait:** Q03
- **File Target:** `articleApi.ts`, `ArticlePage.tsx`, `HomePage.tsx`, `PortalOverviewCards.tsx`, `backend_axentra/src/services/portal.service.js`
- **Selesai Bila:** Vote helpful/not helpful artikel bertahan setelah reload, artikel `404`/`403` menampilkan empty state "Guide unavailable" (bukan error merah), ID non-numerik ditangani aman, dan Related Guides / topik chart berfungsi wajar di mode nyata.

**Langkah Kerja:**
1. Di `articleApi.ts` & `ArticlePage.tsx`: pertahankan `res.feedback` dari `GET /articles/:id` untuk menghidrasi state `helpful`/`not_helpful`, encode `${articleId}` di `POST .../feedback`, dan tangkap `404`/`403` (serta ID non-numerik) sebagai `null` agar empty state 404 tampil.
2. Perbaiki query `getRelatedArticles` (jangan mencari `"Knowledge Base"` via FTS isi teks — pakai query daftar artikel terlihat di tenant atau judul/tag kata kunci), dan hilangkan pemotongan teks `"Knowledge Base"` → `"Knowledg"` di `PortalOverviewCards.tsx`.
3. Tambahkan guard unmount di `submitFeedback` dan fallback `orgFallback` pada `privateNote`.

---

### FE-05 Lengkapi Fitur Requests (Refresh/Sync, Status Terminal, `?ticket=`, `forceNew`, Validasi & `priority`/`orgName`)

- **Status:** Selesai | **Prioritas:** Tinggi | **Estimasi:** 2 jam
- **Bagian:** Frontend + Backend | **Terkait:** Q03
- **File Target:** `RequestsPage.tsx`, `RequestsMasterDetailStage.tsx`, `PortalStageExplorer.tsx`, `portalHelpers.ts`, `requestsApi.ts`, `backend_axentra/src/db/migrations/*`, `jsmRequest.service.js`, `portal.service.js`
- **Selesai Bila:** Tersedia tombol Refresh/Sync tiket JSM, status terminal (`Done`, `Canceled`, `Closed`, `Completed`, `Selesai`, `Ditutup`, `Pending`) terfilter & tampil terlokalisasi konsisten, `?ticket=` dan `/requests/new` selalu tersinkron, serta `priority`/`orgName` tersimpan & tampil sesuai pilihan user.

**Langkah Kerja:**
1. Tambahkan tombol Refresh di `RequestsPage.tsx` untuk memanggil `GET /requests` ulang (memicu sync status JSM di backend).
2. Sinkronkan `useEffect` di `RequestsPage.tsx` terhadap perubahan `searchParams.get('ticket')` dan prop `forceNew`; perbaiki tombol tutup form dari `"Reset"` menjadi `"Cancel"/"Batal"`; tambah validasi `summary` (3..200) & `details` (max 4000) dan kunci chip priority saat `submitting`.
3. Samakan klasifikasi `isRequestOpen` & `getRequestStatusBadge` di `portalHelpers.ts` dengan daftar status terminal backend (`jsmRequest.service.js`), dan pakai `formatRequestStatus` di `PortalStageExplorer.tsx` & `HeaderInlineSearch.tsx`.
4. (Opsional DB) Tambah kolom `priority` dan `org_name` pada tabel `requests` dan kembalikan di `GET /requests` & `GET /home`.

---

### FE-06 Konfigurasi Deploy (`.env.production`, `.env.real`, `apiFetch` `204`) & Code-Splitting Bundle `604 kB`

- **Status:** Selesai | **Prioritas:** Sedang | **Estimasi:** 2 jam
- **Bagian:** Frontend Infra | **Terkait:** Q03
- **File Target:** `.env.production`, `.env.real`, `.env.example`, `vite.config.ts`, `routes.tsx`, `apiClient.ts`, `docs/API_CONTRACT.md`
- **Selesai Bila:** Script `dev:real`/`build:real` benar-benar menonaktifkan mock, Vercel build otomatis memakai `/api` (first-party cookie), `apiFetch` aman terhadap `204 No Content`, dan bundle utama < 500 kB tanpa chunk warning.

**Langkah Kerja:**
1. Tambahkan `.env.real` dan `.env.production` (`VITE_API_BASE_URL=/api`, `VITE_USE_MOCK=false`, `VITE_USE_REAL_AUTH_EMAIL=true`) serta perbarui `.env.example`.
2. Di `apiClient.ts`: tangani status `204` tanpa memanggil `response.json()`, dan jangan kirim header `Content-Type: application/json` pada `GET`/`HEAD` tanpa body.
3. Tambahkan `React.lazy` + `Suspense` pada `routes.tsx` dan/atau `manualChunks` (`react`, `motion`, `i18next`) di `vite.config.ts`; pisahkan import mock agar tidak ter-bundle di production; dokumentasikan `GET /portal/:slug/public-info` di `docs/API_CONTRACT.md`.

---

### FE-07 Persistensi Bahasa (`preferredLanguage`), Teks Hardcoded EN, Validasi Email Linear & Countdown `429`

- **Status:** Selesai | **Prioritas:** Sedang | **Estimasi:** 2 jam
- **Bagian:** Frontend + Backend | **Terkait:** Q03
- **File Target:** `i18n/index.ts`, `PortalTenantGuard.tsx`, `ProfilePage.tsx`, `LoginPage.tsx`, `InvalidLinkPage.tsx`, `PortalShell.tsx`, `ArticlePage.tsx`, `portalHelpers.ts`, `en.json`, `id.json`
- **Selesai Bila:** Bahasa tenant tidak menimpa preferensi user di `localStorage`, perubahan bahasa di profil tersimpan ke DB (jika endpoint `PATCH /me` ditambahkan), seluruh teks UI mengikuti bahasa ID/EN 100%, validasi email bebas ReDoS, dan countdown `429` berjalan normal di Login & InvalidLink.

**Langkah Kerja:**
1. Pisahkan penerapan bahasa programatis (`applyLanguageWithoutSaving`) dari pilihan manual user (`localStorage`) agar `me.user.preferredLanguage` tetap menang di sesi baru.
2. Terjemahkan string hardcoded EN di `LoginPage.tsx` (kartu kiri + fallback error), `InvalidLinkPage.tsx`, `PortalShell.tsx` (`orgs`), `ArticlePage.tsx` (`Question about:`), `Spinner` props, dan `portalHelpers.ts` (`Support Portal` fallback). Hapus dev slug `site-e34dce86d6` dari placeholder i18n dan ganti hardcoded org color `'alfa'|'beta'|'gamma'` menjadi warna deterministik berbasis hash org code.
3. Ganti `SIMPLE_EMAIL_REGEX` (`S5852`) di `LoginPage.tsx` & `InvalidLinkPage.tsx` serta `/\/+$/` di `apiClient.ts` dengan helper linear `O(n)`.
4. Perbaiki timer countdown `429` di `LoginPage.tsx` (termasuk trim email saat Resend & hilangkan alert ganda) dan tambahkan penanganan `429` di `InvalidLinkPage.tsx`.

---

### FE-08 Poles UX, Aksesibilitas & Pembersihan Kode Mati (`frontend_axentra`)

- **Status:** Selesai | **Prioritas:** Rendah | **Estimasi:** 1 jam
- **Bagian:** Frontend Portal | **Terkait:** Q03
- **File Target:** `LandingPage.tsx`, `HeaderInlineSearch.tsx`, `PortalOverviewCards.tsx`, `PortalStageExplorer.tsx`, `PortalNotFoundPage.tsx`, `RequestSuccessPage.tsx`, `RequestsMasterDetailStage.tsx`, `fixtures.ts`
- **Selesai Bila:** `LandingPage` menerima paste URL lengkap `/portal/...`, Quick Search menjaga hasil panduan meski `/requests` gagal dan ber-label aksesibilitas benar, KPI overview akurat tanpa angka sintetis, dan tidak ada HTML nested button / kode mati tersisa.

**Langkah Kerja:**
1. Di `LandingPage.tsx`: izinkan input berupa URL penuh (`https://.../portal/<slug>`) dan ekstrak slug secara aman.
2. Di `HeaderInlineSearch.tsx`: gunakan `Promise.allSettled`, perbaiki `aria-label` tombol tutup (`Close search`), dan kembalikan fokus ke trigger desktop saat ditutup.
3. Di `PortalOverviewCards.tsx` & `PortalStageExplorer.tsx`: perbaiki hitungan jumlah topik sebelum `.slice(0, 6)`, tampilkan sparkline dari data nyata (bukan angka sintetis), tampilkan indikator bila panduan >5 di Stage Explorer, dan tampilkan nama semua org untuk user multi-org.
4. Perbaiki `<Link><Button>` di `PortalNotFoundPage.tsx`, missing heading ID di `RequestsMasterDetailStage.tsx`, spasi ganda di `RequestSuccessPage.tsx`, konsistensi `encodeURIComponent(slug)`, dan hapus kode mati (`mockArticlesAlfa`, cabang `mode="home"`, serta rute yatim `AssistantPage` atau tautkan dari menu).

---

### FE-09 Workspace Rule & Handler Peringatan Ramah Pengguna (FE + BE) Tanpa Istilah Kode

- **Status:** Selesai | **Prioritas:** Sedang | **Estimasi:** 2 jam
- **Bagian:** Frontend + Backend | **Terkait:** Q03
- **File Target:** `.agents/rules/friendly-errors.md` (workspace rule), `frontend_axentra/src/utils/friendlyError.ts`, `frontend_axentra/src/services/apiClient.ts`, `frontend_axentra/src/i18n/locales/{en,id}.json`, `backend_axentra/src/middleware/errorHandler.js`, `backend_axentra/src/routes/portal.routes.js`
- **Selesai Bila:** Workspace rule aktif untuk FE & BE, seluruh peringatan/error di UI dipetakan ke bahasa sehari-hari (ID/EN) tanpa istilah teknis/kode (`Request failed (500)`, kode enum mesin, nama field Zod, stack trace, atau error SQL), dan detail teknis hanya dicatat pada server logger.

**Langkah Kerja:**
1. Buat workspace rule agar setiap perubahan FE & BE wajib memakai pesan ramah pengguna tanpa istilah teknis/kode di UI.
2. Buat helper pemetaan error terpusat di frontend (`getFriendlyErrorMessage(err, t)`) berbasis `err.code` / `err.status` untuk `LoginPage`, `InvalidLinkPage`, `RequestsPage`, `AssistantSidePanel`, `AssistantPage`, `HomePage`, `SearchPage`, dan `ArticlePage`.
3. Audit `errorHandler.js` dan seluruh route portal backend agar detail teknis hanya masuk `logger.error`, sementara respons JSON selalu mengembalikan `code` mesin yang konsisten dan pesan aman.

---

## 4. Task Audit Forge Admin Console (`FG-01` s/d `FG-07` — 1 Selesai, 6 Dalam Proses)

> Dihasilkan dari review dual-agent Impeccable (`17/40` Heuristik / `8/20` Audit Teknis — Poor), audit **Web Interface Guidelines**, kepatuhan [friendly-errors.md](file:///d:/Project/axentra/.agents/rules/friendly-errors.md), dan **CodeRabbit CLI** (`0` temuan terkonfirmasi, `1` `unverified_finding` pada `manifest.yml:33` yang sudah terverifikasi ada di `dist/Axentra.svg`) terhadap [forge_axentra](file:///d:/Project/axentra/forge_axentra) pada **18 Desember 2026**.  
> **Urutan Prioritas Pengerjaan:** **`FG-01` → `FG-02` → `FG-03` → `FG-04` → `FG-05` → `FG-06` → `FG-07`** (mulai dari bug fungsional P0 & keamanan, lalu keandalan sync & bundle P1, kemudian konsistensi visual P1, layout P2, dan polish A11y/WIG P3).

### FG-01 Perbaiki Kegagalan Async Senyap (Infinite Skeleton), Friendly Errors & Validasi Form Wizard

- **Status:** Selesai | **Prioritas:** Kritis (Urutan #1 — P0) | **Estimasi:** 3 jam
- **Bagian:** Forge Admin + Backend | **Terkait:** Q03
- **File Target:** `forge_axentra/static/admin-ui/src/features/settings/SettingsSection.tsx`, `forge_axentra/static/admin-ui/src/features/kb/KnowledgeBasePage.tsx`, `forge_axentra/static/admin-ui/src/features/audience/AudiencePage.tsx`, `forge_axentra/static/admin-ui/src/features/wizard/WizardSection.tsx`, `forge_axentra/static/admin-ui/src/features/overview/OverviewPage.tsx`, `forge_axentra/static/admin-ui/src/features/settings/ActivityPanel.tsx`, `forge_axentra/static/admin-ui/src/services/forgeRemote.ts`, `forge_axentra/static/admin-ui/src/App.tsx`, `forge_axentra/src/index.js`
- **Selesai Bila:** Tidak ada `useEffect` fetch yang tanpa `.catch()` atau terjebak skeleton selamanya, tidak ada `err.message`/kode HTTP/jargon infra yang bocor ke UI Forge Admin, dan error validasi form Wizard menempel di field yang tepat.

**Langkah Kerja:**
1. Tambahkan `.catch()` + banner error dengan tombol retry pada 4 fetch yang belum tertangani: `SettingsSection.tsx:30-43` (cegah infinite `<SkeletonList />` saat `settings === null`), `KnowledgeBasePage.tsx:67-82`, `AudiencePage.tsx:95-132`, serta `AudiencePage.tsx:151-169` (sekaligus masukkan `activeOrgCodes` ke dependency array).
2. Tambahkan unmount / stale-request guard pada `App.tsx:28-51` dan `OverviewPage.tsx:58-84`.
3. Buat mapper `getFriendlyErrorMessage` terpusat untuk `forge_axentra` sesuai [friendly-errors.md](file:///d:/Project/axentra/.agents/rules/friendly-errors.md): petakan status/kode tanpa menampilkan `err.message` mentah di `App.tsx:38-42, 70-74, 156-162`, `OverviewPage.tsx:74-76`, `AudiencePage.tsx:191`, `SettingsSection.tsx:61, 79, 96, 112`, `WizardSection.tsx:87, 122`, `ActivityPanel.tsx:109` (`run.errorMessage`), dan `forgeRemote.ts:74, 77, 121` (hapus `Forge remote ... failed (500)`, `Render free tier`, `FORGE_APP_ID`, dan `is_demo = true`). Di `forge_axentra/src/index.js:33`, jangan kirim `err.message` mentah pada respons JSON `502` webtrigger.
4. Di `WizardSection.tsx`: pisahkan state `titleError` dari `slugError` (`:96-99`) agar error judul kosong muncul di bawah `#portal-title`, reset `confirmedRisk` & `errorMessage` saat pindah step (`:41, 43`), dan tampilkan teks fallback yang jelas (bukan `<dd>` kosong di `:422-424`) bila JSM dilewati.
5. Di `SettingsSection.tsx:52, 218`: cegah input `0`/kosong pada batas AI harian diam-diam tersimpan sebagai `200`—tampilkan validasi inline yang jelas.

---

### FG-02 Perbaiki Simulasi Keamanan, Isolasi Client-Side, Hitungan `hidden_unmatched` & Auth Webtrigger

- **Status:** Dalam Proses | **Prioritas:** Kritis (Urutan #2 — P0) | **Estimasi:** 2 jam
- **Bagian:** Forge Admin + Backend | **Terkait:** Q03
- **File Target:** `forge_axentra/static/admin-ui/src/features/audience/AudiencePage.tsx`, `forge_axentra/static/admin-ui/src/components/PreviewModeBanner.tsx`, `forge_axentra/static/admin-ui/src/features/kb/KnowledgeBasePage.tsx`, `forge_axentra/static/admin-ui/src/features/overview/OverviewPage.tsx`, `forge_axentra/static/admin-ui/src/features/overview/ActionQueueCard.tsx`, `forge_axentra/manifest.yml`, `forge_axentra/src/index.js`
- **Selesai Bila:** Uji isolasi/preview tidak pernah memberi hasil *false positive*, label artikel multi-org akurat, hitungan `Visible + Hidden = Total` di KB konsisten, tautan eksternal aman, dan webtrigger `kb-sync-now` terproteksi.

**Langkah Kerja:**
1. Di `AudiencePage.tsx:630-668`: hubungkan `"Simulate leak test (404)"` ke verifikasi endpoint server nyata, atau beri label jujur bahwa ini simulasi berbasis data sync terakhir (selaraskan juga klaim di `PreviewModeBanner.tsx:16`).
2. Di `AudiencePage.tsx:658-663`: saat menekan `"Open full preview"`, wajib isi `testUrl` ke `/portal/${effectiveSlug}/articles/${blockedForInspected[0].id}` agar tidak mengarah ke artikel yang diizinkan (`200 OK — Accessible`).
3. Di `AudiencePage.tsx:249-267`: tambahkan guard saat `testUrl` kosong maupun saat `activeOrgCodes` kosong pada mode `Client user` (jangan fallback diam-diam ke `aud-all`), dan perbaiki empty-state `No visible articles for ""` saat `query` kosong (`:954`).
4. Di `AudiencePage.tsx:699, 964`: bedakan badge artikel multi-org menjadi `"Shared (N orgs)"` bukan `"Exclusive"`, serta render badge organisasi terpisah (bukan satu string `aud-org-alfa, beta`).
5. Perbaiki penghitungan `hidden_unmatched`: masukkan ke total `Hidden (default deny)` dan tambahkan filter pill `Unmatched` di `KnowledgeBasePage.tsx:169, 218-221`; pisahkan dari segmen `unlabeled` di `OverviewPage.tsx:97`; hindari *double-count* artikel unmatched berlabel yatim di `ActionQueueCard.tsx:29`.
6. Di `forge_axentra/manifest.yml:22-24` & `forge_axentra/src/index.js:8`: tambahkan validasi shared secret/header pada webtrigger `kb-sync-now` dan validasi protokol `https:` sebelum mengikat `article.confluenceUrl` / `createArticleUrl` ke `href`.

---

### FG-03 Perbaiki Refresh Data Pasca-Sync, Race Condition `PUT /orgs`, Konfirmasi Aman Forge & Retry `POST`

- **Status:** Dalam Proses | **Prioritas:** Tinggi (Urutan #3 — P1) | **Estimasi:** 2 jam
- **Bagian:** Forge Admin UI | **Terkait:** Q03
- **File Target:** `forge_axentra/static/admin-ui/src/App.tsx`, `forge_axentra/static/admin-ui/src/features/overview/ReadinessDock.tsx`, `forge_axentra/static/admin-ui/src/features/audience/AudiencePage.tsx`, `forge_axentra/static/admin-ui/src/features/settings/SettingsSection.tsx`, `forge_axentra/static/admin-ui/src/features/wizard/WizardSection.tsx`, `forge_axentra/static/admin-ui/src/services/forgeRemote.ts`
- **Selesai Bila:** Klik `Sync now` otomatis menyegarkan data seluruh tab, tidak ada race condition saat rename kode org, seluruh aksi berisiko memakai inline confirmation bar yang aman di dalam iframe Forge, dan `POST` non-idempotent tidak di-retry otomatis.

**Langkah Kerja:**
1. Tambahkan counter `syncVersion` dari `App.tsx:53-78` ke `OverviewPage`, `KnowledgeBasePage`, `AudiencePage`, dan `ActivityPanel` agar data langsung ter-refresh setelah `Sync now` berhasil; bagikan state `syncing` tunggal ke `SettingsSection.tsx:24` agar tidak terjadi double-sync.
2. Perbaiki kondisi `disabled` tombol Sync di `ReadinessDock.tsx:158` (periksa ID step atau prop `syncing`, bukan `step.actionLabel === 'Sync now'` yang sudah berubah menjadi `'Syncing…'`).
3. Di `AudiencePage.tsx:181-184, 591-599`: jalankan `await updateAdminOrgCode(...)` terlebih dahulu sebelum memanggil `fetchAdminArticles()` (hapus paralel `Promise.all`), dan tampilkan konfirmasi inline beserta jumlah halaman terdampak sebelum mengubah kode organisasi.
4. Ganti modal `fixed inset-0` di `SettingsSection.tsx:296-327` (yang rawan terpotong di luar layar iframe Forge dan tanpa `Escape`/focus trap) serta kotak konfirmasi merah di `WizardSection.tsx:48-77` menjadi satu pola **inline amber confirmation bar** yang konsisten (termasuk konfirmasi saat mengganti proyek JSM).
5. Di `forgeRemote.ts:115, 123`: batasi retry otomatis hanya untuk method idempotent (`GET`/`HEAD`) — jangan retry `POST` (`/forge/sync`, `/forge/admin/demo/load`, `/forge/admin/demo/clear`) pada `502`/`503`/`504`.
6. Tambahkan indikator *unsaved changes* pada toggle `AI assistant` di `SettingsSection.tsx:169-186`, tampilkan informasi auto-sync per jam (`manifest.yml:18-21`), dan sertakan tanggal lengkap (bukan jam saja) pada `ReadinessDock.tsx:171`.

---

### FG-04 Hapus Mock/Dev URL dari Bundle Produksi, Perbaiki Grafik Fallback & Optimalkan Performa

- **Status:** Dalam Proses | **Prioritas:** Tinggi (Urutan #4 — P1) | **Estimasi:** 2 jam
- **Bagian:** Forge Admin + Infra | **Terkait:** Q03
- **File Target:** `forge_axentra/static/admin-ui/src/services/forgeRemote.ts`, `forge_axentra/static/admin-ui/src/services/mockAdminApi.ts`, `forge_axentra/static/admin-ui/src/features/overview/PortalActivityChart.tsx`, `forge_axentra/static/admin-ui/src/features/overview/OverviewPage.tsx`, `forge_axentra/static/admin-ui/src/features/overview/ReadinessDock.tsx`, `forge_axentra/static/admin-ui/src/features/audience/AudiencePage.tsx`, `forge_axentra/static/admin-ui/vite.config.ts`, `forge_axentra/static/admin-ui/src/App.tsx`, `forge_axentra/static/admin-ui/public/Axentra.svg`
- **Selesai Bila:** Bundle produksi tidak lagi memuat `mockAdminApi.ts` atau string `"Nusa Support Portal"` / `"agungnugrohodev.atlassian.net"`, grafik Overview tidak memalsukan data saat kosong, pencarian preview ter-debounce, bundle terpecah rapi, dan `Axentra.svg` bersih dari `<style>` CorelDRAW.

**Langkah Kerja:**
1. Di `forgeRemote.ts:14-28`: ubah import `mockAdminApi.ts` (`18.9 KB`) menjadi dynamic import di balik flag `import.meta.env.DEV || FORCE_MOCK`; verifikasi hasil `dist/assets/*.js` bebas URL dev hardcoded (`mockAdminApi.ts:258, 433, 446, 456, 466`).
2. Di `mockAdminApi.ts:289`: pastikan `mockGetOrgs()` mengembalikan `MOCK_PREVIEW_USERS` (`:345`) agar preview `Client user` berfungsi di mode mock, dan tampilkan banner indikator mode mock secara konsisten di seluruh tab saat mode mock aktif.
3. Di `PortalActivityChart.tsx:21-57, 141-242`: hapus `FALLBACK_WEIGHTS` (tampilkan empty state jujur bila `dailyActivity` kosong), tambah label sumbu Y, hindari clamping nilai `0` ke `6%` / `20%` (`ReadinessDock.tsx:227`, `OverviewPage.tsx:257`) dan overflow `>100%` (`:202, 210`), perbaiki label `"Thu (Thu)"` & format tanggal ISO mentah (`:142`), pakai key `point.date` (`:183`), sinkronkan `selectedIndex` saat `stats` berubah, dan jangan timpa hari yang sedang dipilih saat `onMouseEnter`.
4. Tambahkan debounce ~300ms pada pencarian preview `AudiencePage.tsx:151-169`, pecah bundle utama `346.6 KB` memakai `React.lazy` per tab di `App.tsx` + `manualChunks` di `vite.config.ts`, dan optimalkan `public/Axentra.svg` (hapus metadata/DOCTYPE CorelDRAW, ubah `width="254mm"` ke pixel/viewBox rapi, dan ganti `<style><![CDATA[...]]></style>` menjadi atribut `fill` langsung agar aman di bawah CSP Forge).

---

### FG-05 Standarisasi Sistem Visual, Fix `html { font-size: 14px }`, Kontras WCAG & Dark Mode Confluence

- **Status:** Dalam Proses | **Prioritas:** Tinggi (Urutan #5 — P1) | **Estimasi:** 3 jam
- **Bagian:** Forge Admin UI | **Terkait:** Q03
- **File Target:** `forge_axentra/static/admin-ui/src/index.css`, `forge_axentra/static/admin-ui/index.html`, `forge_axentra/static/admin-ui/src/App.tsx`, `forge_axentra/static/admin-ui/src/components/ui/AudienceBadge.tsx`, `forge_axentra/static/admin-ui/src/components/ui/PageHeroBanner.tsx`, `forge_axentra/static/admin-ui/src/features/overview/OverviewPage.tsx`, `forge_axentra/static/admin-ui/src/features/overview/ActionQueueCard.tsx`, `forge_axentra/static/admin-ui/src/features/overview/ReadinessDock.tsx`, `forge_axentra/static/admin-ui/src/features/overview/PortalActivityChart.tsx`, `forge_axentra/static/admin-ui/src/features/kb/KnowledgeBasePage.tsx`, `forge_axentra/static/admin-ui/src/features/audience/AudiencePage.tsx`, `forge_axentra/static/admin-ui/src/features/settings/SettingsSection.tsx`, `forge_axentra/static/admin-ui/src/features/settings/ActivityPanel.tsx`
- **Selesai Bila:** Ukuran font `rem` kembali normal (`16px` root), seluruh warna memakai token terstandar (tanpa 676 hex hardcoded), seluruh pasangan teks & ikon memenuhi WCAG AA (`>= 4.5:1` / `>= 3.0:1`), warna semantik badge konsisten di semua tab, dan Admin Console mendukung Confluence Dark Mode via `@forge/bridge` `view.theme.enable()`.

**Langkah Kerja:**
1. Di `index.css:25`: kembalikan `html { font-size: 16px }` dan tetapkan ukuran body eksplisit `14px` agar `text-xs` tidak menyusut ke `10.5px`; samakan background `index.html:9` ke `#F7F8F9` untuk mencegah *white flash* saat mount.
2. Konsolidasikan token warna di `index.css` `@theme` & CSS variables, ganti seluruh hex hardcoded (`676` kemunculan / `43` warna unik), hilangkan `#37C9D0` yang bocor dari `frontend_axentra`, selaraskan identitas (Atlassian-native atau aksen konsisten dari `#051B3E`/`#06BBD6` logo Axentra), dan integrasikan `view.theme.enable()` (`@forge/bridge`) beserta varian tema gelap.
3. Seragamkan radius permukaan menjadi maksimal 2 level (`6px` kartu, `4px` kontrol — pangkas dari 10 variasi saat ini) serta seragamkan header antar tab (hapus `PageHeroBanner` SVG dekoratif yang memakan ~260px tinggi iframe).
4. Samakan warna semantik badge: `All clients` = `success` hijau (`#216E4E` di `#DCFFF1`) pada `OverviewPage.tsx:392`, `AudienceBadge.tsx`, dan `AudiencePage.tsx:965` (`resolveLabelTone`); samakan warna KPI & bar JSM (`OverviewPage.tsx:237` vs `PortalActivityChart.tsx:222`).
5. Perbaiki kontras gagal WCAG: ganti teks `#1F845A` → `#216E4E` (`5.76:1`) pada `OverviewPage.tsx:237`, `ActionQueueCard.tsx:71`, dan `ReadinessDock.tsx:272`; naikkan kontras elemen non-teks `< 3.0:1` (`IconMinus` di `KnowledgeBasePage.tsx:434`, track switch & border input `#DFE1E6`, ring checklist `#C1C7D0`, bar grafik `#CCE0FF`/`#F59E0B`, segmen unlabeled `#CF9F02`, dan warning bar `ActivityPanel.tsx:28`).

---

### FG-06 Perbaiki Navigasi Deep-Link, Skalabilitas Matrix/Overview & Responsivitas Iframe Confluence

- **Status:** Dalam Proses | **Prioritas:** Sedang (Urutan #6 — P2) | **Estimasi:** 2 jam
- **Bagian:** Forge Admin UI | **Terkait:** Q03
- **File Target:** `forge_axentra/static/admin-ui/src/App.tsx`, `forge_axentra/static/admin-ui/src/features/overview/OverviewPage.tsx`, `forge_axentra/static/admin-ui/src/features/overview/ReadinessDock.tsx`, `forge_axentra/static/admin-ui/src/features/overview/ActionQueueCard.tsx`, `forge_axentra/static/admin-ui/src/features/overview/PortalActivityChart.tsx`, `forge_axentra/static/admin-ui/src/features/kb/KnowledgeBasePage.tsx`, `forge_axentra/static/admin-ui/src/features/audience/AudiencePage.tsx`, `forge_axentra/static/admin-ui/src/features/wizard/WizardSection.tsx`, `forge_axentra/static/admin-ui/src/components/ui/PageHeroBanner.tsx`
- **Selesai Bila:** Semua tautan lintas-tab mendarat di sub-tab/filter yang tepat, daftar Overview tidak memanjang tanpa batas, KB Access Matrix punya sticky header/kolom, tidak ada duplikasi kontrol di Overview, dan layout tetap rapi di lebar iframe Confluence laptop (`~900–1100px`) maupun mobile.

**Langkah Kerja:**
1. Perluas `onNavigate(tab, options?)` di `App.tsx` agar `Preview as client` (`OverviewPage.tsx:145`) membuka sub-tab `preview`, `View all in Knowledge base` (`ActionQueueCard.tsx:244`) langsung membuka `Unanswered client questions`, dan `Review` (`ReadinessDock.tsx:78`) membuka filter `unlabeled`; simpan tab sebelumnya agar tombol `Settings` (`App.tsx:103`) kembali ke tab asal, bukan selalu ke `overview`.
2. Pangkas duplikasi kontrol di Overview (`Sync now` 2–3× → 1, `Settings` 2× → 1, `/portal/{slug}` 2× → 1, `Default-Deny` 3× → 1) dan ciutkan `ReadinessDock` ketika progress 100% menjadi status bar ringkas.
3. Perbaiki aksi Copy portal URL di `ReadinessDock.tsx:89-93` agar menyalin URL penuh (`https://...`), bukan path relatif `/portal/{slug}`.
4. Batasi panjang daftar inline `ActionQueueCard.tsx:140` dan `ReadinessDock.tsx:205` ke maksimal 5 item + tautan `"View all"`; tambahkan `sticky left-0` dan `sticky top-0` di KB Access Matrix (`KnowledgeBasePage.tsx:368-460`); scroll otomatis ke `Scope inspector` saat klik `Inspect` (`AudiencePage.tsx:581`).
5. Buka tautan Confluence eksternal memakai `@forge/bridge` `router.open()` (atau konsisten `rel="noopener noreferrer"` pada `ActionQueueCard.tsx:161, 232`); tambahkan `min-w-0` pada flex/grid children (`AudiencePage.tsx:672, 710, 959`, `KnowledgeBasePage.tsx:143`, `PageHeroBanner.tsx:77`, `WizardSection.tsx:414, 420, 426`), `overflow-x-auto` pada `<nav>` (`App.tsx:115`) & chart (`PortalActivityChart.tsx:172`), `truncate` pada `/portal/{slug}` (`App.tsx:96`), serta ubah breakpoint 12-kolom `OverviewPage.tsx:327` dari `xl:` ke `lg:`.

---

### FG-07 Kepatuhan Web Interface Guidelines, A11y Lanjutan, Copy & Pembersihan Kode

- **Status:** Dalam Proses | **Prioritas:** Rendah (Urutan #7 — P3) | **Estimasi:** 2 jam
- **Bagian:** Forge Admin UI | **Terkait:** Q03
- **File Target:** `forge_axentra/static/admin-ui/src/components/ui/Icons.tsx`, `forge_axentra/static/admin-ui/src/App.tsx`, `forge_axentra/static/admin-ui/src/index.css`, `forge_axentra/static/admin-ui/src/features/overview/{OverviewPage,ActionQueueCard,ReadinessDock,PortalActivityChart}.tsx`, `forge_axentra/static/admin-ui/src/features/kb/KnowledgeBasePage.tsx`, `forge_axentra/static/admin-ui/src/features/audience/AudiencePage.tsx`, `forge_axentra/static/admin-ui/src/features/settings/{SettingsSection,ActivityPanel}.tsx`, `forge_axentra/static/admin-ui/src/features/wizard/WizardSection.tsx`, `forge_axentra/static/admin-ui/tsconfig.json`, `forge_axentra/static/admin-ui/package.json`, `forge_axentra/manifest.yml`
- **Selesai Bila:** Seluruh checklist Web Interface Guidelines terpenuhi (keyboard, ARIA, touch target WCAG 2.5.8 `>= 24px`, `tabular-nums`, form attributes, no `transition-all`), copy konsisten tanpa istilah mock/Indonesia nyasar, dan kode bersih dari dead code.

**Langkah Kerja:**
1. **A11y & Keyboard:** Ubah `BrandMark` `alt="Axentra"` → `alt=""` (`Icons.tsx:31`); lengkapi `role="tablist"` (`aria-controls`, roving `tabIndex`, `role="tabpanel"`, navigasi panah Kiri/Kanan/Home/End) pada `ActionQueueCard.tsx:50` & `AudiencePage.tsx:270`; tambah `role="group"`/`aria-label`/`aria-pressed` pada toggle (`AudiencePage.tsx:769, 842`), `aria-expanded` pada disclosure (`KnowledgeBasePage.tsx:472`, `AudiencePage.tsx:623`), `aria-live="polite"` pada pembacaan chart & hasil URL check, serta `role="progressbar"` pada bar cakupan (`OverviewPage.tsx:283`); tambah `tabIndex` & `onKeyDown` pada `<tr>` (`AudiencePage.tsx:480`); pasang ring `focus-visible` di 20+ tombol/link (termasuk `AudiencePage.tsx:528` & `group-focus-visible:opacity-100` di `OverviewPage.tsx:279`); rapikan hierarki heading (`AudiencePage.tsx:995`, `ReadinessDock.tsx:107, 192, 251`, `ActivityPanel.tsx:72, 94`, `<h1>` saat loading di `App.tsx:141`).
2. **Touch Target WCAG 2.5.8 (`>= 24×24px`):** Naikkan ukuran hit-area switch (`SettingsSection.tsx:177`), tombol pill (`AudiencePage.tsx:886, 943`), tab/filter (`ActionQueueCard.tsx:60, 83`, `PortalActivityChart.tsx:124`), dan tautan aksi; tambahkan `touch-action: manipulation` di `index.css:20`.
3. **Form Attributes & Content Handling:** Lengkapi `name`, `autoComplete="off"`, `spellCheck={false}`, `inputMode="numeric"`, `aria-describedby`, dan indikator required pada 13+ input/select; tambahkan `tabular-nums` pada 12 counter/timestamp; ganti 6 `transition-all` dengan `transform: scaleX()/scaleY()` atau properti spesifik; format seluruh tanggal via `Intl.DateTimeFormat`; pakai curly quotes `“ ”`; hapus `'gudang'` di `QUICK_QUERIES` (`AudiencePage.tsx:46`), seragamkan nama app (`Axentra Admin`), hapus regex `/^PT\s+/i` (`OverviewPage.tsx:318`, `ReadinessDock.tsx:207`), dan tambah panduan mencari numeric Space ID + aturan prioritas `aud-internal`.
4. **Hygiene & Maintainability:** Hapus import/komponen tak terpakai (`IconLock` di `KnowledgeBasePage.tsx:15`, `IconHelpCircle`/`IconBarChart`/`IconDatabase`/`IconTrash` di `Icons.tsx`); ekstraksi helper `canOrgReadArticle` yang terduplikasi di 3 file; pecah `AudiencePage.tsx` (`1.019` LOC) menjadi sub-komponen terpisah; aktifkan `noUnusedLocals`/`noUnusedParameters` di `tsconfig.json`; rapikan skrip `package.json`; terjemahkan komentar bahasa Indonesia di `manifest.yml:1`; dan sinkronkan tab/filter aktif ke URL hash.

---
