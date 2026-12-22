# Axentra: Panduan Lengkap Proyek

## Status Implementasi Final (Desember 2026)

> Dokumen ini mempertahankan rancangan awal proyek beserta catatan historisnya. Untuk referensi kontrak API dan panduan uji juri terbaru, gunakan [`API_CONTRACT.md`](./API_CONTRACT.md) dan [`JUDGING_INSTRUCTIONS.md`](./JUDGING_INSTRUCTIONS.md).

- **Portal Produksi:** `https://axentra.a3flow.studio` (Vercel)
- **Backend Produksi:** `https://axentra-backend-0kv9.onrender.com` (Render + PostgreSQL, 10 migrasi SQL `001`–`010`)
- **Aplikasi Forge (`forge_axentra/manifest.yml`):** modul UI `confluence:globalPage` (`Axentra Admin`), `scheduledTrigger` (`kb-sync-hourly`), `webtrigger` (`kb-sync-now`), `endpoint` (`kb-endpoint-sync`, `kb-endpoint-admin`). `compatibility`: Confluence `required: true`, Jira `required: false`.
- **Fitur tambahan yang selesai diimplementasikan:** Landing page launcher (`/`), **Demo access** 1-klik (`/auth/demo-personas`, `/auth/demo-login`), pengelolaan anggota organisasi manual (`orgs/:orgId/members`, dipertahankan saat sync JSM), riwayat sinkronisasi (`/forge/admin/sync-runs`), pemantau anggaran AI (`/forge/admin/budget`), health check DB (`/health/db`), pemantauan otomatis 5-menitan via GitHub Actions, antarmuka & AI dwibahasa (EN/ID), serta pesan error ramah pengguna.
- **Kategori submission final:** **Apps for Business Teams** (tanpa modul Rovo agent atau MCP di `manifest.yml`).

Dokumen induk untuk Codegeist 2026. Dokumen ini menggantikan semua dokumen sebelumnya (ScopeGuard, ClientKB_Codegeist_2026, ClientKB_Alur_dan_Todo, dan ClientKB_Panduan_Lengkap). Tugas harian ada di file Axentra_Tugas_Notion.csv: 105 tugas lengkap dengan kolom Person, tanggal, deskripsi, dan tutorial.

Dibuat 3 Desember 2026. Deadline submit: 22 Desember 2026 pukul 12.00 PST (23 Desember 2026 pukul 03.00 WIB). Target submit tim: 21 Desember.

Tim: Albani Rajata Malik (PM dan frontend), Agung Nugroho (full stack: Forge, konsol admin, server), Zanuar Aldi Syahputra (backend dan server).

## Keputusan yang sudah diambil

| Hal | Keputusan |
|---|---|
| Nama proyek | Axentra. Pencarian cepat di Atlassian Marketplace tidak menemukan app bernama itu, tetapi belum pasti. Cek juga di Google, nama domain, dan Devpost sebelum dipakai di video |
| Mulai kerja | Kamis 3 Desember 2026, semua tugas dimulai dari nol |
| Tim | Tiga orang: Albani (PM dan frontend), Agung (full stack, bisa backend, frontend, dan server), Zanuar (backend dan server) |
| Tech stack | React, Node.js dengan Express, PostgreSQL |
| Server | Render dengan paket berbayar terkecil untuk backend dan database, portal di Vercel atau Netlify |
| Manajemen proyek | Notion, tugas diimpor dari file CSV dan dibagi lewat kolom Person |
| Pekerjaan UI | Berjalan paralel dengan backend mulai 6 Desember memakai data tiruan, disambungkan ke API asli 12 sampai 16 Desember |
| Titik pemeriksaan | M1 11 Desember (sinkron dan izin), M2 16 Desember (alur klien lengkap), M3 19 Desember (jalan di site bersih), kode beku 20 Desember, submit 21 Desember |
| Dilewati dulu bila mepet (prioritas Rendah) | D05 dan D14 (desain akhir di Figma), D12 (tampilan bahasa Indonesia), K07 (dasbor lengkap), J08 (Rovo agent dan MCP), S7 (event Confluence) |
| Bahasa | Tampilan bawaan Inggris, bahasa Indonesia opsional, jawaban asisten mengikuti bahasa pertanyaan, semua materi untuk juri berbahasa Inggris |
| Belum diputuskan | Siapa yang membayar Render dan layanan LLM, dan apakah nama akun Notion sama dengan nama lengkap di CSV |

## Daftar isi

1. Kamus istilah
2. Proyek ini dalam bahasa sehari-hari
3. Aturan lomba yang sudah dicek
4. Tech stack
5. Peta sistem
6. Alur pembuatan web (urutan kerja)
7. Alur pemakaian web (apa yang dilihat dan dilakukan pengguna)
8. Database
9. Aturan izin (siapa boleh lihat apa)
10. Daftar API backend
11. Sambungan ke Atlassian
12. Keamanan dan biaya
13. Pengujian
14. Tutorial memulai (hari pertama)
15. Manajemen proyek di Notion
16. To-do list lengkap
17. Jadwal harian
18. Pembagian peran
19. Bahan untuk juri (wajib bahasa Inggris)
20. Risiko dan rencana cadangan
21. Hal yang belum terverifikasi
22. Referensi

## 1. Kamus istilah

| Istilah | Artinya dalam bahasa sederhana |
|---|---|
| Atlassian | Perusahaan pembuat Jira, Confluence, Jira Service Management |
| Confluence | Tempat tim menulis dokumen dan panduan, seperti Google Docs yang tersusun rapi |
| JSM (Jira Service Management) | Tempat tim support menerima dan menangani tiket dari pelanggan |
| Forge | Cara resmi Atlassian untuk membuat aplikasi tambahan yang berjalan di dalam produk mereka |
| App Forge | Aplikasi tambahan yang kita buat, dipasang di site Atlassian pelanggan |
| Site | Satu akun Atlassian milik sebuah perusahaan, alamatnya seperti namaperusahaan.atlassian.net |
| Backend | Program di server kita yang mengurus data dan aturan, tidak terlihat pengguna |
| Portal | Website yang dibuka klien |
| Konsol admin | Halaman pengaturan untuk admin perusahaan penyedia layanan |
| Tenant | Satu perusahaan pengguna app kita. Satu site Atlassian sama dengan satu tenant |
| Organisasi klien | Kelompok pelanggan di JSM, misalnya semua karyawan PT Alfa |
| Label | Tanda kecil yang ditempel pada halaman Confluence |
| Audiens | Siapa yang boleh melihat sebuah artikel. Kita menentukannya lewat label |
| Sinkron | Menyalin data dari Atlassian ke database kita supaya bisa dicari dengan cepat |
| FIT | Kartu identitas dari Atlassian yang menyertai setiap panggilan ke server kita. Dipakai untuk memastikan panggilan itu asli |
| Token sistem | Kunci sementara dari Atlassian agar server kita boleh membaca Confluence dan JSM atas nama app |
| Link masuk (magic link) | Link sekali pakai yang dikirim ke email klien sebagai pengganti password |
| LLM | Model AI yang menulis jawaban. Kita memanggilnya lewat layanan pihak ketiga |
| Eskalasi | Meneruskan pertanyaan yang tidak terjawab menjadi tiket untuk tim support |
| Spike | Uji coba cepat untuk memastikan sebuah ide teknis memang bisa dilakukan |
| MVP | Versi paling kecil yang sudah bisa dipakai dari awal sampai akhir |
| Default deny | Aturan "kalau tidak jelas, jangan tampilkan" |

## 2. Proyek ini dalam bahasa sehari-hari

Bayangkan perusahaan IT bernama Nusa Support yang melayani tiga klien: Alfa, Beta, dan Gamma. Semua panduan ditulis di Confluence. Sebagian panduan boleh dibaca semua klien, misalnya cara reset password. Sebagian lagi rahasia per klien, misalnya konfigurasi VPN khusus Alfa atau perjanjian layanan khusus Gamma.

Masalahnya: Atlassian tidak menyediakan cara untuk menampilkan panduan yang berbeda ke tiap klien di portal JSM. Dokumentasi resmi mereka mengakui tidak ada opsi untuk itu, dan cara akalnya hanya jalan untuk pengguna yang punya akun Atlassian. Pelanggan yang hanya memakai portal tidak bisa melihat artikel yang dibatasi. Saran komunitas untuk 50 klien adalah membuat ruang Confluence dan project JSM terpisah untuk masing-masing. Itu merepotkan.

Axentra adalah pintu depan berupa website. Klien masuk lewat link yang dikirim ke emailnya. Website mengenali klien itu anggota organisasi mana di JSM, lalu hanya menampilkan artikel umum ditambah artikel khusus organisasinya. Klien bisa mencari, membaca, atau bertanya ke asisten AI yang menjawab dari artikel yang boleh dilihatnya, dalam bahasa yang dipakai klien. Kalau tidak ada jawaban, satu klik menjadi tiket JSM lengkap dengan riwayat percakapan.

Pembuktian utama di video: klien Alfa dan klien Beta menanyakan hal yang sama dan mendapat jawaban berbeda. Alfa mencoba mencari artikel milik Beta dan tidak menemukan apa pun.

Yang sudah ada di Atlassian dan karena itu tidak kita buat: pembuatan artikel KB otomatis dari tiket, deteksi gap KB, review kode AI, draf postmortem insiden, pengingat halaman Confluence usang.

## 3. Aturan lomba yang sudah dicek

Dibaca langsung dari halaman Rules Codegeist 2026 pada 30 November 2026.

- Wajib membuat app di platform Forge yang terhubung ke minimal satu produk Atlassian (Jira, Confluence, JSM, Bitbucket, Teamwork Graph, atau Rovo). App harus punya file manifest Forge dan minimal satu modul Forge.
- Proyek harus baru dan belum dipublikasikan sebelum masa lomba, atau proyek lama yang dibangun ulang di Forge setelah lomba dimulai (27 Oktober 2026). Jangan memakai kode lama yang sudah publik.
- Juri menginstal app lewat link instalasi. Link dibuat lewat fitur berbagi app Forge. Instruksi harus lengkap, termasuk semua langkah konfigurasi.
- Video demo kurang dari 5 menit, publik di YouTube, memperlihatkan app berjalan. Tidak boleh memuat merek dagang pihak ketiga atau musik berhak cipta tanpa izin. Juri tidak wajib menonton lebih dari 5 menit.
- Semua materi submission (video, deskripsi, instruksi) wajib dalam bahasa Inggris atau disertai terjemahan Inggris.
- Penilaian dua tahap. Tahap 1 lulus atau tidak: apakah proyek sesuai tema dan memakai API atau SDK yang diwajibkan. Tahap 2 menilai lima hal dengan bobot sama: Technological Implementation, Design, Potential Impact, Innovation, Presentation.
- Kalimat kunci dari kriteria teknis: app harus terasa seperti implementasi asli yang tidak dangkal saat dicoba, bukan pembungkus tipis atau satu jalur demo yang ditulis kaku.
- Jadwal: submit sampai 22 Desember 2026 12.00 PST. Penjurian 5 Januari sampai 3 Februari 2027. Pengumuman sekitar 15 Februari 2027. Artinya server kita harus tetap hidup sampai pertengahan Februari.
- Hadiah: satu proyek bisa menang paling banyak satu hadiah utama dan satu hadiah bonus.
- Bonus yang masuk akal buat kita: Best Agents (modul rovo:agent, atau rovo:skill dan rovo:action yang bisa dipakai agent lain) dan Best App with Atlassian MCP (modul rovo:mcp). Bonus Teamwork Graph hanya bila waktu longgar. Bonus Marketplace dilewati karena app yang sedang diajukan listing tidak bisa dibagikan lewat link instalasi.
- Indonesia tidak ada dalam daftar negara yang dikecualikan. Syarat usia: sudah dewasa menurut hukum tempat tinggal.
- Fitur LLM bawaan Forge tidak punya jatah gratis. Kita memakai layanan LLM sendiri dan menanggung biayanya, dan wajib memenuhi syarat penggunaan layanan itu.

