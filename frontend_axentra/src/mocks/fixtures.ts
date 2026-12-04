import type { PortalArticle } from '../types/portal';

export const mockArticlesAlfa: PortalArticle[] = [
  {
    id: 1,
    title: 'Cara reset password',
    excerpt: 'Langkah reset password akun portal Anda dengan cepat.',
    bodyText: 'Buka halaman login dan klik Kirim link masuk untuk mendapatkan akses baru.',
    audienceBadge: 'public',
    updatedAt: '2026-12-03T10:00:00Z',
  },
  {
    id: 2,
    title: 'Konfigurasi VPN kantor Alfa',
    excerpt: 'Panduan konfigurasi VPN khusus karyawan PT Alfa.',
    bodyText: 'Gunakan gateway vpn.alfa.example dengan sertifikat perusahaan.',
    audienceBadge: 'org',
    orgName: 'Alfa',
    updatedAt: '2026-12-03T10:00:00Z',
  },
];
