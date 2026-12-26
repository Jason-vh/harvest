<script setup lang="ts">
import { ChevronDown, ScanLine } from 'lucide-vue-next'

const props = defineProps<{
  archived?: boolean
  image: string
  scores?: { name: string, choice: string, confidence: number }[]
  model: string
  raw: string
  problem: string
}>()

const zoomed = ref(false)
const dimensions = ref('')
const copyLabel = ref('Copy raw reply')
const formatted = computed(() => {
  try {
    return JSON.stringify(JSON.parse(props.raw), null, 2)
  } catch {
    return props.raw
  }
})

function measure(event: Event) {
  const img = event.target as HTMLImageElement
  dimensions.value = img.naturalWidth + ' × ' + img.naturalHeight
}

async function copy() {
  try {
    await navigator.clipboard.writeText(props.raw)
    copyLabel.value = 'Copied'
  } catch {
    copyLabel.value = 'Select text below to copy'
  }
}
</script>

<template>
  <details class="panel history diagnostics" :open="archived">
    <summary class="flex"><ScanLine/><h3>{{ archived ? 'Saved scan' : 'Last scan' }}</h3><ChevronDown class="chevron"/></summary>
    <div class="columns">
      <div>
        <div class="flex bar"><b>JPEG sent</b><a :href="image" download="harvest-scan.jpg">Save image</a></div>
        <div class="photo">
          <img :src="image" alt="Exact frame sent for analysis" :class="{ zoomed }" @load="measure">
        </div>
        <div class="flex bar">
          <p>{{ dimensions }} px</p>
          <button class="plain" @click="zoomed = !zoomed">{{ zoomed ? 'Fit image' : 'Actual size' }}</button>
        </div>
      </div>
      <div>
        <div class="flex bar">
          <b>Model reply</b>
          <button v-if="raw" class="plain" @click="copy">{{ copyLabel }}</button>
        </div>
        <p v-if="model">{{ model }}</p>
        <p v-if="problem" class="problem">{{ problem }}</p>
        <div v-for="score in scores" :key="score.name" class="score">
          <span>{{ score.name.replaceAll('_',' ') }}</span>
          <b>{{ score.choice }}</b>
          <span>{{ Math.round(score.confidence * 100) }}%</span>
        </div>
        <pre v-if="raw">{{ formatted }}</pre>
        <p v-else>No model reply received.</p>
      </div>
    </div>
  </details>
</template>

<style scoped>
.diagnostics, .columns > div { min-width: 0 }
summary span { font-size: 14px; color: var(--muted) }
.columns { display: grid; grid-template-columns: 1fr 1fr; gap: 22px }
.bar { justify-content: space-between; min-height: 42px }
a { color: var(--green); font-size: 15px; font-weight: 700 }
.photo, pre { overflow: auto; max-height: 55vh; border-radius: 12px; background: #f5f4ee }
img { display: block; width: 100% }
img.zoomed { width: auto; max-width: none }
pre { margin: 8px 0; padding: 14px; white-space: pre-wrap; overflow-wrap: anywhere; font: 14px/1.5 ui-monospace, monospace; user-select: text }
.score { display:grid; grid-template-columns:1fr 1fr auto; gap:8px; padding:6px 0; font-size:14px; border-bottom:1px solid var(--line) }
.problem { color: #a03313 }
@media (max-width: 760px) {
  .columns { grid-template-columns: 1fr; gap: 8px }
}
</style>