Satu hal yang belum jelas dan perlu ditanyakan: aturan menyebut proyek "harus berjalan di Forge". Forge punya fitur resmi bernama Forge Remote untuk memanggil server luar, jadi arsitektur kita sah menurut dokumentasi Forge, tetapi aturan tidak menyebutnya secara eksplisit. Cara mengurangi risiko: (1) tanyakan di tab Discussions halaman Devpost, (2) buat bagian Atlassian (sinkron, pengaturan, konsol admin) benar-benar berjalan di dalam Forge sehingga app tetap bermakna sendiri.

## 4. Tech stack

| Bagian | Pilihan | Fungsinya | Catatan |
|---|---|---|---|
| Portal klien | React (dibuat dengan Vite) | Tampilan website klien | Gaya visual pakai Tailwind CSS, dua bahasa pakai react-i18next |
| Konsol admin | React di dalam Forge (Custom UI) | Halaman pengaturan yang muncul di dalam Atlassian | Memanggil server kita lewat fitur resmi Forge sehingga admin tidak perlu login lagi |
| Backend | Node.js dengan Express | Otak aplikasi: izin, pencarian, asisten, sambungan ke Atlassian | Validasi input pakai zod, log pakai pino |
| Database | PostgreSQL | Menyimpan artikel, organisasi, pengguna, percakapan | Pencarian teks bawaan Postgres, tanpa mesin pencari tambahan |
| App Forge | Forge CLI dan Node.js | Jembatan ke Confluence dan JSM | Diinstal juri lewat link |
| Email | Layanan email transaksional (Resend, Postmark, atau SMTP) | Mengirim link masuk | Domain pengirim perlu diatur supaya email tidak masuk spam |
| AI | Satu layanan LLM pihak ketiga | Menulis jawaban asisten | Biaya kecil di skala demo |
| Hosting | Backend dan database di Render (paket berbayar terkecil), portal di Vercel atau Netlify | Membuat semuanya bisa diakses publik | Paket gratis Render tidur setelah 15 menit tanpa trafik dan database gratisnya dihapus setelah 30 hari, jadi jangan dipakai. Perkiraan biaya sekitar 14 dolar per bulan untuk web service dan database kecil, cek harga terbaru sebelum membayar. Harus HTTPS dan hidup sampai 15 Februari 2027 |
| Manajemen proyek | Notion | Tugas, keputusan, catatan | Lihat bagian 15 |
| Desain | Figma atau Canva | Wireframe dan gaya visual | Latar belakang desain grafis jadi nilai tambah di kriteria Design |

Kenapa PostgreSQL cukup untuk pencarian: Postgres bisa mencari kata di teks dan mengurutkan hasil. Tidak ada pustaka bahasa Indonesia bawaan, jadi kita memakai konfigurasi netral (simple) yang mencocokkan kata apa adanya. Untuk MVP ini sudah cukup. Pencarian makna (embedding) hanya tambahan.

## 5. Peta sistem

```
   KLIEN (browser)                      ADMIN (di dalam Atlassian)
        |                                        |
        v                                        v
 +---------------+                      +------------------+
 | Portal klien  |                      | Konsol admin     |
 | (React)       |                      | (React di Forge) |
 +-------+-------+                      +--------+---------+
         |                                       |
         | cookie sesi                           | Forge memanggil server
         v                                       v
 +---------------------------------------------------------+
 |                BACKEND (Node.js + Express)              |
 |  login | izin | pencarian | asisten | sinkron | admin    |
 +-------+--------------------+---------------+------------+
         |                    |               |
         v                    v               v
 +---------------+     +-------------+   +--------------------+
 | PostgreSQL    |     | Layanan LLM |   | Atlassian          |
 | data kita     |     | (jawaban)   |   | Confluence + JSM   |
 +---------------+     +-------------+   +--------------------+
                                              ^
                                              | App Forge (jembatan)
                                              | trigger terjadwal, web trigger,
                                              | kartu identitas FIT, token sistem
```

Tiga prinsip yang menjaga sistem tetap sederhana:
1. Semua keputusan "siapa boleh lihat apa" dibuat di database kita lewat satu fungsi yang sama. Portal, asisten, dan pratinjau admin memakai fungsi itu.
2. Teks artikel yang tidak boleh dilihat klien tidak pernah sampai ke AI.
3. Data Atlassian disalin ke database kita secara berkala. Klien tidak pernah berbicara langsung ke Atlassian.

## 6. Alur pembuatan web (urutan kerja)

Setiap langkah punya pemilik, isi pekerjaan, dan tanda berhasil. Jangan lompat ke langkah berikutnya sebelum tanda berhasilnya tercapai. Kode tugas (P01, S1, B05, dan seterusnya) mengacu ke file CSV.

Langkah 1. Siapkan alat dan akun (Kamis 3 Desember)
- Pemilik: Albani (Devpost, aturan lomba, Notion, rapat), Agung (site Atlassian, Forge CLI, repo, app Forge contoh), Zanuar (backend dasar, server Render, PostgreSQL lokal).
- Berhasil bila: app Forge contoh muncul di Confluence, alamat server publik menjawab ok, dan Notion sudah berisi 105 tugas.

Langkah 2. Belajar dasar (3 sampai 7 Desember, 1 sampai 2 jam per orang)
- Pemilik: tiap orang sesuai kolom Person pada tugas L01 sampai L06.
- Dikerjakan: memahami Forge, Forge Remote dan FIT, arsitektur, label dan audiens, organisasi JSM, dan database.
- Berhasil bila: tiap orang bisa menjelaskan bagiannya dengan kata sendiri di rapat harian.

Langkah 3. Uji coba cepat (4 sampai 5 Desember)
- Pemilik: Agung (S1, S6, S7), Zanuar (S2 sampai S5), Albani (S8, keputusan).
- Dikerjakan: delapan spike di bagian 20, masing-masing dibatasi waktunya.
- Berhasil bila: hasil tiap spike tercatat di Notion dan keputusan lanjut atau pakai cadangan dibuat pada Sabtu 5 Desember.

Langkah 4. Fondasi server dan database (3 sampai 8 Desember)
- Pemilik: Zanuar.
- Dikerjakan: struktur backend Express, layanan Render, database di Render dan di laptop, file migrasi untuk semua tabel di bagian 8, variabel lingkungan, koneksi backend ke database.
- Berhasil bila: alamat publik backend menjawab ok dan tabel database sudah ada di server.

Langkah 5. Desain dan UI portal dengan data tiruan (3 sampai 13 Desember)
- Pemilik: Albani.
- Dikerjakan: gaya visual, wireframe, design system, lalu semua layar portal dengan data tiruan di dalam kode supaya tidak menunggu backend.
- Berhasil bila: semua layar portal dan keadaan kosong, memuat, dan error sudah jalan dengan data tiruan.

Langkah 6. Sambungkan Forge ke backend (6 sampai 8 Desember)
- Pemilik: Zanuar (verifikasi FIT, pendaftaran tenant, token sistem), Agung (CI dasar).
- Berhasil bila: panggilan tanpa kartu identitas valid ditolak, panggilan valid dari site baru langsung membuat baris tenant.
- Perhatian: pendaftaran otomatis wajib ada karena juri memasang app di site mereka sendiri.

Langkah 7. Tarik data dari Atlassian (7 sampai 10 Desember)
- Pemilik: Zanuar (sinkron artikel, teks polos, label, organisasi), Agung (riwayat sinkron dan tombol Sinkron sekarang).
- Berhasil bila: mencabut label di Confluence lalu sinkron membuat artikel hilang dari pencarian, dan artikel tanpa label tidak pernah muncul.

Langkah 8. Mesin izin dan tes kebocoran (8 sampai 11 Desember)
- Pemilik: Zanuar, dengan Albani sebagai penguji milestone.
- Dikerjakan: satu fungsi penyaring audiens, tes otomatis semua pasangan klien dan artikel milik klien lain, tes masuk CI.
- Berhasil bila: semua tes kebocoran hijau. Ini milestone M1 (11 Desember).

Langkah 9. Login klien (11 sampai 13 Desember)
- Pemilik: Zanuar (API login), Agung (email dan pembatasan percobaan).
- Berhasil bila: link tidak bisa dipakai dua kali, link kedaluwarsa ditolak, dan email yang tidak dikenal mendapat pesan yang sama persis dengan email yang dikenal.

Langkah 10. Sambungkan portal ke API asli (12 sampai 16 Desember)
- Pemilik: Zanuar (API beranda, pencarian, artikel), Albani (menyambungkan layar). Sesi pertama dikerjakan berdua karena pengaturan cookie dan CORS menyentuh sisi server.
- Berhasil bila: klien Alfa dan Beta melihat daftar artikel berbeda dan tidak ada celah lewat alamat langsung.

Langkah 11. Asisten (12 sampai 15 Desember)
- Pemilik: Zanuar (prompt, API chat, deteksi tidak ditemukan), Agung (batas pemakaian AI).
- Berhasil bila: pertanyaan di luar artikel dijawab "tidak ditemukan", bukan karangan.

Langkah 12. Eskalasi ke JSM (14 sampai 15 Desember)
- Pemilik: Zanuar, dengan Albani menyambungkan layarnya.
- Berhasil bila: request muncul di antrean agent JSM dengan pelanggan yang benar sebagai pelapor. Ini milestone M2 (16 Desember).

Langkah 13. Konsol admin (7 sampai 16 Desember)
- Pemilik: Agung.
- Dikerjakan: kerangka Forge, wizard (cukup dua langkah bila mepet), organisasi, artikel, lihat sebagai klien, pertanyaan tak terjawab, dasbor (cukup tiga kartu bila mepet), pengaturan.
- Berhasil bila: admin baru bisa menyelesaikan pengaturan dalam 5 menit tanpa bantuan.

