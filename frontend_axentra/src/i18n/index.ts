import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import en from './locales/en.json';
import id from './locales/id.json';

const LANG_STORAGE_KEY = 'axentra_portal_lang';
let suppressLanguagePersist = false;

export function hasSavedLanguage(): boolean {
  try {
    const saved = window.localStorage.getItem(LANG_STORAGE_KEY);
    return saved === 'id' || saved === 'en';
  } catch {
    return false;
  }
}

export async function applyLanguageWithoutSaving(lng: 'en' | 'id'): Promise<void> {
  if (i18n.language === lng) return;
  suppressLanguagePersist = true;
  try {
    await i18n.changeLanguage(lng);
  } finally {
    suppressLanguagePersist = false;
  }
}

function getInitialLanguage(): string {
  try {
    const saved = window.localStorage.getItem(LANG_STORAGE_KEY);
    if (saved === 'id' || saved === 'en') {
      return saved;
    }
  } catch {
    // Ignore storage access errors
  }
  return 'en';
}

function syncDocumentLang(lng: string) {
  if (typeof document !== 'undefined') {
    document.documentElement.lang = lng.startsWith('id') ? 'id' : 'en';
  }
}

const initialLanguage = getInitialLanguage();
syncDocumentLang(initialLanguage);

i18n.use(initReactI18next).init({
  resources: {
    en: { translation: en },
    id: { translation: id },
  },
  lng: initialLanguage,
  fallbackLng: 'en',
  interpolation: { escapeValue: false },
});

i18n.on('languageChanged', (lng) => {
  syncDocumentLang(lng);
  if (suppressLanguagePersist) return;
  try {
    window.localStorage.setItem(LANG_STORAGE_KEY, lng);
  } catch {
    // Ignore storage write errors
  }
});

export default i18n;
