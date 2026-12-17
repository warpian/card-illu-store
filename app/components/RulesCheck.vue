<template>
  <!-- the design-rule check of the front (shared/design-rules.ts), to see how a generated card scores -->
  <v-menu :close-on-content-click="false" location="bottom end" max-width="420">
    <template #activator="{ props: menu }">
      <v-btn v-bind="menu" variant="tonal" :color="color" :prepend-icon="icon" :aria-label="t('rules.title')">
        {{ errors.length ? t('rules.errors', errors.length) : warnings.length ? t('rules.warnings', warnings.length) : t('rules.ok') }}
      </v-btn>
    </template>
    <v-card>
      <v-card-item>
        <v-card-title class="text-subtitle-1">{{ t('rules.title') }}</v-card-title>
        <v-card-subtitle>{{ t(`rules.${result.layout}`) }} · {{ t('rules.errors', errors.length) }} · {{ t('rules.warnings', warnings.length) }}</v-card-subtitle>
      </v-card-item>
      <v-list v-if="result.issues.length" density="compact" class="pt-0">
        <v-list-item
          v-for="(issue, i) in result.issues"
          :key="i"
          :prepend-icon="issue.severity === 'error' ? 'mdi-alert-circle' : 'mdi-alert-outline'"
          :base-color="issue.severity === 'error' ? 'error' : 'warning'"
        >
          <v-list-item-subtitle class="text-caption">{{ issue.rule }}</v-list-item-subtitle>
          <div class="text-body-2 message">{{ issue.message }}</div>
        </v-list-item>
      </v-list>
      <v-card-text v-else class="text-body-2 pt-0">{{ t('rules.allOk') }}</v-card-text>
    </v-card>
  </v-menu>
</template>

<script setup lang="ts">
import { checkCard } from '#shared/design-rules'

// the issues themselves stay in English: they are for the design rules' maintainers, and are also sent to Claude
const { t } = useI18n()
const { card } = useCard()

const result = computed(() => checkCard(card.value))
const errors = computed(() => result.value.issues.filter((i) => i.severity === 'error'))
const warnings = computed(() => result.value.issues.filter((i) => i.severity === 'warning'))
const color = computed(() => (errors.value.length ? 'error' : warnings.value.length ? 'warning' : 'success'))
const icon = computed(() => (errors.value.length ? 'mdi-alert-circle' : warnings.value.length ? 'mdi-alert-outline' : 'mdi-check-circle-outline'))
</script>

<style scoped>
.message { white-space: normal; line-height: 1.35; }
</style>