Langkah 14. Data demo dan akses juri (15 sampai 19 Desember)
- Pemilik: Agung (skrip data demo, tombol muat dan hapus, link instalasi production, perlindungan biaya), Zanuar (mode demo cadangan), Albani (instruksi juri bahasa Inggris dan uji dari site baru).
- Berhasil bila: orang yang belum pernah melihat proyek ini bisa memasang app dan menjalankan seluruh alur dari nol hanya dengan membaca instruksi. Ini milestone M3 (19 Desember).

Langkah 15. Poles, uji, bekukan kode (17 sampai 20 Desember)
- Pemilik: Zanuar (coba membobol izin, uji beban), Agung (perbaikan bug, bekukan kode, pemantauan server), Albani (poles desain dan teks).
- Kode dibekukan pada 20 Desember. Setelah itu hanya perbaikan darurat dengan persetujuan dua orang.

Langkah 16. Video dan submit (17 sampai 21 Desember)
- Pemilik: Albani (skrip, deskripsi, kategori, submit), Agung (rekam dan edit video, uji link terakhir).
- Berhasil bila: status proyek di Devpost menunjukkan Submitted pada 21 Desember.

Langkah 17. Jaga server (22 Desember sampai 15 Februari 2027)
- Pemilik: Zanuar (server dan biaya), Albani (memantau email Devpost).

Opsional hanya jika M3 tercapai sebelum 19 Desember: Rovo agent "Audience Auditor" dan modul rovo:mcp untuk bonus (tugas J08, prioritas Rendah).

## 7. Alur pemakaian web

Tokoh contoh: Dina, admin di Nusa Support. Bima, karyawan klien Alfa. Cici, karyawan klien Beta. Bahasa tampilan bawaan adalah Inggris (juri berbahasa Inggris), dengan pilihan Indonesia.

### 7.1 Alur Dina (admin), pertama kali

1. Dina membuka Confluence dan menemukan Axentra di menu aplikasi.
2. Wizard langkah 1: memilih ruang Confluence yang berisi panduan.
3. Langkah 2: memilih project JSM tempat tiket dibuat.
4. Langkah 3: mengisi nama tampilan portal dan alamat singkat (slug), misalnya nusa. Portal jadi bisa dibuka di alamat portal/nusa. Memilih bahasa bawaan.
5. Langkah 4: menekan Sinkron. Muncul ringkasan: 8 artikel ditemukan, 3 organisasi ditemukan, 2 artikel belum punya label, dengan tautan "Cara memberi label".
6. Dina memberi label pada artikel di Confluence (aud-all, aud-org-alfa, dan seterusnya), kembali ke konsol, menekan Sinkron lagi.
7. Di halaman Organisasi, Dina mengisi kode untuk tiap organisasi (alfa, beta, gamma). Kode harus sama dengan yang dipakai di label.
8. Dina membuka "Lihat sebagai klien", memilih Alfa, dan memeriksa bahwa hanya artikel yang benar yang tampil.

### 7.2 Alur Bima (klien Alfa)

1. Bima membuka portal/nusa dan mengisi email kantornya.
2. Layar menampilkan pesan netral: jika email terdaftar, link masuk sudah dikirim. Tombol kirim ulang aktif setelah 60 detik.
3. Bima mengklik link di emailnya dan langsung masuk ke Beranda.
4. Beranda menampilkan: kotak pencarian besar, tombol Tanya asisten, daftar Artikel untuk Alfa, daftar Artikel umum, dan Permintaan terakhir saya.
5. Bima mengetik "cara setting vpn kantor". Hasil menampilkan artikel khusus Alfa dengan label Khusus Alfa di samping artikel umum yang relevan.
6. Bima membuka artikel, membaca, dan menekan Membantu.
7. Bima bertanya ke asisten dalam bahasa Indonesia: "kenapa login saya terkunci?". Asisten menjawab dalam bahasa Indonesia, menampilkan dua artikel sumber, dan menyediakan tombol "Ini belum menjawab, buat permintaan".
8. Bima bertanya sesuatu yang tidak ada artikelnya. Asisten menjawab tidak menemukan dan menawarkan membuat permintaan.
9. Form permintaan sudah terisi ringkasan percakapan. Bima mengirim. Layar sukses menampilkan kunci permintaan seperti SUP-123.
10. Di Permintaan saya, Bima melihat daftar permintaan dan statusnya.

### 7.3 Alur Cici (klien Beta), bukti kebocoran tidak ada

1. Cici mencari "jadwal maintenance". Muncul artikel khusus Beta.
2. Cici (atau juri) mencoba membuka alamat artikel khusus Alfa langsung. Hasilnya halaman "Artikel tidak ditemukan", sama persis dengan artikel yang memang tidak ada.
3. Cici bertanya ke asisten tentang VPN Alfa. Asisten menjawab tidak menemukan informasi.

### 7.4 Layar portal klien

| Layar | Isi | Keadaan khusus |
|---|---|---|
| Masuk | Logo dan nama portal, kolom email, tombol Kirim link masuk | Pesan netral setelah kirim, pembatasan percobaan, tombol kirim ulang |
| Link tidak valid | Penjelasan singkat dan tombol kembali ke Masuk | Untuk link kedaluwarsa atau sudah dipakai |
| Beranda | Pencarian, tombol Tanya asisten, artikel untuk organisasi, artikel umum, permintaan terakhir | Pengguna di banyak organisasi melihat kelompok artikel tiap organisasi |
| Hasil pencarian | Daftar artikel dengan judul, cuplikan, label Umum atau Khusus | Kosong: tombol Tanya asisten dan Buat permintaan |
| Artikel | Judul, isi, tanggal diperbarui, tombol Membantu atau Tidak, artikel terkait | Tidak membantu: tombol Buat permintaan |
| Asisten | Kotak pesan, jawaban, sumber sebagai chip yang bisa diklik | Memuat, AI gagal (tampilkan hasil pencarian saja), batas harian tercapai |
| Buat permintaan | Ringkasan, detail terisi otomatis, tombol Kirim | Gagal kirim: pesan dan coba lagi tanpa kehilangan isi |
| Sukses | Kunci permintaan dan tautan ke Permintaan saya | |
| Permintaan saya | Daftar percakapan dan permintaan beserta status | Kosong |
| Profil | Bahasa, keluar | |

### 7.5 Layar konsol admin

| Layar | Isi |
|---|---|
| Wizard awal | Empat langkah: ruang Confluence, project JSM, nama dan alamat portal, sinkron pertama |
| Organisasi | Tabel organisasi JSM, kode, jumlah anggota, jumlah artikel yang terlihat. Kode bisa diubah |
| Artikel | Tabel judul, audiens, status tampil atau tersembunyi, waktu sinkron terakhir. Filter Tanpa label. Tombol Buka di Confluence |
| Lihat sebagai klien | Pilih organisasi (dan pengguna), tampilan sama persis dengan portal, spanduk Mode pratinjau |
| Pertanyaan | Pertanyaan yang tidak terjawab, dikelompokkan, dengan jumlah |
| Dasbor | Kartu: pertanyaan 7 hari terakhir, persentase terjawab, permintaan dibuat, artikel terpopuler per organisasi, artikel tanpa label |
| Pengaturan | Asisten aktif atau nonaktif, bahasa bawaan, batas pertanyaan per hari, pemberitahuan privasi, Sinkron sekarang, Muat data demo, Hapus data demo |

## 8. Database

Penjelasan singkat tiap tabel, lalu skema lengkap.

| Tabel | Isinya |
|---|---|
| tenants | Satu baris per site Atlassian yang memasang app, beserta pengaturannya |
| tenant_tokens | Token sistem terenkripsi dan waktu kedaluwarsanya |
| client_orgs | Organisasi klien dari JSM beserta kode yang dipakai di label |
| client_users | Pelanggan (orang) dari JSM |
| client_user_orgs | Siapa anggota organisasi mana. Satu orang bisa di beberapa organisasi |
| articles | Salinan halaman Confluence dalam bentuk teks, siap dicari |
| article_audiences | Siapa boleh melihat tiap artikel |
| magic_links | Link masuk sekali pakai (hanya hash yang disimpan) |
| sessions | Sesi login klien |
| conversations dan messages | Percakapan dengan asisten |
| article_feedback | Penilaian Membantu atau Tidak |
| requests | Permintaan yang diteruskan ke JSM |
| access_log | Catatan siapa membaca artikel apa |
| ai_usage | Hitungan pemakaian AI per hari untuk membatasi biaya |
| sync_runs | Riwayat tiap sinkron |

Hubungan antar tabel:

```
tenants 1---* client_orgs 1---* client_user_orgs *---1 client_users
tenants 1---* articles 1---* article_audiences *---0..1 client_orgs
client_users 1---* magic_links
client_users 1---* sessions
client_users 1---* conversations 1---* messages
conversations 1---0..1 requests
articles 1---* article_feedback
tenants 1---* sync_runs
tenants 1---* ai_usage
tenants 1---1 tenant_tokens
```

Skema:

