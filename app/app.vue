<script setup lang="ts">
import { AudioLines, Camera, Check, ChevronDown, Dices, History, ImageUp, Maximize, Minimize, ScanLine, Settings2, Volume2, VolumeX, X } from 'lucide-vue-next'
import { announce, issue, payouts, sum, warning, type Roll } from '#shared/harvest'
import { requestScan } from './scan'

const key = ref('')
const configured = ref(false)
const connected = computed(() => configured.value || Boolean(key.value.trim()))
const historyEnabled = ref(false)
const scanRevision = ref(0)
const settings = ref<HTMLDialogElement>()
const picker = ref<HTMLInputElement>()
const { voice, sound, call, speak, replay, toggleVoice, unlock, loading, notice } = useVoice(connected, key)
const busy = ref(false)
const starting = ref(false)
const error = ref('')
const snapshot = ref('')
const lastScan = ref<{ scanId?: string, image: string, model: string, raw: string, problem: string }>()
const captured = ref('')
const expanded = ref(false)
const { video, live, connecting, start, stop, capture } = useCamera(() => {
  expanded.value = false
  error.value = 'The camera stopped. Tap Start camera to continue.'
})
const idle = computed(() => !live.value && !snapshot.value)
const history = ref<Roll[]>([])
const voiceSample: Roll = {
  dice: [5, 3], problem: '',
  tiles: [
    { resource: 'Wheat', blocked: false, buildings: [{ player: 'Red', kind: 'city' }] },
    { resource: 'Brick', blocked: false, buildings: [{ player: 'Orange', kind: 'settlement' }] },
  ],
}
const failedScan = ref(false)
const calledDice = ref<number[]>()
const last = computed(() => {
  if (calledDice.value) return { dice: calledDice.value, tiles: [], problem: '' }
  return busy.value || failedScan.value ? undefined : history.value[0]
})
const caution = computed(() => last.value ? warning(last.value) : '')
const takes = computed(() => last.value && payouts(last.value))
const status = computed(() => {
  if (starting.value) return 'Starting camera'
  if (busy.value) return 'Reading board…'
  if (connecting.value) return 'Restarting camera'
  return live.value ? 'Camera ready' : 'Photo'
})

onMounted(async () => {
  const config = await $fetch('/api/providers').catch(() => null)
  configured.value = Boolean(config?.OpenAI)
  historyEnabled.value = Boolean(config?.history)
})

function record(roll: Roll) {
  history.value.unshift(roll)
  if (sound.value) void speak(roll)
}

function showSettings() {
  settings.value?.showModal()
}

async function openCamera() {
  error.value = ''
  if (!navigator.mediaDevices?.getUserMedia) {
    error.value = 'Live camera needs HTTPS and camera access in Safari. You can still upload a photo.'
    return
  }
  starting.value = true
  if (sound.value) unlock()
  try {
    await start()
    snapshot.value = ''
    expanded.value = live.value
  } catch {
    stop()
    error.value = 'Could not start the camera. Allow camera access and try again.'
  } finally {
    starting.value = false
  }
}

function closeBoard() {
  lastScan.value = undefined
  failedScan.value = false
  stop()
  snapshot.value = ''
  expanded.value = false
  error.value = ''
}

async function upload() {
  const input = picker.value!
  const file = input.files?.[0]
  if (!file) return
  input.value = ''
  error.value = ''
  try {
    busy.value = true
    snapshot.value = await photo(file)
  } catch {
    error.value = 'Cannot open this image. Try a JPEG or PNG.'
  } finally {
    busy.value = false
  }
}

function scan() {
  if (busy.value || starting.value) return
  if (!connected.value) return showSettings()
  if (sound.value) unlock()
  const frame = snapshot.value || capture()
  if (!frame) {
    error.value = 'Camera not ready. Please try again.'
    return
  }
  if (live.value) captured.value = frame
  return analyse(frame)
}

