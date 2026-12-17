# Daftar Task Axentra — Agung Nugroho

> Disinkronkan dari Notion workspace **A2Flow’s Space** ([Database Axentra](https://app.notion.com/p/42b9281641a980fd9bc7e006f692963c?v=4e27b39826314e959dade680df073497)) dan hasil audit mendalam `frontend_axentra` pada **17 Desember 2026**.
> Mencakup seluruh task aktif milik **Agung Nugroho** yang berstatus **Dalam Proses**, **Belum mulai**, serta backlog perbaikan hasil audit (`FE-01` s/d `FE-09`, terkait `Q03`).

## Ringkasan

| Kategori | Jumlah Task | Total Estimasi |
|---|---:|---:|
| **Dalam Proses** | 2 | 12 jam |
| **Belum mulai (Notion)** | 3 | 7 jam |
| **Audit Frontend (`FE-01` s/d `FE-09` — 1 Belum Mulai, 8 Selesai)** | 1 | 2 jam |
| **Total Aktif** | **6** | **21 jam** |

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
| [ ] | **FE-09** Workspace Rule & Handler Peringatan Ramah Pengguna (FE + BE) Tanpa Istilah Kode | Belum mulai | Sedang | Frontend + Backend | 2026-12-19 -> 2026-12-19 | 2 j |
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

## 3. Task Audit Frontend Portal (`FE-01` s/d `FE-09` — 8 Selesai, 1 Belum Mulai)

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

- **Status:** Belum mulai | **Prioritas:** Sedang | **Estimasi:** 2 jam
- **Bagian:** Frontend + Backend | **Terkait:** Q03
- **File Target:** `.agents/rules/friendly-errors.md` (workspace rule), `frontend_axentra/src/utils/friendlyError.ts`, `frontend_axentra/src/services/apiClient.ts`, `frontend_axentra/src/i18n/locales/{en,id}.json`, `backend_axentra/src/middleware/errorHandler.js`, `backend_axentra/src/routes/portal.routes.js`
- **Selesai Bila:** Workspace rule aktif untuk FE & BE, seluruh peringatan/error di UI dipetakan ke bahasa sehari-hari (ID/EN) tanpa istilah teknis/kode (`Request failed (500)`, kode enum mesin, nama field Zod, stack trace, atau error SQL), dan detail teknis hanya dicatat pada server logger.

**Langkah Kerja:**
1. Buat workspace rule agar setiap perubahan FE & BE wajib memakai pesan ramah pengguna tanpa istilah teknis/kode di UI.
2. Buat helper pemetaan error terpusat di frontend (`getFriendlyErrorMessage(err, t)`) berbasis `err.code` / `err.status` untuk `LoginPage`, `InvalidLinkPage`, `RequestsPage`, `AssistantSidePanel`, `AssistantPage`, `HomePage`, `SearchPage`, dan `ArticlePage`.
3. Audit `errorHandler.js` dan seluruh route portal backend agar detail teknis hanya masuk `logger.error`, sementara respons JSON selalu mengembalikan `code` mesin yang konsisten dan pesan aman.

---
