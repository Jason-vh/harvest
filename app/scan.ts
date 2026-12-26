import type { ScanUpdate } from '#shared/scans'

type Result = Extract<ScanUpdate, { roll: unknown }>

export async function requestScan(key: string, image: string, onDice: (dice: number[]) => void): Promise<Result> {
  const response = await fetch('/api/read', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ key, image }),
  })
  if (!response.ok || !response.body) {
    const reply = await response.json().catch(() => null)
    throw new Error(reply?.statusMessage || 'Connection failed. Try again.')
  }

  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  let pending = ''
  while (true) {
    const { done, value } = await reader.read()
    if (done) throw new Error('Connection failed. Try again.')
    const lines = (pending + decoder.decode(value, { stream: true })).split('\n')
    pending = lines.pop()!
    for (const line of lines) {
      const update: ScanUpdate = JSON.parse(line)
      if ('roll' in update) return update
      onDice(update.dice)
    }
  }
}