```sql
CREATE TABLE tenants (
  id SERIAL PRIMARY KEY,
  cloud_id TEXT UNIQUE NOT NULL,
  site_url TEXT,
  slug TEXT UNIQUE,
  portal_title TEXT,
  default_language TEXT NOT NULL DEFAULT 'en',
  assistant_enabled BOOLEAN NOT NULL DEFAULT true,
  daily_ai_limit INT NOT NULL DEFAULT 200,
  kb_space_id TEXT,
  jsm_project_key TEXT,
  jsm_service_desk_id TEXT,
  jsm_request_type_id TEXT,
  demo_mode BOOLEAN NOT NULL DEFAULT false,
  setup_completed BOOLEAN NOT NULL DEFAULT false,
  last_sync_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE tenant_tokens (
  tenant_id INT PRIMARY KEY REFERENCES tenants(id) ON DELETE CASCADE,
  api_base_url TEXT NOT NULL,
  token_encrypted TEXT NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE client_orgs (
  id SERIAL PRIMARY KEY,
  tenant_id INT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  jsm_org_id TEXT,
  name TEXT NOT NULL,
  code TEXT NOT NULL,
  is_demo BOOLEAN NOT NULL DEFAULT false,
  UNIQUE (tenant_id, code)
);

CREATE TABLE client_users (
  id SERIAL PRIMARY KEY,
  tenant_id INT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  name TEXT,
  jsm_account_id TEXT,
  preferred_language TEXT,
  is_demo BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, email)
);

CREATE TABLE client_user_orgs (
  client_user_id INT NOT NULL REFERENCES client_users(id) ON DELETE CASCADE,
  client_org_id INT NOT NULL REFERENCES client_orgs(id) ON DELETE CASCADE,
  PRIMARY KEY (client_user_id, client_org_id)
);

CREATE TABLE articles (
  id SERIAL PRIMARY KEY,
  tenant_id INT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  confluence_page_id TEXT NOT NULL,
  title TEXT NOT NULL,
  body_text TEXT NOT NULL,
  raw_labels TEXT[] NOT NULL DEFAULT '{}',
  language TEXT,
  source_version INT,
  source_updated_at TIMESTAMPTZ,
  synced_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  is_demo BOOLEAN NOT NULL DEFAULT false,
  search TSVECTOR GENERATED ALWAYS AS (
    to_tsvector('simple', coalesce(title, '') || ' ' || coalesce(body_text, ''))
  ) STORED,
  UNIQUE (tenant_id, confluence_page_id)
);

CREATE INDEX articles_search_idx ON articles USING GIN (search);

CREATE TABLE article_audiences (
  id SERIAL PRIMARY KEY,
  article_id INT NOT NULL REFERENCES articles(id) ON DELETE CASCADE,
  audience_type TEXT NOT NULL CHECK (audience_type IN ('all', 'org', 'internal')),
  client_org_id INT REFERENCES client_orgs(id) ON DELETE CASCADE,
  CHECK ((audience_type = 'org') = (client_org_id IS NOT NULL))
);

CREATE INDEX article_audiences_article_idx ON article_audiences (article_id);
CREATE INDEX article_audiences_org_idx ON article_audiences (client_org_id);

CREATE TABLE magic_links (
  id SERIAL PRIMARY KEY,
  client_user_id INT NOT NULL REFERENCES client_users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TIMESTAMPTZ NOT NULL,
  used_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE sessions (
  id SERIAL PRIMARY KEY,
  client_user_id INT NOT NULL REFERENCES client_users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE conversations (
  id SERIAL PRIMARY KEY,
  tenant_id INT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  client_user_id INT NOT NULL REFERENCES client_users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE messages (
  id SERIAL PRIMARY KEY,
  conversation_id INT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('user', 'assistant')),
  content TEXT NOT NULL,
  source_article_ids INT[] NOT NULL DEFAULT '{}',
  answered BOOLEAN,
  language TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE article_feedback (
  id SERIAL PRIMARY KEY,
  article_id INT NOT NULL REFERENCES articles(id) ON DELETE CASCADE,
  client_user_id INT NOT NULL REFERENCES client_users(id) ON DELETE CASCADE,
  helpful BOOLEAN NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (article_id, client_user_id)
);

CREATE TABLE requests (
  id SERIAL PRIMARY KEY,
  tenant_id INT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  client_user_id INT NOT NULL REFERENCES client_users(id) ON DELETE CASCADE,
  conversation_id INT REFERENCES conversations(id) ON DELETE SET NULL,
  summary TEXT NOT NULL,
  details TEXT,
  jsm_request_key TEXT,
  status TEXT NOT NULL DEFAULT 'pending',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE access_log (
  id SERIAL PRIMARY KEY,
  tenant_id INT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  client_user_id INT REFERENCES client_users(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  article_id INT REFERENCES articles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE ai_usage (
  tenant_id INT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  usage_date DATE NOT NULL,
  question_count INT NOT NULL DEFAULT 0,
  PRIMARY KEY (tenant_id, usage_date)
);

CREATE TABLE sync_runs (
  id SERIAL PRIMARY KEY,
  tenant_id INT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  finished_at TIMESTAMPTZ,
  status TEXT NOT NULL DEFAULT 'running',
  articles_seen INT,
  articles_visible INT,
  orgs_seen INT,
  error_message TEXT
);
```

Aturan penting database:
- Setiap tabel yang menyimpan data pelanggan punya tenant_id, dan setiap kueri wajib memakainya.
- Kolom is_demo menandai data contoh supaya tombol Hapus data demo tidak menyentuh data asli.
- Teks link masuk dan sesi tidak pernah disimpan utuh, hanya hash-nya.
- Sinkron memakai pola upsert: artikel yang sudah ada diperbarui, yang hilang di Confluence dihapus.

## 9. Aturan izin (siapa boleh lihat apa)

Label di Confluence:

| Label | Arti |
|---|---|
| aud-all | Boleh dilihat semua klien |
| aud-org-KODE | Hanya organisasi dengan kode itu. Satu artikel boleh punya beberapa label seperti ini |
| aud-internal | Tidak pernah tampil di portal, mengalahkan label lain |
| tanpa label | Tidak tampil (default deny) |

Contoh data di demo:

| Artikel | Label | Alfa | Beta | Gamma |
|---|---|---|---|---|
| Cara reset password | aud-all | ya | ya | ya |
| Panduan integrasi API v2 | aud-all | ya | ya | ya |
| Konfigurasi VPN kantor Alfa | aud-org-alfa | ya | tidak | tidak |
| Jadwal maintenance Beta | aud-org-beta | tidak | ya | tidak |
| Perjanjian layanan khusus Gamma | aud-org-gamma | tidak | tidak | ya |
| Integrasi gudang Alfa dan Beta | aud-org-alfa, aud-org-beta | ya | ya | tidak |
| Catatan eskalasi internal | aud-internal | tidak | tidak | tidak |
| Draf panduan baru | tanpa label | tidak | tidak | tidak |

Aturan:
1. Artikel tampil bila punya audiens "semua", atau punya audiens organisasi yang cocok dengan salah satu organisasi milik pengguna.
2. Artikel dengan audiens internal tidak pernah tampil, apa pun label lainnya.
3. Pengguna di beberapa organisasi melihat gabungan artikel semua organisasinya.
4. Satu fungsi penyaring dipakai oleh pencarian, halaman artikel, asisten, dan pratinjau admin. Tidak ada jalur kode lain yang membaca artikel untuk klien.
5. Artikel yang tidak boleh dilihat mendapat jawaban yang sama persis dengan artikel yang tidak ada (halaman tidak ditemukan), sehingga klien tidak bisa menebak keberadaannya.

Kueri pencarian inti:

```sql
SELECT a.id, a.title, ts_rank(a.search, q) AS rank
FROM articles a, websearch_to_tsquery('simple', $2) q
WHERE a.tenant_id = $1
  AND a.search @@ q
  AND EXISTS (
    SELECT 1 FROM article_audiences aa
    WHERE aa.article_id = a.id
      AND (aa.audience_type = 'all' OR aa.client_org_id = ANY($3::int[]))
  )
  AND NOT EXISTS (
    SELECT 1 FROM article_audiences ai
    WHERE ai.article_id = a.id AND ai.audience_type = 'internal'
  )
ORDER BY rank DESC
LIMIT 10;
```

## 10. Daftar API backend

> Detail lengkap payload, validasi, dan kode error stabil tersedia di [`API_CONTRACT.md`](./API_CONTRACT.md).

Panggilan dari Forge (selalu membawa kartu identitas FIT yang diperiksa dulu):

| Alamat | Fungsi |
|---|---|
| `GET`, `POST /forge/ping` | Cek konektivitas & validasi FIT |
| `POST /forge/sync` | Sinkron artikel dan organisasi (scheduled / webtrigger / manual); menyimpan token sistem & menyelesaikan setup |
| `POST /forge/token-refresh` | Menyegarkan token sistem (`x-forge-oauth-system`) |
| `GET /forge/admin/overview` | Ringkasan untuk wizard dan dasbor |
| `GET`, `PUT /forge/admin/settings` | Baca dan ubah pengaturan tenant |
| `GET`, `PUT /forge/admin/orgs` | Daftar organisasi dan perubahan kode |
| `GET`, `POST /forge/admin/orgs/:orgId/members` | Daftar & tambah anggota organisasi manual |
| `DELETE /forge/admin/orgs/:orgId/members/:userId` | Hapus anggota manual (anggota JSM dilindungi `409`) |
| `GET /forge/admin/articles` | Daftar artikel dan audiensnya |
| `GET /forge/admin/preview/search` | Pratinjau pencarian sebagai klien tertentu |
| `GET /forge/admin/questions` | Pertanyaan tak terjawab |
| `GET /forge/admin/stats` | Angka dasbor 7 hari |
| `GET /forge/admin/sync-runs` | Riwayat eksekusi sinkronisasi tenant |
| `GET /forge/admin/budget` | Ringkasan anggaran LLM bulanan & kuota harian tenant |
| `POST /forge/admin/demo/load` dan `/demo/clear` | Muat dan hapus data demo |

Panggilan dari portal (semua diawali `/portal/{slug}` kecuali health check):

| Alamat | Fungsi |
|---|---|
| `GET /public-info` | Metadata publik portal (validasi slug) |
| `POST /auth/request-link` | Kirim link masuk (respons netral) |
| `GET /auth/verify` | Tukar link dengan sesi (`httpOnly` cookie) |
| `GET /auth/demo-personas` | Daftar persona demo (khusus tenant `demo_mode`) |
| `POST /auth/demo-login` | Masuk 1-klik sebagai persona demo (`is_demo = true`) |
| `POST /auth/logout` | Keluar |
| `GET /me` | Data pengguna, organisasi, bahasa |
| `PATCH /me` | Perbarui preferensi bahasa (`en` / `id`) |
| `GET /home` | Isi beranda |
| `GET /search` | Pencarian tersaring audiens |
| `GET /articles/{id}` | Isi artikel + status feedback |
| `POST /articles/{id}/feedback` | Membantu atau tidak |
| `POST /chat` | Kirim pertanyaan ke asisten AI (multi-turn, konteks tersaring) |
| `GET /conversations` | Riwayat percakapan |
| `POST /requests` | Buat permintaan ke JSM (`201`) |
| `GET /requests` | Daftar permintaan (`refresh=1` untuk status live JSM) |
| `GET /health` | Cek kesehatan server (tanpa awalan slug) |
| `GET /health/db` | Cek konektivitas database PostgreSQL (tanpa awalan slug) |

## 11. Sambungan ke Atlassian

Yang diambil dan dikirim:

| Kebutuhan | Dari mana | Kapan |
|---|---|---|
| Daftar halaman di ruang KB | Confluence | Tiap sinkron |
| Label tiap halaman | Confluence | Tiap sinkron |
| Isi halaman | Confluence | Tiap sinkron, hanya halaman yang berubah |
| Daftar organisasi JSM | JSM | Tiap sinkron |
| Anggota tiap organisasi | JSM | Tiap sinkron |
| Membuat request atas nama pelanggan | JSM | Saat klien mengirim permintaan |
| Membuat data demo | Confluence dan JSM | Saat admin menekan Muat data demo |

Cara kerja kartu identitas dan token, menurut dokumentasi Forge:
- Setiap panggilan Forge ke server kita membawa FIT sebagai bearer token. Server wajib memeriksanya, termasuk memastikan ID app sama dengan ID app kita.
- Bila diaktifkan di manifest, panggilan juga membawa token sistem pada header x-forge-oauth-system. Token ini dipakai server untuk memanggil REST API Atlassian. Masa berlakunya dijamin minimal 2 jam.
- Alamat dasar API Atlassian diambil dari klaim app.apiBaseUrl di dalam FIT, bukan dari alamat site.
- Trigger terjadwal Forge dan web trigger bisa diarahkan langsung ke server kita lewat modul endpoint.
- Rencana kita: trigger terjadwal tiap jam memanggil server sehingga server selalu punya token yang masih berlaku untuk tiap tenant. Web trigger dipakai untuk sinkron sekarang.

