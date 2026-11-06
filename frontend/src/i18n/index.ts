import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import { locale as setPrimeLocale } from 'primereact/api';
import './primeLocale';

import deCommon from './locales/de/common';
import deHome from './locales/de/home';
import deAgenda from './locales/de/agenda';
import deTimeline from './locales/de/timeline';
import deLive from './locales/de/live';
import deProfile from './locales/de/profile';
import deAchievements from './locales/de/achievements';
import deAdmin from './locales/de/admin';
import deErrors from './locales/de/errors';
import deNotifications from './locales/de/notifications';
import deEditor from './locales/de/editor';

import enCommon from './locales/en/common';
import enHome from './locales/en/home';
import enAgenda from './locales/en/agenda';
import enTimeline from './locales/en/timeline';
import enLive from './locales/en/live';
import enProfile from './locales/en/profile';
import enAchievements from './locales/en/achievements';
import enAdmin from './locales/en/admin';
import enErrors from './locales/en/errors';
import enNotifications from './locales/en/notifications';
import enEditor from './locales/en/editor';

export const SUPPORTED_LANGUAGES = ['de', 'en'] as const;
export type Language = (typeof SUPPORTED_LANGUAGES)[number];

export const LANGUAGE_STORAGE_KEY = 'flashagenda_language';

/** Each area lives in its own file; keys are addressed as `<area>.<key>`, e.g. t('home.title'). */
export const resources = {
  de: {
    translation: {
      common: deCommon,
      home: deHome,
      agenda: deAgenda,
      timeline: deTimeline,
      live: deLive,
      profile: deProfile,
      achievements: deAchievements,
      admin: deAdmin,
      errors: deErrors,
      notifications: deNotifications,
      editor: deEditor,
    },
  },
  en: {
    translation: {
      common: enCommon,
      home: enHome,
      agenda: enAgenda,
      timeline: enTimeline,
      live: enLive,
      profile: enProfile,
      achievements: enAchievements,
      admin: enAdmin,
      errors: enErrors,
      notifications: enNotifications,
      editor: enEditor,
    },
  },
} as const;

const readStoredLanguage = (): Language | null => {
  try {
    const stored = localStorage.getItem(LANGUAGE_STORAGE_KEY);
    return stored === 'de' || stored === 'en' ? stored : null;
  } catch {
    return null;
  }
};

/** Stored choice wins; otherwise German for a German browser, English for everything else. */
export const detectLanguage = (): Language => {
  const stored = readStoredLanguage();
  if (stored) return stored;
  const preferred = (typeof navigator !== 'undefined' && (navigator.languages?.[0] || navigator.language)) || '';
  return preferred.toLowerCase().startsWith('de') ? 'de' : 'en';
};

const applyLanguageSideEffects = (lng: string) => {
  const language: Language = lng === 'de' ? 'de' : 'en';
  setPrimeLocale(language);
  if (typeof document !== 'undefined') document.documentElement.lang = language;
};

i18n.use(initReactI18next).init({
  resources,
  lng: detectLanguage(),
  fallbackLng: 'de',
  supportedLngs: SUPPORTED_LANGUAGES as unknown as string[],
  interpolation: { escapeValue: false },
  returnNull: false,
});

applyLanguageSideEffects(i18n.language);
i18n.on('languageChanged', applyLanguageSideEffects);

/** Switches the UI language and remembers the choice on this device. */
export const setLanguage = (language: Language) => {
  try {
    localStorage.setItem(LANGUAGE_STORAGE_KEY, language);
  } catch {
    // Storage unavailable (private mode): the switch still works for this visit.
  }
  void i18n.changeLanguage(language);
};

export const currentLanguage = (): Language => (i18n.language === 'de' ? 'de' : 'en');

export default i18n;
