# Axentra — UI Redesign Plan & Priority Backlog

> **Status: Selesai (Arsip Spesifikasi)** — Seluruh task redesign (`R01`–`R08`) telah diimplementasikan pada `frontend_axentra/` dan `forge_axentra/static/admin-ui/`. Dokumen ini dipertahankan sebagai arsip spesifikasi visual *The Scope Window*.
>
> Disusun berdasarkan **Figma Axentra (`Axentra / Design system` — *The Scope Window*, 42 frame Desktop & Mobile)**, dikombinasikan dengan standar **`ui-styling`** (Tailwind CSS v4 `@theme` + komponen primitif aksesibel) dan **`impeccable`** (*Operate & Read Mode* — presisi, konsistensi, kontras, dan state lengkap).

---

## 1. Arah Visual & Design Tokens ("The Scope Window")

**Prinsip Inti (dari Figma `19:2228`):**
> *"Brackets frame organization-only knowledge. General articles stay open. Audience is always written out."*

### Palet Warna Resmi
| Token | Hex | Penggunaan |
|---|---|---|
| `--color-navy` | `#101C36` | Teks utama (*ink*), sidebar Portal Klien, badge `Beta only` |
| `--color-royal` | `#315CEB` | Aksi utama (*Primary button*), tautan aktif, tab aktif |
| `--color-teal` | `#37C9D0` | Aksen *Scope Window* (bingkai kiri/kanan artikel khusus org, badge `Alfa only`) |
| `--color-canvas` | `#F4F7FB` | Latar belakang utama aplikasi (*page canvas*) |
| `--color-surface` | `#FFFFFF` | Kartu konten, form, tabel |
| `--color-border` | `#DCE3EF` | Garis tepi kartu/input & latar tombol *disabled* |
| `--color-muted` | `#5B6784` | Teks sekunder, label *eyebrow*, badge `General` |

### Tipografi & Standar *Impeccable* (Operate / Read Mode)
- **Font utama & monospace:** `Manrope` (`400`, `500`, `600`, `700`) untuk seluruh UI agar konsisten dan cepat dipindai, didampingi `JetBrains Mono` untuk kode label audiens, slug URL, dan pengenal teknis.
- **Skala tetap (fixed rem):** Judul halaman `28px–36px` (`font-bold tracking-tight`), judul bagian `20px–22px`, isi artikel `15px–16px` dengan lebar baris ideal `65–75ch`, data angka memakai `tabular-nums`.
- **Radius terukur:** Tombol `rounded-[6px]`, kartu `rounded-[8px]`, badge audiens `rounded-[3px]`.
- **Peningkatan *Impeccable* di atas Figma:**
  1. **State lengkap pada setiap komponen:** `default`, `hover`, `focus-visible:ring-2 focus-visible:ring-[#315CEB]`, `active`, `disabled`, `loading` (pakai *skeleton*, bukan spinner polos), dan `error` inline.
  2. **Transisi cepat & fungsional:** `150–200ms` hanya untuk perubahan state, hormati `prefers-reduced-motion`.
  3. **Aksesibilitas & Mobile:** Target sentuh minimal `44px`, font `<input>` minimal `16px` agar tidak auto-zoom di iOS, konfirmasi `<dialog>` untuk aksi destruktif (*Hapus data demo*).
  4. **Zero AI-slop:** Tanpa gradien ungu, tanpa glow berlebihan, tanpa animasi dekoratif yang memperlambat tugas admin/klien.

---

## 2. Daftar Task Redesign Berdasarkan Prioritas

### Priority P0 — Fondasi Design System & Komponen Primitif *(Kerjakan Pertama)*

| ID | Status | Task | Target Folder | Estimasi | Referensi Figma |
|---|---|---|---|---:|---|
| **R01** | Selesai | **Pasang Font `Manrope` & Tailwind v4 `@theme` Tokens** — definisikan seluruh token warna, font, dan radius *The Scope Window* agar Portal & Konsol Admin memakai bahasa visual yang sama. | `frontend_axentra/index.html`, `frontend_axentra/src/index.css`, `forge_axentra/static/admin-ui/index.html`, `forge_axentra/static/admin-ui/src/index.css` | 45 mnt | `19:2228` |
| **R02** | Selesai | **Bangun Komponen Primitif Reusable (`ui-styling`)** — `Button` (Primary `#315CEB`, Secondary border `#DCE3EF`, Disabled `#DCE3EF`), `AudienceBadge` (`General`, `Alfa only`, `Beta only`, `Internal`, `Unlabeled`), `ScopeCard` (aksen bingkai Teal `#37C9D0` + label `[ YOUR SCOPE ]`), `Input`, `Skeleton`, `EmptyState`. | `frontend_axentra/src/components/ui/` | 1 jam | `19:2274`–`19:2286` |

---