Kerangka manifest.yml (acuan awal, sesuaikan dengan hasil forge create dan jalankan forge lint):

```yaml
modules:
  endpoint:
    - key: kb-endpoint-sync
      remote: kb-backend
      route:
        path: /forge/sync
      auth:
        appSystemToken:
          enabled: true
  scheduledTrigger:
    - key: kb-sync-hourly
      endpoint: kb-endpoint-sync
      interval: hour
  webtrigger:
    - key: kb-sync-now
      endpoint: kb-endpoint-sync
remotes:
  - key: kb-backend
    baseUrl:
      default: https://api.contoh-domain.com
permissions:
  scopes:
    - read:app-system-token
    - read:app-user-token
    - read:page:confluence
    - read:space:confluence
    - read:servicedesk:jira-service-management
    - read:servicedesk.organization:jira-service-management
    - read:organization.user:jira-service-management
    - read:servicedesk.customer:jira-service-management
    - read:customer:jira-service-management
```

Catatan manifest:
- Modul halaman admin di Confluence ditambahkan setelah memilih modul yang tepat dari daftar modul Confluence di dokumentasi. Untuk konsol admin yang memanggil server lewat tampilan Forge, endpoint-nya butuh pengaturan auth sendiri.
- Scope untuk membaca label Confluence, membuat request JSM, dan membuat data demo belum dipastikan namanya. Cari di halaman scope Confluence dan JSM.
- Menambah entri remotes atau memperluas scope pada manifest menyebabkan peningkatan versi mayor saat deploy. Selesaikan daftar scope sedini mungkin supaya tidak ada pembaruan paksa di tengah masa penjurian.
- Izin JSM tetap berlaku di atas scope. Pengguna app di JSM harus punya hak yang cukup.

## 12. Keamanan dan biaya

Keamanan:
- Default deny untuk artikel, penyaringan di database sebelum teks menyentuh AI.
- Link masuk berumur pendek (disarankan 15 menit), sekali pakai, hanya hash disimpan. Sesi memakai cookie httpOnly dan secure.
- Respons login sama untuk email dikenal dan tidak dikenal. Ada pembatasan jumlah percobaan per alamat IP dan per email.
- Setiap panggilan Forge diverifikasi lewat FIT. Server menolak panggilan lain ke alamat /forge.
- Token sistem disimpan terenkripsi.
- Teks artikel dianggap data, bukan perintah. AI tidak diberi alat apa pun, hanya menerima teks dan menghasilkan teks.
- Semua kueri membawa tenant_id.
- Pemberitahuan privasi di pengaturan: isi artikel yang boleh dilihat klien dikirim ke penyedia AI untuk membuat jawaban. Admin bisa mematikan asisten dan portal tetap berfungsi sebagai pencarian.

Biaya dan perlindungan penyalahgunaan (penting karena juri akan memasang app di site mereka sampai 3 Februari):
- Batas pertanyaan AI per tenant per hari (bawaan 200) dan per pengguna per jam.
- Batas ukuran artikel dan jumlah artikel yang disinkron per tenant.
- Batas anggaran harian di akun LLM, dengan notifikasi bila mendekati.
- Pendaftaran tenant otomatis hanya dari panggilan FIT valid, bukan dari internet bebas.

## 13. Pengujian

Tes otomatis wajib ada:
1. Tes kebocoran: untuk setiap pasangan (klien X, artikel khusus klien Y), pencarian, halaman artikel, dan konteks asisten tidak boleh mengembalikan judul atau isi artikel itu.
2. Tes label: artikel tanpa label tidak tampil, internal tidak tampil, label dicabut membuat artikel hilang setelah sinkron.
3. Tes login: link dipakai dua kali ditolak, link kedaluwarsa ditolak, email tak dikenal tidak membocorkan apa pun.
4. Tes FIT: panggilan tanpa token, token palsu, dan token untuk app lain ditolak.
5. Tes banyak organisasi: pengguna di dua organisasi melihat gabungan artikelnya.

Tes manual sebelum submit:
- Pasang app dari link instalasi di site Atlassian yang benar-benar baru memakai akun lain, ikuti instruksi juri persis, dan jalankan seluruh alur dari nol.
- Coba bobol sendiri: ubah ID artikel di alamat, ubah alamat slug, ganti cookie.
- Uji 20 pengguna bersamaan secara ringan.
- Matikan layanan AI sementara dan pastikan portal tetap jalan sebagai pencarian.

Daftar periksa demo (jalankan sebelum merekam video): data demo sudah dimuat, tiga klien bisa login, artikel tanpa label dan internal ada, VPN Alfa tidak terlihat oleh Beta, asisten menjawab dalam bahasa Indonesia, request muncul di antrean JSM.

## 14. Tutorial memulai (hari pertama, Kamis 3 Desember)

Setiap orang mengerjakan bagiannya sendiri. Kalau ada langkah yang macet lebih dari 30 menit, catat di Notion dan lanjut ke langkah lain. Malam ini rapat 15 menit untuk memeriksa tiga hal: app Forge contoh sudah terpasang, backend sudah hidup di alamat publik, dan Notion sudah rapi.

### Albani

Langkah A. Akun lomba (P01)
1. Buka https://codegeist2026.devpost.com/ dan klik Join hackathon.
2. Masuk atau buat akun Devpost dan isi profil dengan nama asli.
3. Minta Agung dan Zanuar mendaftar juga.

Langkah B. Baca aturan lomba (P02)
1. Buka https://codegeist2026.devpost.com/rules.
2. Baca bagian Eligibility, Requirements, Judging Criteria, dan Submission, lalu bandingkan dengan bagian 3 dokumen ini.
3. Tandai tiga hal berisiko: semua materi wajib bahasa Inggris, link instalasi untuk juri, dan syarat proyek harus berjalan di Forge.

Langkah C. Notion (P07)
1. Ikuti langkah impor di bagian 15.
2. Pastikan Agung dan Zanuar sudah diundang ke workspace dengan nama yang sama seperti di CSV.

Langkah D. Rapat harian (P08)
1. Sepakati jam rapat 15 menit setiap hari.
2. Aturan: tugas baru dianggap Selesai bila bagian Selesai bila terpenuhi dan dicek orang lain.

Langkah E. Belajar dan gaya visual (L03 dan D01)
1. Baca bagian 2 dan bagian 5 dokumen ini lalu ceritakan dua kejadian: Bima mencari artikel, dan Dina menekan Sinkron.
2. Kumpulkan 8 contoh tampilan pusat bantuan yang rapi, tentukan tiga kata sifat gaya, satu warna utama, dan satu keluarga huruf.

### Agung

Langkah A. Site developer Atlassian (P03), kerjakan lebih dulu karena yang lain butuh aksesnya
1. Buat akun Atlassian di https://id.atlassian.com/signup bila belum punya.
2. Buat site developer gratis lewat panduan Getting started with Forge. Batas site developer biasa: Confluence 5 pengguna dan JSM 1 agent. Alternatif: setelah Forge CLI terpasang, `forge install --demo-site` membuat site demo dengan data contoh yang aktif 90 hari.
3. Tambahkan produk Confluence dan Jira Service Management.
4. Buat ruang Confluence bernama Panduan Klien dan project JSM bernama Support.
5. Undang Albani dan Zanuar. Karena JSM hanya 1 agent, bagi akses bergantian.

Langkah B. Alat di laptop (P04)
1. Pasang Node.js versi LTS (cek versi yang diminta dokumentasi Forge) dan Git.
2. Jalankan `npm install -g @forge/cli`, lalu `forge --version`.
3. Jalankan `forge login`. Terminal meminta email Atlassian dan API token. Buat token di halaman akun Atlassian.
4. Simpan token di password manager, bukan di Notion atau GitHub.

Langkah C. Repo (P05)
1. Buat repo private bernama axentra di GitHub.
2. Clone, lalu buat folder forge-app, backend, dan portal.
3. Buat .gitignore yang mengecualikan node_modules dan .env.
4. Undang Albani dan Zanuar. Aturan cabang: main untuk yang stabil, satu cabang per tugas, setiap perubahan ditinjau satu orang lain.

Langkah D. App Forge contoh (P06)
1. Masuk ke folder forge-app dan jalankan `forge create`. Beri nama app Axentra dan pilih template Confluence yang sederhana.
2. Jalankan `forge deploy`, lalu `forge install` dan pilih Confluence dan site developer.
3. Buka Confluence dan pastikan app muncul.
4. Setiap kali mengubah manifest.yml atau scope, jalankan deploy lagi dan `forge install --upgrade`. Bila ada error, jalankan `forge lint`.

Langkah E. Pertanyaan ke Devpost (P09)
1. Buka tab Discussions pada halaman lomba.
2. Tulis topik baru: Hello, we are building a Forge app for Jira Service Management and Confluence. The Atlassian integration (sync, admin console, request creation) runs through Forge, and we use Forge Remote to call our own Node.js backend with a PostgreSQL database for a customer-facing portal. Does this meet the requirement that the project must run on Atlassian Forge?
3. Pantau jawabannya setiap hari dan catat di Notion.

Lalu mulai L01 (memahami Forge).

### Zanuar

Langkah A. Backend dasar (B01)
1. Di folder backend jalankan `npm init`, lalu `npm i express pg zod pino cors helmet`.
2. Buat folder src/routes, src/services, dan src/db.
3. Buat penangan kesalahan seragam dan alamat /health yang menjawab ok.

Langkah B. Server di Render (H01)
1. Buat akun di render.com dan hubungkan GitHub. Putuskan dulu siapa yang membayar karena butuh kartu pembayaran.
2. Pilih New lalu Web Service dan pilih repo axentra.
3. Root Directory backend, Runtime Node, Build Command `npm install`, Start Command sesuai file awal (misalnya `node src/index.js`).
4. Pilih paket berbayar terkecil supaya tidak tidur dan pilih wilayah (Singapura atau Amerika sama-sama cukup).
5. Deploy dan buka https://nama-app.onrender.com/health.

Langkah C. PostgreSQL di laptop (H03)
1. Jalankan `docker run --name axentra-db -e POSTGRES_PASSWORD=dev -e POSTGRES_DB=axentra -p 5432:5432 -d postgres:16`, atau pasang PostgreSQL langsung.
2. Alamat koneksi lokal: postgres://postgres:dev@localhost:5432/axentra.
3. Simpan di file .env (tidak di-commit) dan buat .env.example tanpa nilai.

Langkah D. Alamat tetap (H09)
1. Catat alamat backend di halaman Akses dan tautan di Notion, tanpa password.
2. Kirim alamat itu ke Agung secepatnya karena dipakai di manifest Forge untuk uji cepat S1.

### Catatan penting untuk semua

