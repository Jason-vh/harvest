function jpeg(source: HTMLVideoElement | HTMLImageElement) {
  const canvas = document.createElement('canvas')
  const width = source instanceof HTMLImageElement ? source.naturalWidth : source.videoWidth
  const height = source instanceof HTMLImageElement ? source.naturalHeight : source.videoHeight
  const scale = Math.min(1, 2400 / Math.max(width, height))
  canvas.width = Math.round(width * scale)
  canvas.height = Math.round(height * scale)
  canvas.getContext('2d')!.drawImage(source, 0, 0, canvas.width, canvas.height)
  return canvas.toDataURL('image/jpeg', .91)
}

export async function photo(file: File) {
  const img = new Image()
  img.src = URL.createObjectURL(file)
  try {
    await img.decode()
    return jpeg(img)
  } finally {
    URL.revokeObjectURL(img.src)
  }
}

export function useCamera(onLost: () => void) {
  const video = ref<HTMLVideoElement>()
  const live = ref(false)
  const connecting = ref(false)
  let connection = 0
  let stream: MediaStream | undefined
  let lock: WakeLockSentinel | undefined

  async function wake() {
    if (!navigator.wakeLock || !live.value || document.hidden || (lock && !lock.released)) return
    try {
      lock = await navigator.wakeLock.request('screen')
      if (!live.value) await lock.release()
    } catch { /* Low power mode can disable wake locks. */ }
  }

  function release() {
    connection++
    connecting.value = false
    stream?.getTracks().forEach(track => track.stop())
    stream = undefined
    if (video.value) video.value.srcObject = null
  }

  function stop() {
    live.value = false
    release()
    void lock?.release()
    lock = undefined
  }

  function capture() {
    if (!live.value || connecting.value || !video.value || video.value.readyState < 2) return
    return jpeg(video.value)
  }

  async function connect() {
    release()
    const id = connection
    connecting.value = true
    try {
      const next = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' }, width: { ideal: 2560 }, height: { ideal: 1920 } },
        audio: false,
      })
      if (id !== connection || !video.value) {
        next.getTracks().forEach(track => track.stop())
        return false
      }
      stream = next
      next.getVideoTracks()[0]!.onended = reconnect
      video.value.srcObject = next
      await video.value.play()
      return id === connection
    } catch (error) {
      if (id !== connection) return false
      release()
      throw error
    } finally {
      if (id === connection) connecting.value = false
    }
  }

  async function start() {
    live.value = await connect()
    void wake()
  }

  // iOS ends or freezes the camera when the phone locks, so returning always opens a new stream.
  async function reconnect() {
    if (!live.value || document.hidden || connecting.value) return
    try {
      await connect()
      void wake()
    } catch {
      stop()
      onLost()
    }
  }

  function visibility() {
    if (document.hidden) release()
    else void reconnect()
  }

  onMounted(() => {
    document.addEventListener('visibilitychange', visibility)
    window.addEventListener('pagehide', release)
    window.addEventListener('pageshow', reconnect)
  })
  onUnmounted(() => {
    document.removeEventListener('visibilitychange', visibility)
    window.removeEventListener('pagehide', release)
    window.removeEventListener('pageshow', reconnect)
    stop()
  })
  return { video, live, connecting, start, stop, capture }
}
