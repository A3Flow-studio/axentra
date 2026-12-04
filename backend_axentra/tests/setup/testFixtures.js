/**
 * Shared fixtures for multi-tenant isolation & leakage tests (Alfa, Beta, Gamma).
 */
export const demoArticlesFixture = [
  { title: 'Cara reset password', labels: ['aud-all'] },
  { title: 'Konfigurasi VPN kantor Alfa', labels: ['aud-org-alfa'] },
  { title: 'Jadwal maintenance Beta', labels: ['aud-org-beta'] },
  { title: 'Perjanjian layanan khusus Gamma', labels: ['aud-org-gamma'] },
  { title: 'Integrasi gudang Alfa dan Beta', labels: ['aud-org-alfa', 'aud-org-beta'] },
  { title: 'Catatan eskalasi internal', labels: ['aud-internal'] },
  { title: 'Draf panduan baru', labels: [] },
];