- App Forge di site developer berjalan di lingkungan development. Link instalasi untuk juri baru bisa dibuat setelah deploy ke production (`forge deploy -e production`), lalu di Developer Console buka Distribution, pilih Sharing, dan pilih produk yang dipakai.
- Orang yang memasang lewat link harus admin site, dan Confluence serta JSM keduanya harus ada di site itu.
- Selama pengembangan, backend sebaiknya sudah di-deploy ke hosting dan bukan di laptop, karena Forge memanggil server dari internet. Terowongan (tunnel) dengan alamat yang berganti-ganti akan merepotkan.
- Cara membedakan alamat backend development dan production perlu dicek di dokumentasi remotes sebelum deploy production pertama.
- Jangan simpan password, token, atau kunci API di Notion maupun GitHub.

## 15. Manajemen proyek di Notion

Struktur workspace:

| Halaman atau database | Isinya |
|---|---|
| Beranda | Tujuan proyek, hitung mundur ke 21 Desember, tautan ke halaman di bawah, empat titik pemeriksaan (M1, M2, M3, submit) |
| Tugas (database) | 105 tugas dari file CSV |
| Uji coba cepat (database) | Delapan spike beserta hasil dan keputusan |
| Keputusan (database) | Apa, kenapa, siapa, tanggal |
| Risiko (database) | Risiko, kemungkinan, dampak, rencana cadangan |
| Catatan harian | Satu halaman per hari: selesai, macet, rencana besok |
| Aturan lomba | Ringkasan Rules (bagian 3 dokumen ini) |
| Kamus | Salinan bagian 1 dokumen ini |
| Akses dan tautan | Tautan penting (repo, hosting, Developer Console, link instalasi, Devpost). Jangan simpan password atau kunci rahasia |

Properti database Tugas (sama dengan kolom di CSV):

| Properti | Jenis di Notion | Isi |
|---|---|---|
| Nama | Title | Kode dan judul tugas |
| Fase | Select | 00 Persiapan sampai 12 Setelah submit |
| Bagian | Select | Forge, Backend, Database, Server, Portal, Konsol admin, Desain, Dokumen, Video, Manajemen, Belajar |
| Person | Person | Albani Rajata Malik, Agung Nugroho, Zanuar Aldi Syahputra |
| Status | Status | Belum mulai, Sedang dikerjakan, Menunggu, Selesai |
| Prioritas | Select | Tinggi, Sedang, Rendah |
| Mulai dan Tenggat | Date | Jendela pengerjaan |
| Estimasi Jam | Number | Perkiraan jam |
| Selesai Bila | Text | Tanda berhasil |
| Kerjakan Setelah | Text | Kode tugas yang harus selesai lebih dulu |
| Deskripsi | Text | Apa dan kenapa tugas ini |
| Tutorial | Text | Langkah bernomor, kalau macet, dan referensi |

Cara impor:
1. Di Notion buat halaman baru, pilih Import, lalu CSV, dan pilih Axentra_Tugas_Notion.csv.
2. Setelah masuk, ubah jenis properti sesuai tabel di atas. Untuk Person, nama di akun Notion masing-masing harus sama dengan nama di CSV. Bila ada yang tidak cocok, ubah sel itu dengan memilih orangnya manual atau samakan namanya.
3. Buka satu tugas dan pastikan Deskripsi dan Tutorial tampil di bagian properti, dengan langkah bernomor per baris.
4. Bila ingin tutorial tampil di badan halaman, salin teks kolom Tutorial ke badan halaman (opsional).

Tampilan yang dibuat:
1. Papan menurut Status.
2. Hari ini: Tenggat hari ini atau lebih awal dan Status bukan Selesai.
3. Kalender menurut Tenggat.
4. Timeline menurut Mulai dan Tenggat.
5. Per orang: dikelompokkan menurut Person.
6. Prioritas Tinggi saja untuk memantau jalur kritis.

Kebiasaan kerja:
- Rapat 15 menit tiap hari: kemarin selesai apa, hari ini mengerjakan apa, apa yang menghalangi.
- Tugas hanya Selesai bila Selesai bila terpenuhi dan dicek orang lain.
- Keputusan penting dicatat di database Keputusan.
- Ubah Status sendiri begitu mulai dan selesai.
- Tinjau milestone pada 11, 16, dan 19 Desember. Bila mundur lebih dari sehari, jalankan urutan pemotongan di bagian 20.

## 16. To-do list lengkap

Daftar ini dibuat dari file Axentra_Tugas_Notion.csv. Format: kode, judul, siapa, jendela waktu. Tanda Rendah berarti boleh dilewati bila mepet.

**00 Persiapan** (3 sampai 8 Des)

- [ ] P01 Daftar Devpost dan gabung lomba (Albani, 3 Des)
- [ ] P02 Baca aturan lomba dan catat ringkasan di Notion (Albani, 3 Des)
- [ ] P03 Buat akun Atlassian dan site developer (Agung, 3 Des)
- [ ] P04 Pasang Node.js, Git, dan Forge CLI (Agung, 3 Des)
- [ ] P05 Buat repo GitHub dan struktur folder (Agung, 3 Des)
- [ ] P06 Deploy app Forge contoh ke site developer (Agung, 3 sampai 4 Des)
- [ ] P07 Siapkan Notion - tampilan dan kebiasaan kerja (Albani, 3 Des)
- [ ] P08 Bagi peran dan jadwalkan rapat harian (Albani, 3 Des)
- [ ] P09 Tanya soal Forge Remote di Discussions Devpost (Agung, 3 sampai 4 Des)
- [ ] P10 Buat akun layanan pendukung - email dan LLM (Zanuar, 6 sampai 8 Des)

**01 Belajar dasar** (3 sampai 7 Des)

- [ ] L01 Pahami Forge dalam bahasa sederhana (Agung, 3 sampai 4 Des)
- [ ] L02 Pahami Forge Remote dan kartu identitas FIT (Agung, 4 sampai 5 Des)
- [ ] L03 Pahami arsitektur Axentra dari ujung ke ujung (Albani, 3 sampai 4 Des)
- [ ] L04 Pahami label Confluence dan audiens (Albani, 4 Des)
- [ ] L05 Pahami organisasi dan pelanggan di JSM (Albani, 4 sampai 5 Des)
- [ ] L06 Pahami database Axentra (Zanuar, 6 sampai 7 Des)

**02 Uji cepat** (4 sampai 5 Des)

- [ ] S1 Uji cepat - Forge memanggil server kita (Agung, 4 Des)
- [ ] S2 Uji cepat - server memeriksa FIT dan menolak yang palsu (Zanuar, 4 sampai 5 Des)
- [ ] S3 Uji cepat - server membaca Confluence dengan token sistem (Zanuar, 4 sampai 5 Des)
- [ ] S4 Uji cepat - server membaca organisasi dan anggota JSM (Zanuar, 5 Des)
- [ ] S5 Uji cepat - server membuat request JSM atas nama pelanggan (Zanuar, 5 Des)
- [ ] S6 Uji cepat - link instalasi bisa dipakai akun lain (Agung, 4 sampai 5 Des)
- [ ] S7 Uji cepat - cek event Confluence untuk memicu sinkron (Agung, 5 Des, Rendah)
- [ ] S8 Keputusan setelah uji cepat (Albani, 5 Des)

**03 Server dan database** (3 sampai 12 Des)

- [ ] H01 Buat layanan hosting backend di Render (Zanuar, 3 sampai 4 Des)
- [ ] H02 Buat database PostgreSQL di Render (Zanuar, 4 Des)
- [ ] H03 Pasang PostgreSQL di laptop untuk pengembangan (Zanuar, 3 Des)
- [ ] H04 Buat file migrasi dan jalankan di database lokal (Zanuar, 6 Des)
- [ ] H05 Jalankan migrasi di database Render (Zanuar, 7 Des)
- [ ] H06 Hubungkan backend ke database dan uji kueri (Zanuar, 7 sampai 8 Des)
- [ ] H07 Atur variabel lingkungan dan rahasia (Zanuar, 6 Des)
- [ ] H08 Aktifkan backup dan pantauan database (Zanuar, 11 sampai 12 Des)
- [ ] H09 Catat alamat tetap dan pastikan HTTPS (Zanuar, 3 sampai 4 Des)

**04 Desain dan UI** (3 sampai 13 Des)

- [ ] D01 Kumpulkan referensi dan tentukan gaya visual (Albani, 3 sampai 4 Des)
- [ ] D02 Buat wireframe portal klien (Albani, 4 sampai 6 Des)
- [ ] D03 Buat wireframe konsol admin (Albani, 5 sampai 7 Des)
- [ ] D04 Buat design system - warna, huruf, tombol, kartu (Albani, 5 sampai 6 Des)
- [ ] D05 Desain tampilan akhir layar portal klien (Albani, 7 sampai 9 Des, Rendah)
- [ ] D06 Siapkan proyek portal React dengan data tiruan (Albani, 6 sampai 7 Des)
- [ ] D07 Bangun layar Masuk dan Link tidak valid (Albani, 7 sampai 8 Des)
- [ ] D08 Bangun layar Beranda (Albani, 8 sampai 9 Des)
- [ ] D09 Bangun layar Hasil pencarian dan halaman Artikel (Albani, 9 sampai 10 Des)
- [ ] D10 Bangun layar Asisten (Albani, 10 sampai 11 Des)
- [ ] D11 Bangun layar Buat permintaan, Sukses, dan Permintaan saya (Albani, 11 sampai 12 Des)
- [ ] D12 Bangun layar Profil dan pengganti bahasa (Albani, 12 Des, Rendah)
- [ ] D13 Bangun keadaan kosong, memuat, dan error di semua layar (Albani, 12 sampai 13 Des)
- [ ] D14 Desain tampilan akhir konsol admin (Albani, 9 sampai 12 Des, Rendah)

**05 Backend dan sinkron** (3 sampai 11 Des)

- [ ] B01 Susun struktur backend Express (Zanuar, 3 sampai 4 Des)
- [ ] B02 Verifikasi FIT di semua alamat Forge (Zanuar, 6 sampai 7 Des)
- [ ] B03 Pendaftaran tenant otomatis (Zanuar, 7 sampai 8 Des)
- [ ] B04 Simpan dan segarkan token sistem (Zanuar, 8 Des)
- [ ] B05 Sinkron artikel dari Confluence (Zanuar, 7 sampai 9 Des)
- [ ] B06 Ubah isi halaman menjadi teks polos (Zanuar, 8 sampai 9 Des)
- [ ] B07 Terjemahkan label menjadi audiens (Zanuar, 9 sampai 10 Des)
- [ ] B08 Tangani artikel dihapus dan label dicabut (Zanuar, 10 Des)
- [ ] B09 Sinkron organisasi dan anggota JSM (Zanuar, 8 sampai 10 Des)
- [ ] B10 Buat fungsi penyaring audiens tunggal (Zanuar, 10 sampai 11 Des)
- [ ] B11 Tes kebocoran otomatis (Zanuar, 10 sampai 11 Des)
- [ ] B12 Riwayat sinkron dan tombol Sinkron sekarang (Agung, 8 sampai 10 Des)
- [ ] B13 Pasang CI dasar di GitHub (Agung, 6 sampai 7 Des)
- [ ] M1 Milestone M1 - sinkron dan penyaringan jalan (Albani, 11 Des)

