import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import i18n from './i18n'
import { I18nextProvider } from 'react-i18next'

function syncDocumentLanguage(lng: string) {
  const normalized = lng.startsWith('km') ? 'km' : 'en'
  document.documentElement.setAttribute('lang', normalized)
  document.documentElement.classList.toggle('lang-km', normalized === 'km')
}

// Set html lang and direction based on locale
syncDocumentLanguage(i18n.language)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <I18nextProvider i18n={i18n}>
      <App />
    </I18nextProvider>
  </StrictMode>,
)

// Persist locale and sync document language on change
i18n.on('languageChanged', (lng: string) => {
  localStorage.setItem('rr_locale', lng)
  syncDocumentLanguage(lng)
})
