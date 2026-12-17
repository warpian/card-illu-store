<template>
  <!-- the site's language: Dutch, English, German, French (nuxt.config.ts > i18n) -->
  <v-menu location="bottom end">
    <template #activator="{ props: menu }">
      <v-btn v-bind="menu" variant="text" prepend-icon="mdi-translate" class="text-none" :aria-label="t('language')">
        {{ locale.toUpperCase() }}
      </v-btn>
    </template>
    <v-list density="compact">
      <v-list-item v-for="l in locales" :key="l.code" :title="l.name" :active="l.code === locale" :to="switchLocalePath(l.code)" />
    </v-list>
  </v-menu>
</template>

<script setup lang="ts">
const { t, locale, locales } = useI18n()
const switchLocalePath = useSwitchLocalePath()
</script>