**06 Integrasi portal** (11 sampai 16 Des)

- [ ] I01 API login - kirim link, verifikasi, sesi, keluar (Zanuar, 11 sampai 13 Des)
- [ ] I02 Kirim email link masuk (Agung, 11 sampai 12 Des)
- [ ] I03 Pembatasan percobaan login (Agung, 12 sampai 13 Des)
- [ ] I04 API beranda, pencarian, artikel, dan umpan balik (Zanuar, 12 sampai 14 Des)
- [ ] I05 Hubungkan layar Masuk, Beranda, Pencarian, dan Artikel ke API nyata (Albani, 13 sampai 16 Des)

**07 Asisten dan eskalasi** (12 sampai 16 Des)

- [ ] A01 Rangkai prompt dan panggilan LLM dengan konteks tersaring (Zanuar, 12 sampai 14 Des)
- [ ] A02 API chat dan penyimpanan percakapan (Zanuar, 14 sampai 15 Des)
- [ ] A03 Deteksi tidak ditemukan dan cadangan bila AI gagal (Zanuar, 14 sampai 15 Des)
- [ ] A04 Batas pemakaian AI (Agung, 14 sampai 15 Des)
- [ ] A05 API permintaan dan pembuatan request JSM (Zanuar, 14 sampai 15 Des)
- [ ] A06 Hubungkan layar Asisten dan Permintaan ke API nyata (Albani, 14 sampai 16 Des)
- [ ] M2 Milestone M2 - alur klien dari awal sampai akhir (Albani, 16 Des)

**08 Konsol admin** (7 sampai 16 Des)

- [ ] K01 Pilih modul halaman admin dan buat kerangka Forge (Agung, 7 sampai 9 Des)
- [ ] K02 Bangun wizard pengaturan awal (Agung, 9 sampai 11 Des)
- [ ] K03 Bangun halaman Organisasi (Agung, 11 sampai 12 Des)
- [ ] K04 Bangun halaman Artikel dan filter Tanpa label (Agung, 12 sampai 13 Des)
- [ ] K05 Bangun Lihat sebagai klien (Agung, 13 sampai 14 Des)
- [ ] K06 Bangun halaman Pertanyaan tak terjawab (Agung, 14 Des)
- [ ] K07 Bangun dasbor angka (Agung, 14 sampai 15 Des, Rendah)
- [ ] K08 Bangun halaman Pengaturan (Agung, 15 sampai 16 Des)

**09 Demo dan juri** (15 sampai 20 Des)

- [ ] J01 Skrip pembuat data demo di Confluence dan JSM (Agung, 15 sampai 18 Des)
- [ ] J02 Mode demo cadangan (Zanuar, 16 sampai 18 Des)
- [ ] J03 Tombol Muat dan Hapus data demo (Agung, 18 Des)
- [ ] J04 Tulis instruksi instalasi untuk juri (bahasa Inggris) (Albani, 17 sampai 18 Des)
- [ ] J05 Pasang perlindungan biaya dan penyalahgunaan (Agung, 16 sampai 17 Des)
- [ ] J06 Buat link instalasi production (Agung, 17 sampai 18 Des)
- [ ] J07 Uji dari site Atlassian baru dengan akun lain (Albani, 19 Des)
- [ ] M3 Milestone M3 - seluruh alur jalan di site bersih (Albani, 19 Des)
- [ ] J08 Opsional - Rovo agent Audience Auditor dan modul MCP (Agung, 19 sampai 20 Des, Rendah)

**10 Poles dan uji** (17 sampai 20 Des)

- [ ] Q01 Coba membobol izin secara manual (Zanuar, 17 sampai 19 Des)
- [ ] Q02 Uji beban ringan (Zanuar, 18 sampai 19 Des)
- [ ] Q03 Perbaiki bug dari semua uji (Agung, 19 sampai 20 Des)
- [ ] Q04 Poles desain dan teks (Albani, 17 sampai 19 Des)
- [ ] Q05 Pasang pemantauan server (Agung, 18 sampai 19 Des)
- [ ] Q06 Bekukan kode dan deploy production terakhir (Agung, 20 Des)

**11 Video dan submit** (17 sampai 21 Des)

- [ ] V01 Tulis skrip video (bahasa Inggris) (Albani, 17 sampai 18 Des)
- [ ] V02 Rekam dan edit video tanpa musik berhak cipta (Agung, 20 sampai 21 Des)
- [ ] V03 Unggah ke YouTube secara publik (Albani, 21 Des)
- [ ] V04 Tulis deskripsi proyek dan penjelasan teknologi (bahasa Inggris) (Albani, 18 sampai 21 Des)
- [ ] V05 Pilih kategori dan bonus (Albani, 21 Des)
- [ ] V06 Uji link instalasi terakhir kali (Agung, 21 Des)
- [ ] V07 Submit di Devpost dan cek diterima (Albani, 21 Des)

**12 Setelah submit** (22 Des sampai 15 Feb 2027)

- [ ] X01 Jaga server sampai 15 Februari 2027 dan pantau biaya (Zanuar, 22 Des sampai 15 Feb 2027)
- [ ] X02 Siapkan orang yang memantau email Devpost dan menjawab juri (Albani, 22 Des sampai 15 Feb 2027)

## 17. Jadwal harian

Tabel ini menunjukkan kode tugas yang jendela waktunya mencakup hari itu, per orang. Detail tiap tugas ada di CSV. Tugas jangka panjang X01 dan X02 (22 Desember sampai 15 Februari 2027) tidak ditampilkan.

| Tanggal | Titik penting | Albani | Agung | Zanuar |
|---|---|---|---|---|
| Kam 3 Des | Mulai semua tugas, rapat malam | P01, P02, P07, P08, L03, D01 | P03, P04, P05, P06, P09, L01 | H01, H03, H09, B01 |
| Jum 4 Des |  | L03, L04, L05, D01, D02 | P06, P09, L01, L02, S1, S6 | S2, S3, H01, H02, H09, B01 |
| Sab 5 Des | Keputusan setelah uji cepat (S8) | L05, S8, D02, D03, D04 | L02, S6, S7 | S2, S3, S4, S5 |
| Min 6 Des |  | D02, D03, D04, D06 | B13 | P10, L06, H04, H07, B02 |
| Sen 7 Des |  | D03, D05, D06, D07 | B13, K01 | P10, L06, H05, H06, B02, B03, B05 |
| Sel 8 Des |  | D05, D07, D08 | B12, K01 | P10, H06, B03, B04, B05, B06, B09 |
| Rab 9 Des |  | D05, D08, D09, D14 | B12, K01, K02 | B05, B06, B07, B09 |
| Kam 10 Des |  | D09, D10, D14 | B12, K02 | B07, B08, B09, B10, B11 |
| Jum 11 Des | Milestone M1 | D10, D11, D14, M1 | I02, K02, K03 | H08, B10, B11, I01 |
| Sab 12 Des |  | D11, D12, D13, D14 | I02, I03, K03, K04 | H08, I01, I04, A01 |
| Min 13 Des |  | D13, I05 | I03, K04, K05 | I01, I04, A01 |
| Sen 14 Des |  | I05, A06 | A04, K05, K06, K07 | I04, A01, A02, A03, A05 |
| Sel 15 Des |  | I05, A06 | A04, K07, K08, J01 | A02, A03, A05 |
| Rab 16 Des | Milestone M2 | I05, A06, M2 | K08, J01, J05 | J02 |
| Kam 17 Des |  | J04, Q04, V01 | J01, J05, J06 | J02, Q01 |
| Jum 18 Des |  | J04, Q04, V01, V04 | J01, J03, J06, Q05 | J02, Q01, Q02 |
| Sab 19 Des | Milestone M3 | J07, M3, Q04, V04 | J08, Q03, Q05 | Q01, Q02 |
| Min 20 Des | Kode beku | V04 | J08, Q03, Q06, V02 | - |
| Sen 21 Des | Submit | V03, V04, V05, V07 | V02, V06 | - |

Beban per orang (perkiraan dari estimasi jam di CSV):

| Orang | Jumlah tugas | Total jam | Hari dengan beban di atas 9 jam |
|---|---|---|---|
| Albani | 36 | 104 | tidak ada |
| Agung | 33 | 98 | 20 Des |
| Zanuar | 36 | 110,5 | 8 Des, 10 Des, 14 Des |

Catatan: beban harian dihitung dengan membagi jam tiap tugas rata ke seluruh jendela waktunya, jadi ini hanya perkiraan kasar. Hari tersibuk Zanuar jatuh pada rantai backend sebelum M1. Agung punya waktu longgar pada 6 sampai 10 Desember dan bisa mengambil B02 dan B04 (sekitar 6 jam) bila Zanuar kewalahan.

## 18. Pembagian peran

| Orang | Peran | Tanggung jawab utama |
|---|---|---|
| Albani Rajata Malik | PM dan frontend | Notion dan rapat harian, desain, seluruh layar portal dan penyambungannya ke API, instruksi juri, uji dari site baru, video, deskripsi, dan submit di Devpost |
| Agung Nugroho | Full stack (Forge, frontend, backend, server) | Site dan app Forge, uji cepat Forge dan link instalasi, seluruh konsol admin, skrip data demo, link instalasi production, email login, batas pemakaian AI, perlindungan biaya, pemantauan server, rekam video |
| Zanuar Aldi Syahputra | Backend dan server | Server dan database di Render, migrasi, verifikasi FIT, tenant, token, sinkron artikel dan organisasi, mesin izin dan tes kebocoran, API login, portal, asisten, dan eskalasi ke JSM |

Aturan kerja bersama:
- S1 dikerjakan Agung dan Zanuar bersama karena Forge memanggil server dan server memeriksa kartu identitas.
- Tugas I05 (menyambungkan layar portal ke API) dikerjakan Albani dan Zanuar bersama pada sesi pertama karena menyentuh cookie dan CORS di sisi server.
- Agung adalah cadangan untuk Zanuar di sisi backend dan server, dan Albani adalah cadangan untuk Agung di sisi tampilan konsol admin.
- Setiap perubahan kode ditinjau satu orang lain sebelum digabung ke main.
- Keputusan teknis yang mengubah rencana dicatat di database Keputusan di Notion.

## 19. Bahan untuk juri (wajib bahasa Inggris)

> Panduan instalasi dan pengujian final untuk juri tersedia di [`JUDGING_INSTRUCTIONS.md`](./JUDGING_INSTRUCTIONS.md).

