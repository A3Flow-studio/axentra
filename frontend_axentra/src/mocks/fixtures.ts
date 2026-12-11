import type { PortalArticle, PortalOrg, PortalRequest, PortalUser } from '../types/portal';

export const MOCK_ORGS: Record<string, PortalOrg> = {
  alfa: { id: 1, name: 'PT Alfa', code: 'alfa' },
  beta: { id: 2, name: 'PT Beta', code: 'beta' },
  gamma: { id: 3, name: 'PT Gamma', code: 'gamma' },
};

export const MOCK_PORTAL_USERS: PortalUser[] = [
  {
    id: 1,
    name: 'Bima Pratama',
    email: 'bima@alfa.example',
    initials: 'BP',
    orgs: [MOCK_ORGS.alfa],
  },
  {
    id: 2,
    name: 'Cici Wulandari',
    email: 'cici@beta.example',
    initials: 'CW',
    orgs: [MOCK_ORGS.beta],
  },
  {
    id: 3,
    name: 'Dodi Santoso',
    email: 'dodi@gamma.example',
    initials: 'DS',
    orgs: [MOCK_ORGS.gamma],
  },
  {
    id: 4,
    name: 'Rina Kusuma',
    email: 'rina@partner.example',
    initials: 'RK',
    orgs: [MOCK_ORGS.alfa, MOCK_ORGS.beta],
  },
];

export const MOCK_ALL_ARTICLES: (PortalArticle & { internalOnly?: boolean })[] = [
  {
    id: 101,
    title: 'Cara reset password',
    excerpt: 'Langkah cepat meminta link masuk baru berdurasi 15 menit dari halaman login portal.',
    bodyText:
      'Buka halaman masuk portal, masukkan alamat email kantor Anda, lalu pilih Kirim link masuk. Tautan sekali pakai akan dikirim dan berlaku selama 15 menit.',
    audienceBadge: 'public',
    orgCodes: ['all'],
    category: 'Account access',
    readingMinutes: 2,
    updatedAt: '2026-12-08T03:30:00Z',
  },
  {
    id: 102,
    title: 'Panduan integrasi API v2',
    excerpt: 'Autentikasi Bearer token, batas laju 120 permintaan per menit, dan format payload JSON UTF-8.',
    bodyText:
      'Sertakan header Authorization: Bearer <token> di setiap panggilan endpoint /api/v2. Batas permintaan aktif adalah 120 req/menit per klien.',
    audienceBadge: 'public',
    orgCodes: ['all'],
    category: 'Developer API',
    readingMinutes: 5,
    updatedAt: '2026-12-08T03:30:00Z',
  },
  {
    id: 103,
    title: 'Konfigurasi VPN kantor Alfa',
    excerpt: 'Panduan instalasi profil WireGuard vpn.alfa.internal:51820 dan aktivasi MFA.',
    bodyText:
      'Unduh berkas konfigurasi vpn-alfa.conf dari tim IT PT Alfa, arahkan ke gateway vpn.alfa.internal:51820, lalu aktifkan verifikasi dua langkah sebelum terhubung.',
    audienceBadge: 'org',
    orgName: 'PT Alfa',
    orgCodes: ['alfa'],
    category: 'Network & VPN',
    readingMinutes: 4,
    updatedAt: '2026-12-08T03:30:00Z',
  },
  {
    id: 104,
    title: 'Jadwal maintenance Beta',
    excerpt: 'Jendela pemeliharaan rutin ERP PT Beta setiap hari Minggu pukul 01.00 sampai 03.00 WIB.',
    bodyText:
      'Selama jendela pemeliharaan mingguan, sinkronisasi stok ERP PT Beta dijeda sementara. Untuk perubahan jadwal mendesak, ajukan permintaan JSM prioritas tinggi.',
    audienceBadge: 'org',
    orgName: 'PT Beta',
    orgCodes: ['beta'],
    category: 'Operations',
    readingMinutes: 3,
    updatedAt: '2026-12-07T09:15:00Z',
  },
  {
    id: 105,
    title: 'Perjanjian layanan khusus Gamma',
    excerpt: 'Target respons pertama 15 menit untuk insiden severity-1 dan jalur eskalasi khusus PT Gamma.',
    bodyText:
      'Setiap tiket severity-1 dari PT Gamma langsung diteruskan ke on-call engineer dengan target respons pertama maksimal 15 menit sepanjang minggu.',
    audienceBadge: 'org',
    orgName: 'PT Gamma',
    orgCodes: ['gamma'],
    category: 'SLA & Support',
    readingMinutes: 4,
    updatedAt: '2026-12-06T16:30:00Z',
  },
  {
    id: 106,
    title: 'Integrasi gudang Alfa dan Beta',
    excerpt: 'Prosedur sinkronisasi webhook stok antar gudang PT Alfa dan PT Beta beserta header X-Partner-Org.',
    bodyText:
      'Webhook inventaris dikirim setiap 5 menit ke endpoint bersama. Pastikan header X-Partner-Org diisi kode organisasi pengirim agar validasi tanda tangan berhasil.',
    audienceBadge: 'org',
    orgName: 'PT Alfa · PT Beta',
    orgCodes: ['alfa', 'beta'],
    category: 'Partner sync',
    readingMinutes: 6,
    updatedAt: '2026-12-08T04:10:00Z',
  },
  {
    id: 107,
    title: 'Catatan eskalasi internal',
    excerpt: 'Runbook eskalasi internal tim support (aud-internal).',
    bodyText: 'Dokumen internal — tidak pernah diekspos ke portal klien.',
    audienceBadge: 'org',
    orgCodes: ['internal'],
    internalOnly: true,
    category: 'Internal',
    readingMinutes: 3,
    updatedAt: '2026-12-08T03:30:00Z',
  },
];

