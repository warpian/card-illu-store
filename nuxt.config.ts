import vuetify, { transformAssetUrls } from 'vite-plugin-vuetify'

// illu-card: a postcard composed by Claude from Saskia Heijmans' illustrations. A Nuxt server: the pages, plus
// POST /api/generate (server/api) that has Claude compose the front. The card itself is kept in the browser.
export default defineNuxtConfig({
  compatibilityDate: '2026-12-01',
  devtools: { enabled: false },
  ssr: true,
  modules: ['@nuxtjs/i18n'],
  // the card page depends on the screen size and the card in localStorage: render it in the browser only
  routeRules: Object.fromEntries(['', '/en', '/de', '/fr'].map((p) => [`${p}/create`, { ssr: false }])),
  // Dutch at /, the other languages under /en, /de and /fr; texts in i18n/locales/<code>.json
  i18n: {
    locales: [
      { code: 'nl', language: 'nl-NL', name: 'Nederlands', file: 'nl.json' },
      { code: 'en', language: 'en', name: 'English', file: 'en.json' },
      { code: 'de', language: 'de-DE', name: 'Deutsch', file: 'de.json' },
      { code: 'fr', language: 'fr-FR', name: 'Français', file: 'fr.json' },
    ],
    defaultLocale: 'nl',
    strategy: 'prefix_except_default',
    // absolute hreflang links for search engines
    baseUrl: 'https://card.illu.store',
    // a first visit to / goes to the browser's language; the choice is remembered in a cookie
    detectBrowserLanguage: { useCookie: true, cookieKey: 'illu-card-lang', redirectOn: 'root', fallbackLocale: 'nl' },
  },
  css: [
    '@mdi/font/css/materialdesignicons.css',
    '@fontsource/nunito/400.css',
    '@fontsource/nunito/700.css',
    '@fontsource/caveat/400.css',
    '@fontsource/caveat/700.css',
    // card fonts (shared/card.ts > FONTS)
    '@fontsource/playfair-display/400.css',
    '@fontsource/playfair-display/700.css',
    // the font of illu-ster.nl, for everything around the card
    '@fontsource/special-elite/400.css',
    '@fontsource/amatic-sc/400.css',
    '@fontsource/amatic-sc/700.css',
    '~/assets/main.scss',
  ],
  build: { transpile: ['vuetify'] },
  app: {
    head: {
      // lang, title and description per language: app.vue and the pages
      meta: [
        { name: 'viewport', content: 'width=device-width, initial-scale=1' },
        { name: 'theme-color', content: '#B6CECD' },
      ],
      // Illu-ster's own icon, as on illu.store
      link: [{ rel: 'icon', type: 'image/x-icon', href: '/favicon.ico' }],
    },
  },
  vite: {
    plugins: [vuetify({ autoImport: true })],
    vue: { template: { transformAssetUrls } },
  },
})
