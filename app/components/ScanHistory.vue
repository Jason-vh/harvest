<script setup lang="ts">
import { ChevronDown, ScanLine } from 'lucide-vue-next'
import { announce, type Roll } from '#shared/harvest'
import type { SavedScan, ScanSummary } from '#shared/scans'

const props = defineProps<{ revision: number }>()
const scans = ref<ScanSummary[]>([])
const selected = ref<SavedScan>()
const open = ref(false)
const error = ref('')
const loading = ref(false)
let request = 0

function describe(roll: Roll) {
  return roll.problem || announce(roll)
}

async function load(id?: string) {
  const current = ++request
  error.value = ''
  loading.value = true
  selected.value = undefined
  try {
    if (id) {
      const data = await $fetch<SavedScan>('/api/scans/' + id)
      if (current === request) selected.value = data
    } else {
      const data = await $fetch('/api/scans')
      if (current === request) scans.value = data ?? []
    }
  } catch {
    if (current === request) error.value = 'Scan unavailable. Reopen history to refresh.'
  } finally {
    if (current === request) loading.value = false
  }
}

async function clear() {
  if (!window.confirm('Delete all saved scans from this browser on the server?')) return
  try {
    await $fetch('/api/scans', { method: 'DELETE' })
    await load()
  } catch {
    error.value = 'Could not delete scans.'
  }
}

function toggle(event: Event) {
  open.value = (event.target as HTMLDetailsElement).open
  if (open.value) void load()
  else {
    request++
    selected.value = undefined
    scans.value = []
  }
}
watch(() => props.revision, () => {
  if (open.value) void load()
})
</script>

<template>
  <details class="panel history archive" @toggle.self="toggle">
    <summary class="flex"><ScanLine/><h3>Scan history</h3><ChevronDown class="chevron"/></summary>
    <p>The server keeps the latest 20 scans. Only scans from this browser appear here.</p>
    <p v-if="error">{{ error }}</p>
    <p v-if="loading">Loading…</p>
    <template v-else-if="selected">
      <button class="plain" @click="load()">← All scans</button>
      <p><b>Original:</b> {{ describe(selected.original) }}</p>
      <p v-if="selected.confirmed"><b>Confirmed:</b> {{ describe(selected.confirmed) }}</p>
      <details v-if="selected.confirmed">
        <summary>Compare tile details</summary>
        <pre>{{ JSON.stringify({ original: selected.original, confirmed: selected.confirmed }, null, 2) }}</pre>
      </details>
      <ScanDetails v-bind="selected" archived/>
    </template>
    <template v-else-if="scans.length">
      <button v-for="item in scans" :key="item.id" class="archive-row" @click="load(item.id)">
        <span>{{ new Date(item.created).toLocaleString() }}</span>
        <b>{{ item.original.dice.join(' + ') || '—' }}</b>
        <span v-if="item.confirmed">Confirmed</span>
        <span v-else-if="item.original.checks?.length">Partial</span>
        <span v-else-if="item.problem">Failed</span>
        <span v-else-if="item.review">Unconfirmed</span>
        <span v-else>Accepted</span>
      </button>
      <button class="plain remove" @click="clear">Delete saved scans</button>
    </template>
    <p v-else-if="!error">No saved scans yet.</p>
  </details>
</template>

<style scoped>
.archive { min-width:0 }
.archive-row { width:100%; height:auto; justify-content:space-between; text-align:left; font-weight:500; font-size:14px; box-shadow:none; padding:14px 0; border:none; border-top:1px solid var(--line); border-radius:0 }
.archive-row b { white-space:nowrap }
p { margin-bottom:10px }
.remove { color:#9e3414 }
pre { white-space:pre-wrap; overflow-wrap:anywhere }
.archive .diagnostics { padding:0; box-shadow:none; border:none }
</style>
