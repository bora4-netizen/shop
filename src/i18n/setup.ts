import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import { en } from './en';
import { km } from './km';

i18n
  .use(initReactI18next)
  .init({
    resources: {
      en: { translation: en },
      km: { translation: km },
    },
    lng: localStorage.getItem('rr_locale') || 'en',
    fallbackLng: 'en',
    interpolation: {
      escapeValue: false,
    },
    react: {
      useSuspense: false,
    },
    debug: false,
  });

export default i18n;