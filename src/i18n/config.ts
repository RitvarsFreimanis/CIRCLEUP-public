import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import HttpBackend from 'i18next-http-backend'
import LanguageDetector from 'i18next-browser-languagedetector'

export const countryToLanguage: Record<string, string> = {
  gb: 'en',
  lv: 'lv',
  no: 'no',
  de: 'de',
}

export const getLanguageFromCountry = (country?: string): string => {
  if (!country) return 'en'
  return countryToLanguage[country.toLowerCase()] || 'en'
}

i18n
  .use(HttpBackend)
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    fallbackLng: 'en',
    debug: false,
    ns: [
      'common',
      'auth',
      'challenges',
      'profile',
      'validation',
      'admin',
      'households',
      'forms',
      'resources',
      'experience',
      'onboarding',
      'notifications',
    ],
    defaultNS: 'common',
    interpolation: {
      escapeValue: false,
    },
    backend: {
      loadPath: '/locales/{{lng}}/{{ns}}.json',
    },
    detection: {
      order: ['localStorage', 'navigator'],
      caches: ['localStorage'],
    },
    react: {
      useSuspense: true,
    },
  })

export default i18n
