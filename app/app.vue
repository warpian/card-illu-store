<template>
  <v-app>
    <NuxtPage />
  </v-app>
</template>

<script setup lang="ts">
// <html lang>, hreflang links to the other languages, and the default title and description, per language
const { t } = useI18n()
const head = useLocaleHead()
useHead(() => ({
  htmlAttrs: { lang: head.value.htmlAttrs?.lang },
  link: head.value.link,
  meta: [...(head.value.meta ?? []), { name: 'description', content: t('meta.description') }],
  title: t('meta.title'),
}))
</script>
