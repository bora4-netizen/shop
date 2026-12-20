import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import i18n from './i18n'
import { I18nextProvider } from 'react-i18next'

// Set html lang and direction based on locale
const html = document.documentElement
const currentLocale = i18n.language
html.setAttribute('lang', currentLocale)
html.classList.toggle('lang-km', currentLocale === 'km')

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <I18nextProvider i18n={i18n}>
      <App />
    </I18nextProvider>
  </StrictMode>,
)

// Persist locale on language change
i18n.on('languageChanged', (lng: string) => {
  localStorage.setItem('rr_locale', lng)
})
