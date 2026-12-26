// Speech arrives as 24 kHz, 16-bit little-endian mono. Quarter-second pieces keep playback smooth.
const pieceBytes = 12000

export function decode(bytes: Uint8Array) {
  const samples = new Float32Array(Math.floor(bytes.length / 2))
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.length)
  for (let i = 0; i < samples.length; i++) samples[i] = view.getInt16(i * 2, true) / 32768
  return samples
}

function join(a: Uint8Array, b: Uint8Array) {
  const joined = new Uint8Array(a.length + b.length)
  joined.set(a)
  joined.set(b, a.length)
  return joined
}

export async function readSpeech(body: ReadableStream<Uint8Array>, onPiece: (samples: Float32Array<ArrayBuffer>) => void) {
  const reader = body.getReader()
  let all = new Uint8Array()
  let sent = 0
  while (true) {
    const { done, value } = await reader.read()
    if (value) all = join(all, value)
    const ready = done ? all.length - all.length % 2 : sent + Math.floor((all.length - sent) / pieceBytes) * pieceBytes
    if (ready > sent) onPiece(decode(all.subarray(sent, ready)))
    sent = ready
    if (done) break
  }
  if (!sent) throw new Error('Empty speech')
  return decode(all)
}
