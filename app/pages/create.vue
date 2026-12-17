<template>
  <div class="maker">
    <v-app-bar flat color="white" height="64" class="illu-header">
      <NuxtLink :to="localePath('/')" class="brand"><img src="/brand/illu-ster-logo.webp" width="944" height="166" class="illu-logo" :alt="t('brand.logoAlt')"></NuxtLink>
      <v-spacer />
      <LanguageSwitch />
      <v-menu>
        <template #activator="{ props: menu }">
          <v-btn v-bind="menu" icon="mdi-dots-vertical" variant="text" :aria-label="t('create.more')" />
        </template>
        <v-list density="compact">
          <v-list-item prepend-icon="mdi-ruler-square" :title="t('create.rules')" :active="showRules" @click="showRules = !showRules" />
          <v-divider />
          <v-list-item prepend-icon="mdi-file-outline" :title="t('create.newCard')" :disabled="!hasFront" @click="confirmReset = true" />
        </v-list>
      </v-menu>
      <v-btn color="primary" variant="flat" prepend-icon="mdi-download" class="mr-2 done" :aria-label="t('create.done')" :disabled="!hasFront || busy" @click="exportOpen = true">{{ t('create.done') }}</v-btn>
    </v-app-bar>

    <v-main>
      <div class="layout">
        <!-- the request -->
        <section class="panel">
          <v-card class="pa-4" flat color="surface">
            <h1 class="text-h6 mb-1">{{ t('create.heading') }}</h1>
            <p class="text-body-2 text-medium-emphasis mb-3">{{ t('create.intro') }}</p>
            <v-textarea
              v-model="prompt"
              variant="solo-filled"
              flat
              rows="3"
              auto-grow
              :counter="MAX_PROMPT"
              :maxlength="MAX_PROMPT"
              :placeholder="t('create.example1')"
              hide-details="auto"
              :disabled="busy"
              @keydown.enter.exact.prevent="generate()"
            />
            <div class="examples mt-2">
              <v-chip v-for="e in examples" :key="e" size="small" variant="outlined" :disabled="busy" @click="prompt = e">{{ e }}</v-chip>
            </div>
            <div class="d-flex align-center flex-wrap ga-3 mt-4">
              <v-btn-toggle v-model="orientation" density="compact" variant="outlined" divided mandatory :disabled="busy">
                <v-btn value="auto">{{ t('create.letUsChoose') }}</v-btn>
                <v-btn value="portrait" icon="mdi-crop-portrait" :aria-label="t('create.portrait')" />
                <v-btn value="landscape" icon="mdi-crop-landscape" :aria-label="t('create.landscape')" />
              </v-btn-toggle>
              <v-spacer />
              <v-btn color="primary" variant="flat" size="large" prepend-icon="mdi-creation" :loading="busy" :disabled="!prompt.trim()" @click="generate()">
                {{ hasFront ? t('create.makeNew') : t('create.make') }}
              </v-btn>
            </div>
            <v-alert v-if="error" type="warning" variant="tonal" density="compact" class="mt-4" :text="error" />
          </v-card>

          <!-- the back: message and address -->
          <v-card v-if="hasFront" class="pa-4 mt-3" flat color="surface">
            <div class="text-subtitle-2 mb-2">{{ t('create.backHeading') }}</div>
            <v-textarea
              v-model="card.back.message"
              variant="solo-filled"
              flat
              rows="3"
              auto-grow
              counter="800"
              maxlength="800"
              :placeholder="t('create.messagePlaceholder')"
              hide-details="auto"
              @focus="side = 'back'"
              @blur="save()"
            />
            <div class="text-subtitle-2 mt-4 mb-2">{{ t('create.address') }}</div>
            <v-text-field
              v-for="(_, i) in card.back.address"
              :key="i"
              v-model="card.back.address[i]"
              density="compact"
              variant="solo-filled"
              flat
              hide-details
              maxlength="40"
              class="mb-2"
              :placeholder="t(['create.addressName', 'create.addressStreet', 'create.addressCity', 'create.addressCountry'][i]!)"
              @focus="side = 'back'"
              @blur="save()"
            />
          </v-card>
        </section>

        <!-- the card -->
        <section class="result">
          <div v-if="hasFront" class="toolbar">
            <v-btn-toggle v-model="side" mandatory density="comfortable" variant="outlined" divided color="primary">
              <v-btn value="front" prepend-icon="mdi-image-outline">{{ t('create.front') }}</v-btn>
              <v-btn value="back" prepend-icon="mdi-email-outline">{{ t('create.back') }}</v-btn>
            </v-btn-toggle>
            <v-spacer />
            <RulesCheck v-if="showRules && side === 'front'" />
          </div>

          <div ref="areaRef" class="card-area">
            <div v-if="hasFront" class="card-shadow" :class="{ dim: busy }" :style="{ width: cardPx.width + 'px', height: cardPx.height + 'px', borderRadius: CORNER_RADIUS * scale + 'px' }">
              <ClientOnly>
                <CardSide v-show="side === 'front'" ref="frontRef" side-name="front" :scale="scale" />
                <CardSide v-show="side === 'back'" ref="backRef" side-name="back" :scale="scale" />
              </ClientOnly>
            </div>
            <div v-else class="empty text-medium-emphasis">
              <v-icon icon="mdi-email-heart-outline" size="56" class="mb-3" />
              <div v-if="!busy">{{ t('create.empty') }}</div>
            </div>
            <div v-if="busy" class="working">
              <v-progress-circular indeterminate color="primary" size="40" />
              <div class="mt-3 text-body-2">{{ t('create.working') }}</div>
            </div>
          </div>
        </section>
      </div>
    </v-main>

    <ExportDialog v-model="exportOpen" :render="render" />

    <v-dialog v-model="confirmReset" max-width="360">
      <v-card :title="t('create.resetTitle')" :text="t('create.resetText')">
        <v-card-actions>
          <v-spacer />
          <v-btn variant="text" @click="confirmReset = false">{{ t('create.cancel') }}</v-btn>
          <v-btn color="primary" variant="flat" @click="startOver()">{{ t('create.newCard') }}</v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>
  </div>
