<template>
  <v-main>
    <header class="illu-header top">
      <img src="/brand/illu-ster-logo.webp" width="944" height="166" class="illu-logo logo" :alt="t('brand.logoAlt')">
      <div class="lang"><LanguageSwitch /></div>
    </header>
    <section class="hero">
      <div class="copy">
        <h1 class="font-title">{{ t('home.title') }}</h1>
        <p class="lead">{{ t('home.lead') }}</p>
        <div class="d-flex flex-wrap ga-3">
          <v-btn :to="localePath('/create')" color="primary" size="x-large" variant="flat" append-icon="mdi-arrow-right">{{ t('home.start') }}</v-btn>
        </div>
        <p class="text-body-2 mt-4">{{ t('home.free') }}</p>
      </div>

      <div class="postcards" aria-hidden="true">
        <div class="postcard one">
          <img src="/library/flowers/sunflower.svg" class="a" alt="">
          <img src="/library/nature/sun.svg" class="b" alt="">
          <span class="font-hand greeting">{{ t('home.greeting1') }}</span>
        </div>
        <div class="postcard two">
          <img src="/library/animals/bear.svg" class="c" alt="">
          <img src="/library/party/balloons.svg" class="d" alt="">
          <span class="font-hand greeting small">{{ t('home.greeting2') }}</span>
        </div>
      </div>
    </section>

    <section class="steps">
      <div v-for="(icon, i) in icons" :key="icon" class="step">
        <v-icon :icon="icon" size="36" color="primary" />
        <h2 class="text-h6 mt-2">{{ t(`home.step${i + 1}Title`) }}</h2>
        <p class="text-body-2">{{ t(`home.step${i + 1}Text`) }}</p>
      </div>
    </section>

    <footer class="text-caption text-center pa-6">
      <a href="https://illu-ster.nl">illu-ster.nl</a> · © {{ year }} Refactor Zen
    </footer>
  </v-main>
</template>

<script setup lang="ts">
const { t } = useI18n()
const localePath = useLocalePath()
const year = new Date().getFullYear()
// the four steps; their texts are home.step<n>Title and home.step<n>Text
const icons = ['mdi-chat-outline', 'mdi-creation', 'mdi-pencil-outline', 'mdi-printer-outline']
</script>

<style scoped>
.top { position: relative; padding: 32px 16px 28px; }
.logo { width: min(640px, 78vw); margin: 0 auto; }
.lang { position: absolute; top: 8px; right: 12px; }
.hero {
  max-width: 1120px;
  margin: 0 auto;
  padding: 48px 24px 32px;
  display: grid;
  grid-template-columns: 1.05fr 1fr;
  gap: 48px;
  align-items: center;
}
h1 { font-size: clamp(34px, 5vw, 54px); line-height: 1.1; color: #042C42; margin-bottom: 20px; }
.lead { font-size: 18px; line-height: 1.6; color: #042C42; margin-bottom: 28px; max-width: 34em; }
.postcards { position: relative; height: 380px; }
.postcard {
  position: absolute;
  width: 74%;
  aspect-ratio: 148 / 105;
  border-radius: 6px;
  box-shadow: 0 16px 36px rgba(4, 44, 66, 0.22);
  overflow: hidden;
}
.postcard img { position: absolute; }
.one { background: #f2ece0; left: 0; top: 10px; transform: rotate(-6deg); }
.one .a { width: 46%; left: 6%; bottom: 4%; }
.one .b { width: 30%; right: 8%; top: 8%; }
.two { background: #fffaf3; right: 0; bottom: 0; transform: rotate(5deg); }
.two .c { width: 40%; left: 10%; bottom: 6%; }
.two .d { width: 34%; right: 8%; top: 6%; }
.greeting { position: absolute; right: 8%; bottom: 10%; font-size: 52px; color: #c8553d; font-weight: 700; }
.greeting.small { right: auto; left: 52%; bottom: 14%; font-size: 44px; color: #3d6b6b; }
.steps {
  max-width: 1120px;
  margin: 0 auto;
  padding: 24px 24px 48px;
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 24px;
}
.step { background: #DFEDEC; border-radius: 10px; padding: 20px; color: #042C42; }
@media (max-width: 900px) {
  .hero { grid-template-columns: 1fr; padding-top: 32px; gap: 24px; }
  .postcards { height: 260px; }
  .steps { grid-template-columns: 1fr 1fr; }
}
@media (max-width: 520px) {
  .steps { grid-template-columns: 1fr; }
}
</style>