### Priority P1 — Portal Klien: Task Mendesak Anda (`D06`, `D07`, `D08`) *(Tenggat 7–9 Des)*

| ID | Status | Task | Target Folder | Estimasi | Referensi Figma |
|---|---|---|---|---:|---|
| **R03** | Selesai | **`D06` — Data Mock Multi-Org Lengkap** — siapkan fixture realistis (PT Alfa, PT Beta, PT Gamma, artikel umum, artikel khusus org, permintaan terakhir) + switch `VITE_USE_MOCK=true` dan switcher simulasi klien untuk dev. | `frontend_axentra/src/mocks/` | 1 jam | `19:2369`, `19:2801`, `19:2861` |
| **R04** | Selesai | **`D07` — Layar Sign In, Check Your Email, & Invalid Link** — layout bersih bergaya *The Scope Window*: form email (`spellCheck={false}`, validasi inline), state *Check your email* dengan *countdown* 60 detik → tombol *Resend ready*, dan layar *Invalid / Expired link* (Desktop + Mobile). | `frontend_axentra/src/features/auth/` | 1,5 jam | `19:2315`, `19:2335`, `19:3665`, `19:2354`, `19:2532`–`19:2565` |
| **R05** | Selesai | **`D08` — PortalShell (Sidebar Navy) & Layar Beranda** — sidebar gelap `#101C36` dengan logo `[ axentra ]`, navigasi utama, kotak `YOUR SCOPE` berbingkai Teal di bawah + drawer mobile; Beranda berisi sapaan personal, kotak pencarian besar, CTA *Ask the assistant →*, kartu **Articles for [Org]** berbingkai Teal, daftar **General articles**, dan panel **My recent requests**. | `frontend_axentra/src/components/layout/PortalShell.tsx`, `frontend_axentra/src/features/home/HomePage.tsx` | 2 jam | `19:2369`, `19:2577` |

---

### Priority P2 — Penyelarasan Konsol Admin Confluence (`K01`–`K08`)

| ID | Status | Task | Target Folder | Estimasi | Referensi Figma |
|---|---|---|---|---:|---|
| **R06** | Selesai | **Redesign Shell & Halaman Konsol Admin (`K01`–`K06`)** — samakan visual Konsol Admin yang sudah jalan di Confluence agar memakai token *The Scope Window* (`Manrope`, `JetBrains Mono`, `#F4F7FB` canvas, `#101C36` heading, `#315CEB` primary, `#37C9D0` badge Alfa, *eyebrow* `[ axentra ] / ADMIN`, kartu artikel & preview yang lebih lega dan presisi). | `forge_axentra/static/admin-ui/src/features/{kb,audience,questions,wizard}/` | 2 jam | `19:3511`, `19:3585`, `19:3627` |
| **R07** | Selesai | **Implementasi `K07` (Overview/Dashboard) & `K08` (Settings) dengan Gaya Baru** — bangun kartu metrik 7 hari (`tabular-nums`, sparklines, artikel terpopuler per org, jumlah tanpa label) dan halaman Settings (saklar AI, batas harian, pemberitahuan privasi, *Sync now*, *Load / Clear demo data* dengan konfirmasi inline aksesibel). | `forge_axentra/static/admin-ui/src/features/overview/`, `forge_axentra/static/admin-ui/src/features/settings/` | 2 jam | `19:3511` |

---

### Priority P3 — Polish, Aksesibilitas, & Layar Lanjutan (`Q04`)

| ID | Status | Task | Target Folder | Estimasi | Referensi Figma |
|---|---|---|---|---:|---|
| **R08** | Selesai | **Audit Akhir `/web-design-guidelines` & `impeccable` Polish** — cek kontras WCAG AA, navigasi keyboard penuh, skeleton loading di semua fetch, *empty/error states*, responsivitas `390px` (Mobile) & `1280px` (Desktop), serta verifikasi `npm run build` di kedua frontend. | `frontend_axentra/`, `forge_axentra/static/admin-ui/` | 1 jam | Semua frame Mobile & Desktop |

---

## 3. Urutan Eksekusi yang Disarankan

1. **Sesi 1 (P0 + P1 awal):** Kerjakan **`R01` + `R02` + `R03` + `R04`** → Fondasi token *The Scope Window* terpasang + task mendesak **`D06`** & **`D07`** langsung selesai!
2. **Sesi 2 (P1 lanjut):** Kerjakan **`R05`** → task **`D08`** (Beranda & Sidebar Navy) selesai persis seperti Figma.
3. **Sesi 3 (P2):** Kerjakan **`R06` + `R07`** → seluruh Konsol Admin (`K01`–`K08`) seragam dengan Figma dan siap `forge deploy`.
4. **Sesi 4 (P3):** Jalankan **`R08`** untuk audit & polish akhir sebelum kode beku.
