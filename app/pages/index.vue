<template>
  <div class="maker">
    <v-app-bar flat color="white" height="64" class="illu-header">
      <!-- to Illu-ster's own site, as on illu.store; the card is kept in the browser, so nothing is lost -->
      <a href="https://illu-ster.nl" class="brand"><img src="/brand/illu-ster-logo.webp" width="944" height="166" class="illu-logo" :alt="t('brand.logoAlt')"></a>
      <v-spacer />
      <LanguageSwitch />
      <v-menu>
        <template #activator="{ props: menu }">
          <v-btn v-bind="menu" icon="mdi-dots-vertical" variant="text" :aria-label="t('create.more')" />
        </template>
        <v-list density="compact">
          <v-list-item prepend-icon="mdi-ruler-square" :title="t('create.rules')" :active="showRules" @click="showRules = !showRules" />
          <v-divider />
          <v-list-item prepend-icon="mdi-file-outline" :title="t('create.newCard')" @click="confirmReset = true" />
        </v-list>
      </v-menu>
      <v-btn color="primary" variant="flat" prepend-icon="mdi-download" class="mr-2 done" :aria-label="t('create.done')" :disabled="!hasFront" @click="exportOpen = true">{{ t('create.done') }}</v-btn>
    </v-app-bar>

    <v-main>
      <div class="layout">
        <section class="panel">
          <!-- the base cards -->
          <v-card class="pa-4" flat>
            <h1 class="text-h6 mb-3">{{ t('create.chooseCard') }}</h1>
            <div class="cards">
              <button
                v-for="c in BASE_CARDS"
                :key="c.id"
                type="button"
                class="card-tile"
                :class="[c.orientation, { selected: c.id === current?.id }]"
                :style="{ background: c.background }"
                :aria-pressed="c.id === current?.id"
                @click="choose(c)"
              >
                <img :src="c.thumbnail" alt="">
                <span class="text-caption">{{ c.title[lang] }}</span>
              </button>
            </div>
          </v-card>

          <!-- its options -->
          <v-card v-if="current" class="pa-4 mt-3" flat>
            <h2 class="text-h6 mb-3">{{ t('create.customize') }}</h2>
            <div v-for="o in current.options" :key="o.id" class="option">
              <div class="text-subtitle-2 mb-2">
                {{ o.label[lang] }}<template v-if="o.type === 'colors'">: <span class="set-name">{{ setOf(o)?.name[lang] }}</span></template>
              </div>

              <div v-if="o.type === 'colors'" class="swatches" role="radiogroup" :aria-label="o.label[lang]">
                <button
                  v-for="s in o.sets"
                  :key="s.id"
                  type="button"
                  role="radio"
                  class="swatch"
                  :class="{ selected: choices[o.id] === s.id }"
                  :aria-checked="choices[o.id] === s.id"
                  :title="s.name[lang]"
                  :aria-label="s.name[lang]"
                  :style="{ background: swatch(s.swatch) }"
                  @click="set(o.id, s.id)"
                />
              </div>

              <template v-else>
                <div class="presets">
                  <v-chip
                    v-for="p in o.presets[lang]"
                    :key="p"
                    size="small"
                    variant="outlined"
                    :color="choices[o.id] === p ? 'primary' : undefined"
                    :class="{ 'chip-on': choices[o.id] === p }"
                    @click="set(o.id, p)"
                  >{{ p }}</v-chip>
                  <v-chip size="small" variant="outlined" :class="{ 'chip-on': !choices[o.id] }" @click="set(o.id, '')">{{ t('create.noText') }}</v-chip>
                </div>
                <v-text-field
                  :model-value="choices[o.id]"
                  class="mt-2"
                  density="compact"
                  variant="solo-filled"
                  flat
                  hide-details
                  :maxlength="o.maxLength"
                  :placeholder="t('create.ownText')"
                  clearable
                  @update:model-value="(v: string | null) => set(o.id, v ?? '', true)"
                />
              </template>
            </div>
          </v-card>

          <!-- the back: message and address -->
          <v-card v-if="hasFront" class="pa-4 mt-3" flat>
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
            <div v-if="hasFront" class="card-shadow" :style="{ width: cardPx.width + 'px', height: cardPx.height + 'px', borderRadius: CORNER_RADIUS * scale + 'px' }">
              <ClientOnly>
                <CardSide v-show="side === 'front'" ref="frontRef" side-name="front" :scale="scale" />
                <CardSide v-show="side === 'back'" ref="backRef" side-name="back" :scale="scale" />
              </ClientOnly>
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
import { BASE_CARDS, defaultChoices, validChoices, type BaseCard, type Choices, type ColorOption, type Locale } from '#shared/base-cards'
import type { Side } from '~/composables/useCard'
import { CORNER_RADIUS } from '~/composables/useCard'

