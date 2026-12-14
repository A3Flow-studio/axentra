# Daftar Task Axentra — Agung Nugroho

> Disinkronkan dari Notion workspace **A2Flow’s Space** ([Database Axentra](https://app.notion.com/p/42b9281641a980fd9bc7e006f692963c?v=4e27b39826314e959dade680df073497)) pada **14 Desember 2026**.
> Mencakup seluruh task milik **Agung Nugroho** yang berstatus **Dalam Proses** dan **Belum mulai**.

## Ringkasan

| Kategori | Jumlah Task | Total Estimasi |
|---|---:|---:|
| **Dalam Proses** | 1 | 6 jam |
| **Belum mulai** | 4 | 13 jam |
| **Total Aktif** | **5** | **19 jam** |

## Ringkasan Cepat (Urut Status & Tenggat)

| Cek | Task | Status | Prioritas | Bagian | Jadwal | Est. |
|---|---|---|---|---|---|---:|
| [ ] | [J08 Opsional - Rovo agent Audience Auditor dan modul MCP](https://app.notion.com/p/42b9281641a980f1a289c775f29d24dd) | Dalam Proses | Rendah | Forge | 2026-12-19 -> 2026-12-20 | 6 j |
| [ ] | [Q03 Perbaiki bug dari semua uji](https://app.notion.com/p/42b9281641a980a8a9d7dd11e036095a) | Belum mulai | Tinggi | Manajemen | 2026-12-19 -> 2026-12-20 | 6 j |
| [ ] | [Q06 Bekukan kode dan deploy production terakhir](https://app.notion.com/p/42b9281641a98043bd24c2f6c26d88c2) | Belum mulai | Tinggi | Manajemen | 2026-12-20 -> 2026-12-20 | 1 j |
| [ ] | [V02 Rekam dan edit video tanpa musik berhak cipta](https://app.notion.com/p/42b9281641a980afa570d80a85e69a0b) | Belum mulai | Tinggi | Video | 2026-12-20 -> 2026-12-21 | 5 j |
| [ ] | [V06 Uji link instalasi terakhir kali](https://app.notion.com/p/42b9281641a980eca195d0562316174a) | Belum mulai | Tinggi | Forge | 2026-12-21 -> 2026-12-21 | 1 j |

---

## 1. Dalam Proses (1 Task)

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

## 2. Belum Mulai (4 Task)

### Q03 Perbaiki bug dari semua uji

- **Status:** Belum mulai | **Prioritas:** Tinggi | **Estimasi:** 6 jam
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
