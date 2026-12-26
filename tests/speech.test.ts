import test from 'node:test'
import assert from 'node:assert/strict'
import { readSpeech } from '../app/speech.ts'

function stream(chunks: Uint8Array[]) {
  return new ReadableStream<Uint8Array>({
    start(controller) {
      for (const chunk of chunks) controller.enqueue(chunk)
      controller.close()
    },
  })
}

test('speech is split into playable pieces without losing samples across odd chunks', async () => {
  const source = Int16Array.from({ length: 20000 }, (_, i) => i - 10000)
  const bytes = new Uint8Array(source.buffer)
  const pieces: Float32Array[] = []
  const clip = await readSpeech(stream([bytes.slice(0, 7001), bytes.slice(7001, 25004), bytes.slice(25004)]), p => pieces.push(p))
  assert.equal(clip.length, source.length)
  assert.deepEqual(pieces.flatMap(p => [...p]), [...clip])
  assert.ok(pieces.length > 1)
  assert.equal(clip[0], -10000 / 32768)
})

test('an empty stream is an error, so device speech can take over', async () => {
  await assert.rejects(readSpeech(stream([]), () => {}))
})