// Backward-compatible named export
export const mockArticlesAlfa: PortalArticle[] = MOCK_ALL_ARTICLES.filter(
  (a) => !a.internalOnly && (a.audienceBadge === 'public' || a.orgCodes.includes('alfa'))
);

export const MOCK_REQUESTS_BY_USER: Record<number, PortalRequest[]> = {
  1: [
    {
      id: 1,
      jsmRequestKey: 'SUP-1042',
      summary: 'WireGuard MFA token rejected on macOS client',
      status: 'In Progress',
      priority: 'High',
      createdAt: '2026-12-08T06:20:00Z',
      updatedAt: '2026-12-08T08:10:00Z',
    },
    {
      id: 2,
      jsmRequestKey: 'SUP-1038',
      summary: 'Staging API v2 token rotation confirmation',
      status: 'Resolved',
      priority: 'Normal',
      createdAt: '2026-12-06T09:00:00Z',
      updatedAt: '2026-12-06T14:40:00Z',
    },
    {
      id: 3,
      jsmRequestKey: 'SUP-1031',
      summary: 'Add static IP allowlist for warehouse webhook',
      status: 'Waiting for Customer',
      priority: 'Normal',
      createdAt: '2026-12-04T11:15:00Z',
      updatedAt: '2026-12-05T10:00:00Z',
    },
  ],
  2: [
    {
      id: 4,
      jsmRequestKey: 'SUP-1044',
      summary: 'Confirm Sunday ERP maintenance window timezone',
      status: 'In Progress',
      priority: 'Normal',
      createdAt: '2026-12-08T04:00:00Z',
      updatedAt: '2026-12-08T07:30:00Z',
    },
  ],
  3: [
    {
      id: 5,
      jsmRequestKey: 'SUP-1040',
      summary: 'Request monthly SLA uptime report CSV export',
      status: 'Resolved',
      priority: 'Low',
      createdAt: '2026-12-05T13:20:00Z',
      updatedAt: '2026-12-07T09:05:00Z',
    },
  ],
  4: [
    {
      id: 6,
      jsmRequestKey: 'SUP-1046',
      summary: 'Partner warehouse webhook retry backoff header',
      status: 'In Progress',
      priority: 'High',
      createdAt: '2026-12-08T05:45:00Z',
      updatedAt: '2026-12-08T08:30:00Z',
    },
    {
      id: 7,
      jsmRequestKey: 'SUP-1039',
      summary: 'Enable secondary X-Partner-Org key for PT Beta',
      status: 'Waiting for Customer',
      priority: 'Normal',
      createdAt: '2026-12-06T08:30:00Z',
      updatedAt: '2026-12-07T15:10:00Z',
    },
  ],
};