const { t, locale } = useI18n()
const lang = computed(() => locale.value as Locale)

const { card, hasFront, size, load, save, setFront, reset } = useCard()

const side = ref<Side>('front')
const exportOpen = ref(false)
const confirmReset = ref(false)
const areaRef = ref<HTMLElement | null>(null)
const frontRef = ref<{ toDataURL: (ppu: number) => Promise<string> } | null>(null)
const backRef = ref<{ toDataURL: (ppu: number) => Promise<string> } | null>(null)

// the base card and the customer's choices; the front is rebuilt from them on every change
const current = computed(() => BASE_CARDS.find((c) => c.id === card.value.base?.id))
const choices = computed<Choices>(() => card.value.base?.choices ?? {})

function rebuild(base: BaseCard, next: Choices) {
  setFront(base.orientation, buildFront(base, next), { id: base.id, choices: next })
}

function choose(base: BaseCard) {
  if (base.id === current.value?.id) return
  side.value = 'front'
  rebuild(base, defaultChoices(base, lang.value))
}

function set(option: string, value: string, typed = false) {
  if (!current.value) return
  // a typed text may be longer than a preset, never longer than the option allows
  const o = current.value.options.find((x) => x.id === option)
  const v = typed && o?.type === 'text' ? value.slice(0, o.maxLength) : value
  side.value = 'front'
  rebuild(current.value, { ...choices.value, [option]: v })
}

function setOf(o: ColorOption) {
  return o.sets.find((s) => s.id === choices.value[o.id]) ?? o.sets[0]
}

/** a colour set as a swatch: top colour above, bottom below (as on a two-tone van) */
function swatch([top, bottom]: [string, string]) {
  return `linear-gradient(to bottom, ${top} 0 50%, ${bottom} 50% 100%)`
}

// the design-rule check; off by default, remembered in this browser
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
  // no card yet: start with the first base card. A saved one is built again from its choices, so it shows the
  // card's current art; a choice the card no longer offers (an old colour) falls back to the default.
  if (!current.value) rebuild(BASE_CARDS[0]!, defaultChoices(BASE_CARDS[0]!, lang.value))
  else rebuild(current.value, validChoices(current.value, choices.value, lang.value))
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

function startOver() {
  reset()
  side.value = 'front'
  confirmReset.value = false
  rebuild(BASE_CARDS[0]!, defaultChoices(BASE_CARDS[0]!, lang.value))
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

.cards { display: grid; grid-template-columns: repeat(auto-fill, minmax(104px, 1fr)); gap: 10px; }
.card-tile {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: space-between;
  gap: 4px;
  padding: 10px 8px 6px;
  border-radius: 8px;
  border: 2px solid transparent;
  box-shadow: 0 2px 6px rgba(4, 44, 66, 0.15);
  color: #042C42;
  cursor: pointer;
}
.card-tile.landscape { aspect-ratio: 148 / 105; }
.card-tile.portrait { aspect-ratio: 105 / 148; }
.card-tile img { width: 90%; flex: 1 1 auto; min-height: 0; object-fit: contain; border-radius: 4px; }
.card-tile.selected { border-color: #bb9e18; }

.option + .option { margin-top: 18px; }
.set-name { color: #bb9e18; }
.swatches { display: flex; flex-wrap: wrap; gap: 8px; }
.swatch {
  width: 34px;
  height: 34px;
  border-radius: 50%;
  border: 2px solid rgba(4, 44, 66, 0.35);
  cursor: pointer;
  outline-offset: 2px;
}
.swatch.selected { outline: 3px solid #bb9e18; }
.presets { display: flex; flex-wrap: wrap; gap: 6px; }
.presets :deep(.v-chip) { height: auto; min-height: 24px; max-width: 100%; padding-block: 3px; white-space: normal; line-height: 1.3; }
.chip-on { background: #042C42 !important; color: #fff !important; }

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