Instruksi instalasi untuk juri (kerangka awal):
1. Prasyarat: site Atlassian Cloud dengan Confluence dan Jira Service Management, dan akun yang menjadi admin site. Instalasi butuh admin site.
2. Buka link instalasi di browser dan pilih site. Pasang di Confluence dan JSM jika diminta memilih kedua produk.
3. Buka Axentra dari menu aplikasi Confluence. Ikuti wizard dengan empat langkah.
4. Tekan Load demo data. Tunggu sampai muncul ringkasan.
5. Buka tautan portal yang ditampilkan dan masuk dengan magic link demo untuk klien Alpha, Beta, dan Gamma.
6. Skenario uji yang disarankan: cari "VPN" sebagai Alpha dan sebagai Beta, bandingkan hasil, coba tanya asisten dalam bahasa Indonesia, buat permintaan, lalu lihat request di antrean JSM.
7. Tautan ke video dan kontak jika ada masalah.

Deskripsi proyek (kerangka): masalah, siapa penggunanya, apa yang ditawarkan, bagaimana cara kerjanya (Forge, Confluence, JSM, backend), apa yang membedakan dari yang sudah ada.

Penjelasan teknologi utama: modul Forge yang dipakai, API Atlassian yang dipanggil (Confluence dan JSM), cara server memverifikasi FIT, dan bagaimana izin per klien ditegakkan.

Skrip video (kurang dari 5 menit, bahasa Inggris):
- 0:00 sampai 0:30: masalah. Satu perusahaan, tiga klien, satu knowledge base, tidak ada cara resmi membatasi artikel per klien.
- 0:30 sampai 1:30: admin memberi label, menekan Sync, dan menetapkan kode organisasi.
- 1:30 sampai 3:30: klien Alpha dan Beta masuk, mencari hal yang sama, mendapat hasil berbeda. Alpha mencoba membuka artikel Beta dan tidak menemukannya. Asisten menjawab dalam bahasa Indonesia dengan sumber. Pertanyaan tak terjawab menjadi request JSM. Admin membuka View as client dan dashboard.
- 3:30 sampai 4:30: teknis singkat: filter di database sebelum AI, Forge, FIT, tes kebocoran otomatis.
- 4:30 sampai 5:00: dampak dan siapa yang menggunakannya.
- Hindari logo atau musik berhak cipta. Gunakan musik bebas hak cipta atau tanpa musik.

Kategori final: **Apps for Business Teams**. *(Bonus Rovo agent dan Atlassian MCP tidak disertakan pada submission ini karena modul tersebut tidak dibangun di `forge_axentra/manifest.yml`.)*

## 20. Risiko dan rencana cadangan

Spike dan cadangannya:

| Spike | Pertanyaan | Bila gagal |
|---|---|---|
| S1 | Forge bisa memanggil server kita lewat web trigger dan trigger terjadwal | Fondasi, tidak ada cadangan. Cari contoh resmi Forge Remote dan tanya di forum developer |
| S2 | Server bisa memeriksa FIT dan menolak yang palsu | Ikuti panduan verifikasi di dokumentasi, minta bantuan forum |
| S3 | Server bisa membaca halaman, label, dan isi Confluence dengan token sistem | Panggil Confluence dari fungsi Forge dan kirim hasilnya ke server |
| S4 | Server bisa membaca organisasi dan anggota JSM | Admin memetakan organisasi dan anggota secara manual di konsol admin |
| S5 | Server bisa membuat request JSM atas nama pelanggan portal-only | Request dibuat atas nama app, email pelanggan ditulis di deskripsi |
| S6 | Link instalasi bisa dipakai dari akun dan site lain | Cari penyebab di Developer Console, pastikan sudah deploy ke production dan distribusi disetel Sharing |
| S7 | Event Confluence bisa memicu sinkron (prioritas Rendah) | Hanya sinkron terjadwal dan tombol manual |

Risiko lain:

| Risiko | Mitigasi |
|---|---|
| Aturan "berjalan di Forge" ditafsirkan ketat | Bertanya di Discussions, jaga bagian Atlassian tetap di dalam Forge, siapkan penjelasan arsitektur |
| Kebocoran artikel antar klien | Default deny, satu fungsi penyaring, tes otomatis, log akses |
| Juri tidak bisa membuat data demo di site mereka | Mode demo cadangan dengan klien dan organisasi contoh di database kita, plus instruksi manual |
| Server mati saat penjurian | Hosting stabil, pantauan dan notifikasi, hidup sampai 15 Februari |
| Biaya AI membengkak | Batas harian, batas anggaran, opsi mematikan asisten |
| Scope terlalu besar untuk 3 minggu | Urutan pemotongan di bawah |
| Materi submission bukan bahasa Inggris | Tulis semuanya dalam bahasa Inggris sejak draf pertama |
| Proyek dianggap pembungkus tipis | Tunjukkan mesin izin, tes kebocoran, dan alur nyata dari Atlassian ke klien dan kembali ke JSM |
| Rantai backend Zanuar padat sebelum M1 (beban di atas 9 jam pada beberapa hari) | Agung mengambil B02 dan B04 bila perlu, M1 sudah digeser ke 11 Desember |
| JSM site developer hanya punya 1 agent sehingga tiga orang tidak bisa memakai antrean JSM bersamaan | Bagi akses bergantian, atau coba site demo dari forge install --demo-site |
| Belum ada penanggung jawab biaya Render dan LLM | Putuskan di rapat 3 Desember, batasi anggaran LLM di akunnya |
| Nama Notion tidak cocok dengan nama di CSV | Pilih orangnya manual pada kolom Person |

Urutan pemotongan bila mundur: lewati dulu tugas prioritas Rendah (D05 dan D14 desain akhir di Figma, D12 tampilan bahasa Indonesia, K07 dasbor lengkap, J08 Rovo agent dan MCP, S7 event Confluence). Setelah itu sederhanakan wizard menjadi dua langkah dan dasbor menjadi tiga kartu, lalu lewati K06 (pertanyaan tak terjawab), pencarian makna, dan branding klien. Yang tidak boleh dipotong: penyaring audiens, tes kebocoran, login lewat link, eskalasi ke JSM, data demo, link instalasi yang sudah teruji, dan video.

## 21. Status Verifikasi Teknis (Riwayat Spike)

Catatan awal minggu pertama yang telah diperbarui sesuai status implementasi aktual:
- [x] **Verifikasi FIT:** Server memvalidasi Forge Invocation Token (RS256 JWKS Atlassian) beserta kecocokan `appId` melalui middleware `verifyFit`.
- [x] **Persistensi token sistem:** Header `x-forge-oauth-system` diterima pada `/forge/sync` dan `/forge/token-refresh`, dienkripsi, dan disimpan di database untuk panggilan API Atlassian.
- [x] **Scope Confluence & JSM di `manifest.yml`:** Daftar scope `read:page:confluence`, `read:space:confluence`, `read:label:confluence`, serta scope organisasi/customer/request JSM telah terpasang dan digunakan pada production build.
- [x] **Modul UI admin Confluence:** Menggunakan `confluence:globalPage` (`Axentra Admin`) dengan `resolver.endpoint: kb-endpoint-admin` untuk komunikasi ke backend via Forge Remote.
- [x] **Mode demo aman:** Data demo disimpan terisolasi di PostgreSQL dengan flag `is_demo = true` (3 organisasi, 4 persona, 8 artikel berlabel campuran) dan tidak menyentuh data pelanggan asli.
- [x] **Link instalasi production:** Telah dibuat dan tercantum di [`JUDGING_INSTRUCTIONS.md`](./JUDGING_INSTRUCTIONS.md).
- [ ] **Item verifikasi lanjutan menjelang submit final:**
  - Pastikan status terbaru issue Atlassian yang dirujuk (`JSDCLOUD-8006`, `JSDCLOUD-14138`, `ROVO-231`, `JSDCLOUD-16707`, `I18N-4658`, `ROVO-347`) dan klaim Marketplace sebelum teks submission dipublikasikan.
  - Ganti placeholder `<INSERT_YOUTUBE_URL>` di [`JUDGING_INSTRUCTIONS.md`](./JUDGING_INSTRUCTIONS.md) setelah video demo diunggah.
  - Pantau batas anggaran & billing Render/LLM harian sampai 15 Februari 2027 sesuai [`SERVER_MONITORING.md`](./SERVER_MONITORING.md) dan [`COST_AND_ABUSE_PROTECTION.md`](./COST_AND_ABUSE_PROTECTION.md).

## 22. Referensi

Lomba dan platform:
- Halaman kompetisi: https://codegeist2026.devpost.com/
- Aturan resmi: https://codegeist2026.devpost.com/rules
- Memulai Forge: https://developer.atlassian.com/platform/forge/getting-started
- Membagikan app Forge (link instalasi): https://developer.atlassian.com/platform/forge/distribute-your-apps
- Kontrak panggilan Forge Remote dan FIT: https://developer.atlassian.com/platform/forge/forge-remote-invocation-contract
- Manifest remotes: https://developer.atlassian.com/platform/forge/manifest-reference/remotes
- Manifest endpoint: https://developer.atlassian.com/platform/forge/manifest-reference/endpoint
- Memanggil remote dari frontend: https://developer.atlassian.com/platform/forge/remote/calling-from-frontend
- Memanggil API Atlassian dari remote: https://developer.atlassian.com/platform/forge/remote/calling-product-apis
- Scope JSM untuk Forge: https://developer.atlassian.com/cloud/jira/service-desk/scopes-for-oauth-2-3LO-and-forge-apps/
- Confluence REST API v2 (halaman): https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-page
- Confluence REST API v2 (label): https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-label/

Bukti gap:
- Workaround KB per grup pelanggan: https://confluence.atlassian.com/jirakb/restricting-knowledge-base-articles-to-a-group-of-customers-1224782654.html
- Artikel Atlassian soal akun portal-only: https://support.atlassian.com/jira/kb/restricting-jsm-knowledge-base-articles-to-a-group-of-customers/
- JSDCLOUD-8006: https://jira.atlassian.com/browse/JSDCLOUD-8006
- JSDCLOUD-14138: https://jira.atlassian.com/browse/JSDCLOUD-14138
- JSDCLOUD-3680: https://jira.atlassian.com/browse/JSDCLOUD-3680
- Keterbatasan Customer Service Management: https://community.atlassian.com/forums/Customer-Service-Management/Many-limitations-on-Customer-Service-Management/qaa-p/3223550
- ROVO-231: https://jira.atlassian.com/browse/ROVO-231
- JSDCLOUD-16707: https://jira.atlassian.com/browse/JSDCLOUD-16707
- I18N-4658: https://jira.atlassian.com/browse/I18N-4658
- ROVO-347: https://jira.atlassian.com/browse/ROVO-347

Fitur Atlassian yang sudah ada (alasan ide lain dicoret):
- Rovo untuk knowledge base di JSM: https://support.atlassian.com/jira-service-management-cloud/docs/manage-knowledge-bases-with-rovo/
- Bitbucket vs GitHub: https://www.atlassian.com/software/bitbucket/comparison/bitbucket-vs-github
- Pengumuman Team '26: https://www.adaptavist.com/blog/accelerate-your-organisation-with-more-context-the-latest-announcements-from-atlassian-team-26

