import { z } from 'zod'
import { model, readRoll, startScan } from '../scan'
import { issue, type Roll } from '../../shared/harvest'
import type { ScanUpdate } from '../../shared/scans'
import { historyAccess } from '../history'

const request = z.object({
  key: z.string().trim().max(512),
  image: z.string().max(6_000_000).regex(/^data:image\/jpeg;base64,[\w+/]+=*$/),
})

function explain(status?: number) {
  if (status === 401 || status === 403 || status === 404) return `Check your OpenAI key and its access to ${model}.`
  if (status === 429) return 'OpenAI limit reached. Check your quota or try later.'
  if (status === 400) return 'OpenAI rejected the scan request.'
  return 'OpenAI could not complete the scan. Try again.'
}

export default defineEventHandler(async event => {
  if (!getHeader(event, 'content-type')?.startsWith('application/json'))
    throw createError({ statusCode: 415 })
  const length = Number(getHeader(event, 'content-length'))
  if (!length || length > 6_100_000) throw createError({ statusCode: 413 })
  const { key, image } = await readValidatedBody(event, request.parse)
  const token = key || process.env.OPENAI_API_KEY
  if (!token) throw createError({ statusCode: 401, statusMessage: 'Add an OpenAI API key in Settings.' })

  let access: ReturnType<typeof historyAccess>
  try {
    access = historyAccess(event)
  } catch {
    console.warn('Private scan storage unavailable')
  }

  async function scan(send: (update: ScanUpdate) => void) {
    let raw = ''
    let roll: Roll
    try {
      const reply = await startScan(token!, image)
      if (reply.dice) send({ dice: reply.dice })
      raw = await reply.finish()
      roll = readRoll(raw)
    } catch (error) {
      roll = { dice: [], tiles: [], problem: explain((error as { status?: number }).status) }
    }

    let scanId: string | undefined
    try {
      scanId = access?.store.save(access.owner, {
        image, original: roll, model, raw, scores: [], review: false, problem: issue(roll) || '',
      })
    } catch {
      console.warn('Private scan storage unavailable')
    }
    send({ roll, diagnostics: { model, raw, scanId } })
  }

  setHeader(event, 'Content-Type', 'application/x-ndjson')
  setHeader(event, 'Cache-Control', 'private, no-store')
  setHeader(event, 'X-Accel-Buffering', 'no')
  const encoder = new TextEncoder()
  let open = true
  return sendStream(event, new ReadableStream<Uint8Array>({
    async start(controller) {
      await scan(update => {
        if (open) controller.enqueue(encoder.encode(JSON.stringify(update) + '\n'))
      })
      if (open) controller.close()
    },
    cancel() {
      open = false
    },
  }))
})
