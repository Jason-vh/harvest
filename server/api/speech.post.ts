import { z } from 'zod'
import { announce, details, issue, observation } from '../../shared/harvest'

const request = z.object({
  voice: z.enum(['marin', 'cedar', 'coral']),
  key: z.string().trim().max(512),
  roll: observation,
  called: z.boolean(),
})

export default defineEventHandler(async event => {
  if (!getHeader(event, 'content-type')?.startsWith('application/json'))
    throw createError({ statusCode: 415 })
  const { voice, key, roll, called } = await readValidatedBody(event, request.parse)
  const input = called ? details(roll) : announce(roll)
  if (issue(roll) || !input) throw createError({ statusCode: 400 })
  const token = key || process.env.OPENAI_API_KEY
  if (!token) throw createError({ statusCode: 401 })

  const speech = await fetch('https://api.openai.com/v1/audio/speech', {
    method: 'POST',
    signal: AbortSignal.timeout(20_000),
    headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: 'gpt-4o-mini-tts',
      voice,
      input,
      response_format: 'pcm',
      instructions: 'You are hosting a board game for friends around a table. Speak in natural, warm, conversational English, with a little playful energy, not like a commercial. If there is a number to call, call it clearly and pause briefly. Give each player their payout at a brisk, relaxed pace. Emphasize the colors and quantities. Read only the supplied words.',
    }),
  }).catch(() => undefined)
  if (!speech?.ok || !speech.body) throw createError({ statusCode: 502, statusMessage: 'Speech unavailable' })

  setHeader(event, 'Content-Type', 'audio/pcm')
  setHeader(event, 'Cache-Control', 'private, no-store')
  setHeader(event, 'X-Accel-Buffering', 'no')
  return sendStream(event, speech.body)
})
