<template>
  <v-dialog :model-value="modelValue" max-width="520" @update:model-value="$emit('update:modelValue', $event)">
    <v-card :title="t('export.title')">
      <v-card-text>
        <div class="previews">
          <div v-for="s in (['front', 'back'] as const)" :key="s" class="preview">
            <img v-if="previews[s]" :src="previews[s]" :alt="t(`create.${s}`)">
            <v-skeleton-loader v-else type="image" />
            <div class="text-caption text-medium-emphasis mt-1">{{ t(`create.${s}`) }}</div>
          </div>
        </div>
        <p class="text-body-2 mt-4">{{ t('export.text') }}</p>
      </v-card-text>
      <v-card-actions class="flex-wrap">
        <v-btn variant="text" prepend-icon="mdi-image-outline" :disabled="busy" @click="downloadPng('front')">{{ t('create.front') }}</v-btn>
        <v-btn variant="text" prepend-icon="mdi-image-outline" :disabled="busy" @click="downloadPng('back')">{{ t('create.back') }}</v-btn>
        <v-spacer />
        <v-btn color="primary" variant="flat" prepend-icon="mdi-file-pdf-box" :loading="busy" @click="downloadPdf">{{ t('export.pdf') }}</v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<script setup lang="ts">
import type { Side } from '~/composables/useCard'

const props = defineProps<{ modelValue: boolean; render: (side: Side, pixelsPerUnit: number) => Promise<string> }>()
defineEmits<{ 'update:modelValue': [boolean] }>()

const { t } = useI18n()
const { card, size } = useCard()
const previews = reactive<Record<Side, string>>({ front: '', back: '' })
const busy = ref(false)

// 1.2 pixels per card unit (0.1 mm) is about 305 dpi: print quality
const PRINT = 1.2

watch(() => props.modelValue, async (open) => {
  if (!open) return
  previews.front = previews.back = ''
  previews.front = await props.render('front', 0.4)
  previews.back = await props.render('back', 0.4)
})

function save(url: string, name: string) {
  const a = document.createElement('a')
  a.href = url
  a.download = name
  document.body.appendChild(a)
  a.click()
  a.remove()
}

async function downloadPng(s: Side) {
  busy.value = true
  try {
    save(await props.render(s, PRINT), `illu-card-${t(s === 'front' ? 'export.fileFront' : 'export.fileBack')}.png`)
  } finally {
    busy.value = false
  }
}

async function downloadPdf() {
  busy.value = true
  try {
    const { jsPDF } = await import('jspdf')
    const landscape = card.value.orientation === 'landscape'
    const { width, height } = size()
    const w = width / 10, h = height / 10
    const pdf = new jsPDF({ orientation: landscape ? 'landscape' : 'portrait', unit: 'mm', format: [w, h] })
    pdf.addImage(await props.render('front', PRINT), 'PNG', 0, 0, w, h, undefined, 'FAST')
    // the back is always printed in the same orientation as the front
    pdf.addPage([w, h], landscape ? 'landscape' : 'portrait')
    pdf.addImage(await props.render('back', PRINT), 'PNG', 0, 0, w, h, undefined, 'FAST')
    pdf.setProperties({ title: 'illu-card', creator: 'illu-card' })
    pdf.save('illu-card.pdf')
  } finally {
    busy.value = false
  }
}
</script>

<style scoped>
.previews { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
.preview img {
  width: 100%;
  display: block;
  /* the PNG has transparent round corners: a drop shadow follows them, a box shadow would not */
  filter: drop-shadow(0 4px 8px rgba(4, 44, 66, 0.2));
}
</style>