</template>

<script setup lang="ts">
import type { CardFront, Orientation, Side } from '~/composables/useCard'
import { CORNER_RADIUS } from '~/composables/useCard'

const { t, te, locale } = useI18n()
const localePath = useLocalePath()
useHead(() => ({ title: t('meta.createTitle') }))

const MAX_PROMPT = 500
const examples = computed(() => [1, 2, 3, 4].map((n) => t(`create.example${n}`)))

const { card, hasFront, size, load, save, setFront, reset } = useCard()

const prompt = ref('')
const orientation = ref<'auto' | Orientation>('auto')
const side = ref<Side>('front')
const busy = ref(false)
const error = ref('')
const exportOpen = ref(false)
const confirmReset = ref(false)
const areaRef = ref<HTMLElement | null>(null)
const frontRef = ref<{ toDataURL: (ppu: number) => Promise<string> } | null>(null)
const backRef = ref<{ toDataURL: (ppu: number) => Promise<string> } | null>(null)

// the design-rule check (to see how a generated card scores); off by default, remembered in this browser
const RULES_KEY = 'illu-card:rules'
const showRules = ref(false)
watch(showRules, (on) => {
  try {
    if (on) localStorage.setItem(RULES_KEY, '1'); else localStorage.removeItem(RULES_KEY)
  } catch {
    // not kept
  }
})

// the card is drawn as large as fits the free space
const avail = ref({ width: 600, height: 420 })
const scale = computed(() => {
  const { width, height } = size()
  return Math.max(0.1, Math.min(avail.value.width / width, avail.value.height / height))
})
const cardPx = computed(() => ({ width: size().width * scale.value, height: size().height * scale.value }))

let observer: ResizeObserver | null = null
onMounted(() => {
  load()
  prompt.value = card.value.prompt ?? ''
  try {
    showRules.value = localStorage.getItem(RULES_KEY) === '1'
  } catch {
    // no storage: off
  }
  observer = new ResizeObserver(([entry]) => {
    const r = entry!.contentRect
    avail.value = { width: Math.max(200, r.width - 16), height: Math.max(160, r.height - 16) }
  })
  if (areaRef.value) observer.observe(areaRef.value)
})
onBeforeUnmount(() => observer?.disconnect())

async function generate() {
  const text = prompt.value.trim()
  if (!text || busy.value) return
  busy.value = true
  error.value = ''
  try {
    const result = await $fetch<{ orientation: Orientation; front: CardFront }>('/api/generate', {
      method: 'POST',
      // the language of the site: Claude writes the card's text in it when the request does not make that clear
      body: { prompt: text, orientation: orientation.value === 'auto' ? undefined : orientation.value, locale: locale.value },
    })
    setFront(result.orientation, result.front, text)
    side.value = 'front'
  } catch (e) {
    // the server answers with a code (server/api/generate.post.ts); the text for it is errors.<code>
    const data = (e as { data?: { data?: { code?: string; max?: number } } }).data?.data
    const key = `errors.${data?.code ?? 'failed'}`
    error.value = te(key) ? t(key, { max: data?.max ?? MAX_PROMPT }) : t('errors.failed')
  } finally {
    busy.value = false
  }
}

function startOver() {
  reset()
  prompt.value = ''
  side.value = 'front'
  confirmReset.value = false
}

/** renders one side as PNG, at the given pixels per card unit (10 units = 1 mm) */
function render(s: Side, pixelsPerUnit: number) {
  const r = s === 'front' ? frontRef.value : backRef.value
  if (!r) return Promise.reject(new Error('card not ready'))
  return r.toDataURL(pixelsPerUnit)
}
</script>

<style scoped>
.brand { display: block; margin-left: 12px; }
.brand img { height: 44px; width: auto; max-width: 42vw; object-fit: contain; object-position: left; }
/* on a phone the logo, language, menu and download button only just fit: the download button shows its icon only */
@media (max-width: 480px) {
  .brand img { max-width: 38vw; }
  .done :deep(.v-btn__content) { display: none; }
  .done :deep(.v-btn__prepend) { margin-inline: 0; }
}
.layout {
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding: 12px 16px 16px;
}
.panel :deep(.v-card) { background: #fff; }
.examples { display: flex; flex-wrap: wrap; gap: 6px; }
/* Special Elite is wide: long examples wrap instead of running out of the panel */
.examples :deep(.v-chip) { height: auto; min-height: 24px; max-width: 100%; padding-block: 3px; white-space: normal; line-height: 1.3; }
.result { display: flex; flex-direction: column; gap: 12px; min-height: 60dvh; }
.toolbar { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.card-area {
  position: relative;
  flex: 1 1 auto;
  min-height: 300px;
  display: flex;
  align-items: center;
  justify-content: center;
}
.card-shadow {
  box-shadow: 0 12px 30px rgba(4, 44, 66, 0.22), 0 2px 6px rgba(4, 44, 66, 0.14);
  overflow: hidden;
  transition: opacity 0.2s;
}
.card-shadow.dim { opacity: 0.35; }
.empty { display: flex; flex-direction: column; align-items: center; }
.working {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  padding: 24px;
}
@media (min-width: 960px) {
  .layout {
    display: grid;
    grid-template-columns: 380px 1fr;
    height: calc(100dvh - 64px);
  }
  .panel { overflow-y: auto; }
  .result { min-height: 0; }
}
</style>
