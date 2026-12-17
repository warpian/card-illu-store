import VueKonva from 'vue-konva'

// Konva needs a canvas, so it only runs in the browser
export default defineNuxtPlugin((app) => {
  app.vueApp.use(VueKonva)
})