async function analyse(image: string) {
  busy.value = true
  error.value = ''
  const scan = { image, model: '', raw: '', problem: '' }
  lastScan.value = undefined
  try {
    const { roll, diagnostics } = await requestScan(key.value, image, dice => {
      calledDice.value = dice
      if (sound.value) call(dice[0]! + dice[1]!)
    })
    Object.assign(scan, diagnostics)
    if (diagnostics.scanId) scanRevision.value++
    else if (historyEnabled.value) notice.value = 'This scan could not be saved.'
    error.value = issue(roll) || ''
    if (!error.value) record(roll)
  } catch (e) {
    error.value = e instanceof Error && e.name === 'Error' ? e.message : 'Connection failed. Try again.'
  } finally {
    failedScan.value = Boolean(error.value)
    if (error.value) scan.problem = error.value
    lastScan.value = scan
    captured.value = ''
    calledDice.value = undefined
    busy.value = false
  }
}
</script>

<template>
  <header>
    <div class="wrap flex">
      <h1><img src="/mark.svg" alt="">Harvest</h1>
      <button class="sound" :aria-pressed="sound" @click="toggleVoice">
        <Volume2 v-if="sound"/><VolumeX v-else/>Voice {{ sound ? 'on' : 'off' }}
      </button>
      <button class="icon settings" aria-label="Settings" @click="showSettings"><Settings2/></button>
    </div>
  </header>
  <main class="wrap" :class="{ expanded }" @keydown.esc="expanded=false">
    <section class="viewer" :class="{ welcome: idle, wide: idle && !last }">
      <div class="frame">
        <div v-if="idle" class="intro">
          <ScanLine aria-hidden="true"/>
          <h2>Scan your board</h2>
          <p>Keep the whole board and both dice in view. Tap Scan after each roll to hear the payouts.</p>
        </div>
        <div v-show="!idle" class="preview">
          <img v-if="snapshot" :src="snapshot" alt="Your board">
          <video ref="video" v-show="live" muted autoplay playsinline/>
          <div v-if="captured" class="captured" role="status">
            <img :src="captured" alt="">
            <Check aria-hidden="true"/>
            <strong>Photo taken</strong>
            <span>You can move your phone. Reading the board…</span>
          </div>
        </div>
        <span v-if="!idle && !captured" class="badge">{{ status }}</span>
        <button v-if="!idle" class="icon zoom" :aria-label="expanded ? 'Exit full screen':'Full screen'" @click="expanded=!expanded"><Minimize v-if="expanded"/><Maximize v-else/></button>
      </div>
      <div class="actions">
        <button v-if="idle" class="gold" :disabled="starting || busy" @click="openCamera"><Camera/>{{ starting ? 'Starting…' : 'Start camera' }}</button>
        <button v-else class="primary" :disabled="starting || busy || connecting" @click="scan"><ScanLine/>{{ busy ? 'Reading…' : 'Scan' }}</button>
        <button v-if="!live" :disabled="starting || busy" @click="picker?.click()"><ImageUp/>{{ snapshot ? 'Change photo' : 'Upload photo' }}</button>
        <button v-if="!idle" class="icon" :disabled="starting || busy" aria-label="Close board" @click="closeBoard"><X/></button>
        <input ref="picker" hidden type="file" accept="image/*" @change="upload">
      </div>
      <div v-if="error" role="alert" class="flex">{{ error }} <button class="icon plain" aria-label="Dismiss" @click="error='' "><X/></button></div>
    </section>

    <section v-if="last || (!idle && !expanded)" class="result panel" aria-live="polite">
      <div class="flex"><h2>Latest roll</h2><button v-if="last && !calledDice" class="plain replay" @click="replay(last)"><AudioLines/>{{ loading ? 'Preparing…' : 'Replay' }}</button></div>
      <p v-if="notice" role="status">{{ notice }}</p>
      <template v-if="last">
        <div class="roll" :key="history.length">
          <Die v-for="(value,i) in last.dice" :key="i" :n="value"/>
          <span class="equals">=</span><strong>{{ sum(last) }}</strong>
        </div>
        <p v-if="calledDice" class="reading">Reading who collects…</p>
        <template v-else>
        <p v-if="caution" class="caution">{{ caution }}</p>
        <div v-if="last.tiles.length || !caution" class="flex subhead"><h3>{{ caution ? 'Estimated payouts' : 'Resource payouts' }}</h3><span v-if="takes?.size || !caution">{{ takes?.size }} {{ takes?.size === 1 ? 'player' : 'players' }}</span></div>
        <div v-if="last.tiles.length || !caution" class="payouts">
          <div v-for="[player,items] in takes" :key="player" class="flex payout">
            <House :player="player"/><b>{{ player }}</b>
            <div class="items">
              <span v-for="[resource, count] in items" :key="resource" class="item"><Goods :resource="resource"/>{{ count }} {{ resource }}</span>
            </div>
          </div>
          <p v-if="sum(last)===7">Move the robber. No resources this turn.</p>
          <p v-else-if="!takes?.size && !caution">No buildings on producing tiles.</p>
          <p v-else-if="!takes?.size">No payouts identified.</p>
          <p v-for="(tile, i) in last.tiles.filter(t=>t.blocked)" :key="i">The robber blocks {{ tile.resource }}.</p>
        </div>
        </template>
      </template>
      <div v-else class="empty"><Dices/><h3>{{ busy ? 'Reading the board…' : 'Waiting for a roll' }}</h3><p>Include the entire board and both dice in the frame.</p></div>
    </section>

    <ScanDetails v-if="lastScan && !idle && !expanded" v-bind="lastScan"/>

    <ScanHistory v-if="historyEnabled && !expanded" :revision="scanRevision"/>

    <details v-show="!expanded" class="panel history">
      <summary class="flex"><History/><h3>Roll history</h3><span class="count">{{ history.length }}</span><ChevronDown class="chevron"/></summary>
      <p v-if="!history.length">No rolls recorded yet.</p>
      <div v-for="(roll,i) in history" :key="history.length-i" class="entry">
        <b>#{{ history.length-i }}</b>{{ announce(roll) }}
      </div>
      <button v-if="history.length" class="plain" @click="history=[]">Clear history</button>
    </details>
  </main>

  <dialog ref="settings" aria-labelledby="settings-heading">
    <div class="flex"><h2 id="settings-heading">Settings</h2><button class="icon plain" aria-label="Close settings" @click="settings?.close()"><X/></button></div>
    <form method="dialog">
      <label>Announcer
        <select v-model="voice">
          <option value="marin">Marin · Warm</option>
          <option value="cedar">Cedar · Deep</option>
          <option value="coral">Coral · Bright</option>
          <option value="device">Device voice</option>
        </select>
      </label>
      <button type="button" @click="replay(last || voiceSample)"><AudioLines/>{{ loading ? 'Preparing…' : 'Preview voice' }}</button>
      <p v-if="notice" role="status">{{ notice }}</p>
      <p v-if="voice !== 'device' && connected">AI voice by OpenAI. New announcements and previews use your OpenAI key and may incur charges.</p>
      <p v-else-if="voice !== 'device'">Add an OpenAI key to use AI voices. Until then, you’ll hear your device voice.</p>
      <p><b>OpenAI · gpt-6.2-sol</b></p>
      <label>OpenAI API key<input v-model="key" type="password" autocomplete="off" :placeholder="configured ? 'Using server key' : 'Enter a key for this tab'"></label>
      <p v-if="!connected">Add a key to scan your board.</p>
      <p>Each scan sends one photo to OpenAI, about 1.5–3¢. Entered keys stay in memory until reload.</p>
      <p v-if="historyEnabled">The server keeps the last 20 scans, including photos and model replies. Delete yours under Scan history.</p>
      <p>Keep Safari open while playing.</p>
      <button class="primary">Done</button>
    </form>
  </dialog>
</template>
