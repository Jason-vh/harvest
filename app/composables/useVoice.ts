import { announce, details, nobody, sum, type Roll } from '#shared/harvest'
import { decode, readSpeech } from '../speech'

const voices = ['marin', 'cedar', 'coral', 'device'] as const
type Voice = typeof voices[number]
const sampleRate = 24000
const volume = 2
const recorded = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 'nobody']

// The limiter stops loud words from distorting once they are amplified.
function amplifier(audio: AudioContext) {
  const gain = new GainNode(audio, { gain: volume })
  const limiter = new DynamicsCompressorNode(audio, { threshold: -3, knee: 0, ratio: 20, attack: .002, release: .1 })
  gain.connect(limiter).connect(audio.destination)
  return gain
}

export function useVoice(available: Ref<boolean>, key: Ref<string>) {
  const voice = ref<Voice>('marin')
  const sound = ref(true)
  const loading = ref(false)
  const notice = ref('')
  let context: AudioContext | undefined
  let output: AudioNode | undefined
  let playing: AudioBufferSourceNode[] = []
  let playUntil = 0
  const clips = new Map<string, Float32Array<ArrayBuffer>>()
  const recordings = new Map<string, Float32Array<ArrayBuffer>>()
  let called: number | undefined
  let generation = 0

  onMounted(() => {
    try {
      const saved = localStorage.getItem('harvest-voice')
      voice.value = voices.find(v => v === saved) ?? 'marin'
    } catch { /* Storage can be disabled in Safari. */ }
  })

  function stop() {
    generation++
    loading.value = false
    notice.value = ''
    playing.forEach(source => source.stop())
    playing = []
    playUntil = 0
    called = undefined
    window.speechSynthesis?.cancel()
  }

  watch(voice, value => {
    stop()
    try {
      localStorage.setItem('harvest-voice', value)
    } catch { /* Keep this tab's preference. */ }
  })

  async function loadRecordings() {
    const current = voice.value
    if (current === 'device' || !available.value) return
    await Promise.all(recorded.map(async name => {
      const id = current + '/' + name
      if (recordings.has(id)) return
      const response = await fetch(`/voice/${id}.pcm`)
      if (response.ok) recordings.set(id, decode(new Uint8Array(await response.arrayBuffer())))
    })).catch(() => { /* Without a recording, the whole line is spoken live. */ })
  }
  onMounted(() => watch([voice, available], loadRecordings, { immediate: true }))

  // iOS can leave audio silent after the phone locks, so the next tap starts a new context.
  function suspend() {
    if (!document.hidden) return
    stop()
    void context?.close()
    context = undefined
  }
  onMounted(() => document.addEventListener('visibilitychange', suspend))

  // Safari needs an audio context started by a tap, before the camera or API awaits.
  function unlock() {
    if (voice.value === 'device' || !window.AudioContext) return
    if (!context) {
      context = new AudioContext()
      output = amplifier(context)
    }
    if (context.state !== 'running') void context.resume().catch(() => {})
  }

  function device(text: string) {
    if (!window.speechSynthesis) {
      notice.value = 'Speech is unavailable on this device.'
      return
    }
    const line = new SpeechSynthesisUtterance(text)
    line.lang = 'en-US'
    window.speechSynthesis.speak(line)
  }

  function play(audio: AudioContext, samples: Float32Array<ArrayBuffer>) {
    const buffer = audio.createBuffer(1, samples.length, sampleRate)
    buffer.copyToChannel(samples, 0)
    const source = audio.createBufferSource()
    source.buffer = buffer
    source.connect(output ?? audio.destination)
    playUntil = Math.max(playUntil, audio.currentTime + .1)
    source.start(playUntil)
    playUntil += buffer.duration
    playing.push(source)
  }

  function call(total: number) {
    stop()
    unlock()
    const clip = recordings.get(voice.value + '/' + total)
    if (!clip || !context || !available.value) return
    play(context, clip)
    called = total
  }

  async function speak(roll: Roll) {
    if (called !== sum(roll)) call(sum(roll))
    if (voice.value === 'device' || !available.value || !context) return device(announce(roll))

    const text = called ? details(roll) : announce(roll)
    if (!text) return
    const id = generation
    const audio = context
    const cacheKey = voice.value + ':' + text
    const ready = clips.get(cacheKey) ?? (text === nobody ? recordings.get(voice.value + '/nobody') : undefined)
    if (ready) return play(audio, ready)

    let heard = false
    loading.value = true
    try {
      const response = await fetch('/api/speech', {
        method: 'POST', signal: AbortSignal.timeout(20000),
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ voice: voice.value, key: key.value, roll, called: Boolean(called) }),
      })
      if (!response.ok || !response.body) throw new Error('Speech unavailable')
      const clip = await readSpeech(response.body, samples => {
        if (generation !== id) return
        loading.value = false
        heard = true
        play(audio, samples)
      })
      if (clips.size >= 24) clips.delete(clips.keys().next().value!)
      clips.set(cacheKey, clip)
      if (generation === id && audio.state !== 'running') notice.value = 'Tap Replay to enable audio.'
    } catch {
      if (generation !== id) return
      if (heard) {
        notice.value = 'The announcement was cut short. Tap Replay.'
        return
      }
      notice.value = 'AI voice unavailable. Using device speech.'
      device(text)
    } finally {
      if (generation === id) loading.value = false
    }
  }

  function toggleVoice() {
    sound.value = !sound.value
    if (sound.value) unlock()
    else stop()
  }

  function replay(roll: Roll) {
    stop()
    void speak(roll)
  }

  onUnmounted(() => {
    document.removeEventListener('visibilitychange', suspend)
    stop()
    void context?.close()
  })

  return { voice, sound, call, speak, replay, toggleVoice, unlock, loading, notice }
}
