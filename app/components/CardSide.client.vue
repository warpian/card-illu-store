<template>
  <v-stage ref="stageRef" :config="{ width: size.width * scale, height: size.height * scale, scaleX: scale, scaleY: scale, listening: false }">
    <!-- clipped to the card's round corners: the PNGs (and the PDF) have transparent corners -->
    <v-layer :config="{ clipFunc: roundCorners }">
      <v-rect :config="{ x: 0, y: 0, width: size.width, height: size.height, fill: data.background }" />

      <!-- back side: message on the left, divider, stamp and address lines on the right (as on a real postcard) -->
      <template v-if="sideName === 'back'">
        <v-line :config="{ points: back.divider, stroke: lineColor, strokeWidth: 3 }" />
        <v-rect :config="{ ...back.stamp, stroke: lineColor, strokeWidth: 3, dash: [14, 10], cornerRadius: 6 }" />
        <v-text :config="{ x: back.stamp.x, y: back.stamp.y + back.stamp.height / 2 - 18, width: back.stamp.width, text: t('card.stamp'), align: 'center', fontFamily: 'Nunito', fontSize: 34, fill: lineColor }" />
        <v-line v-for="(pts, i) in back.addressLines" :key="'l' + i" :config="{ points: pts, stroke: lineColor, strokeWidth: 3 }" />
        <v-text
          v-for="(line, i) in card.back.address"
          :key="'a' + i"
          :config="{ x: back.addressLines[i]![0], y: back.addressLines[i]![1] - 70, width: back.addressLines[i]![2] - back.addressLines[i]![0], text: line, fontFamily: card.back.messageFont, fontSize: 62, fill: card.back.messageColor }"
        />
        <v-text :config="{ ...back.message, text: card.back.message, fontFamily: card.back.messageFont, fontSize: messageFontSize, lineHeight: 1.15, fill: card.back.messageColor }" />
      </template>

      <template v-for="it in data.items" :key="it.id">
        <v-image v-if="it.type === 'image' && ready.get(it.src)" :config="imageConfig(it)" />
        <v-text v-else-if="it.type === 'text'" :config="textConfig(it)" />
      </template>

      <!-- the paper it is printed on, multiplied over the whole side: the same as multiplying the side onto the
           paper (ink on paper), but the side's own layers stay opaque to each other -->
      <v-image v-if="ready.get(paper)" :config="{ x: 0, y: 0, width: size.width, height: size.height, image: ready.get(paper), globalCompositeOperation: 'multiply' }" />
    </v-layer>
  </v-stage>
</template>

<script setup lang="ts">
// One side of the card on a Konva stage, drawn read-only, and its PNG export.
import type Konva from 'konva'
import type { CardItem, ImageItem, Side, TextItem } from '~/composables/useCard'
import { CORNER_RADIUS, FONTS } from '~/composables/useCard'
import { paperFor } from '#shared/card'

const { t } = useI18n()

const props = defineProps<{ sideName: Side; scale: number }>()

const { card, size: sizeOf } = useCard()
const { ready, loadImage } = useImages()

const stageRef = ref<{ getNode: () => Konva.Stage } | null>(null)

const size = computed(() => sizeOf())
const data = computed(() => card.value[props.sideName])
const lineColor = computed(() => (isDark(data.value.background) ? 'rgba(255,255,255,.45)' : 'rgba(47,42,38,.35)'))

const paper = computed(() => paperFor(card.value.orientation))

// load the paper and every illustration used on this side
watchEffect(() => {
  loadImage(paper.value).catch(() => {})
  for (const it of data.value.items) if (it.type === 'image') loadImage(it.src).catch(() => {})
})

const back = computed(() => {
  const { width: W, height: H } = size.value
  const m = 70
  if (card.value.orientation === 'landscape') {
    const mid = W * 0.55
    const stamp = { x: W - m - 220, y: m, width: 220, height: 260 }
    const lines = [0, 1, 2, 3].map((i) => [mid + 50, H * 0.48 + i * 120, W - m, H * 0.48 + i * 120])
    return { divider: [mid, m, mid, H - m], stamp, addressLines: lines, message: { x: m, y: m, width: mid - m - 50, height: H - 2 * m } }
  }
  // portrait: message on top, address below
  const mid = H * 0.5
  const stamp = { x: W - m - 200, y: mid + 40, width: 200, height: 240 }
  const lines = [0, 1, 2, 3].map((i) => [m, mid + 360 + i * 110, W - m, mid + 360 + i * 110])
  return { divider: [m, mid, W - m, mid], stamp, addressLines: lines, message: { x: m, y: m, width: W - 2 * m, height: mid - m - 40 } }
})

// the message gets smaller as it gets longer, so it always fits its half
const messageFontSize = computed(() => {
  const n = card.value.back.message.length
  return n < 120 ? 72 : n < 250 ? 60 : n < 420 ? 50 : n < 650 ? 42 : 34
})

function roundCorners(ctx: Konva.Context) {
  const { width: w, height: h } = size.value
  const r = CORNER_RADIUS
  ctx.moveTo(r, 0)
  ctx.arcTo(w, 0, w, h, r)
  ctx.arcTo(w, h, 0, h, r)
  ctx.arcTo(0, h, 0, 0, r)
  ctx.arcTo(0, 0, w, 0, r)
  ctx.closePath()
}

function base(it: CardItem) {
  return { x: it.x, y: it.y, rotation: it.rotation, scaleX: it.scaleX, scaleY: it.scaleY, opacity: it.opacity }
}
function imageConfig(it: ImageItem) {
  return { ...base(it), image: ready.get(it.src), width: it.width, height: it.height }
}
function textConfig(it: TextItem) {
  return { ...base(it), text: it.text || ' ', fontFamily: it.fontFamily, fontSize: it.fontSize, fill: it.fill, align: it.align, width: it.width, lineHeight: 1.1 }
}

// fonts arrive after the first draw: redraw when they are ready
// (a canvas does not ask for a font by itself, so load the card fonts explicitly)
onMounted(() => {
  if (!document.fonts) return
  Promise.all(FONTS.map((f) => document.fonts.load(`40px "${f.value}"`)))
    .catch(() => {})
    .then(() => stageRef.value?.getNode().batchDraw())
})

/** the side as a PNG data URL at the given number of pixels per card unit */
async function toDataURL(pixelsPerUnit: number): Promise<string> {
  const stage = stageRef.value!.getNode()
  await Promise.all([paper.value, ...data.value.items.filter((i) => i.type === 'image').map((i) => (i as ImageItem).src)].map((src) => loadImage(src).catch(() => null)))
  if (document.fonts) await Promise.all(FONTS.map((f) => document.fonts.load(`40px "${f.value}"`))).catch(() => {})
  await nextTick()
  return stage.toDataURL({ pixelRatio: pixelsPerUnit / props.scale, mimeType: 'image/png' })
}

defineExpose({ toDataURL })

function isDark(hex: string) {
  const v = parseInt(hex.slice(1), 16)
  const r = (v >> 16) & 255, g = (v >> 8) & 255, b = v & 255
  return 0.299 * r + 0.587 * g + 0.114 * b < 128
}
</script>
