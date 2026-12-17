import 'vuetify/styles'
import { createVuetify } from 'vuetify'

export default defineNuxtPlugin((app) => {
  const vuetify = createVuetify({
    ssr: true,
    theme: {
      defaultTheme: 'paper',
      themes: {
        paper: {
          dark: false,
          // the colours of illu-ster.nl
          colors: {
            background: '#B6CECD',
            'on-background': '#042C42',
            surface: '#ffffff',
            'on-surface': '#042C42',
            'surface-variant': '#DFEDEC',
            'on-surface-variant': '#042C42',
            primary: '#042C42',
            secondary: '#bb9e18',
            accent: '#D2B11B',
            info: '#042C42',
            warning: '#a8730c',
            success: '#3d6b55',
          },
        },
      },
    },
    defaults: {
      VBtn: { rounded: 'lg' },
      VCard: { rounded: 'lg' },
    },
  })
  app.vueApp.use(vuetify)
})
