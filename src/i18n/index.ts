import { getLocales } from 'expo-localization';
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import en from './locales/en.json';
import sk from './locales/sk.json';
import sq from './locales/sq.json';

export const UI_LOCALES = ['en', 'sq', 'sk'] as const;
export type UiLocale = (typeof UI_LOCALES)[number];

export function systemLocale(): UiLocale {
  const code = getLocales()[0]?.languageCode ?? 'en';
  return (UI_LOCALES as readonly string[]).includes(code) ? (code as UiLocale) : 'en';
}

export function initI18n(choice: UiLocale | 'system'): void {
  const lng = choice === 'system' ? systemLocale() : choice;
  if (i18n.isInitialized) {
    if (i18n.language !== lng) i18n.changeLanguage(lng);
    return;
  }
  i18n.use(initReactI18next).init({
    resources: { en: { translation: en }, sq: { translation: sq }, sk: { translation: sk } },
    lng,
    fallbackLng: 'en',
    interpolation: { escapeValue: false },
    returnNull: false,
  });
}

export default i18n;
