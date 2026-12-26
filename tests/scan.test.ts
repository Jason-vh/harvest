import test from 'node:test'
import assert from 'node:assert/strict'
import { openReply, readRoll, scanRequest } from '../server/scan.ts'
import { announce, details, issue, opening } from '../shared/harvest.ts'

type Row = { player: string, type: string, hex: string, robber: boolean }

function read(red: number | null, yellow: number | null, collects: Row[] = []) {
  return readRoll(JSON.stringify({ red, yellow, collects }))
}
function row(player: string, hex: string, type = 'settlement', robber = false): Row {
  return { player, type, hex, robber }
}

test('the request sends one full photo with a strict schema', () => {
  const { input, text } = scanRequest('photo')
  assert.deepEqual(input[0]!.content.map(part => part.image_url).filter(Boolean), ['photo'])
  const { schema, strict } = text.format
  assert.equal(strict, true)
  assert.equal(schema.additionalProperties, false)
  assert.deepEqual(schema.required, ['red', 'yellow', 'collects'])
})

test('cities double, repeated tiles add up and the robber blocks its hex', () => {
  const roll = read(5, 5, [
    row('Red', 'Wood10', 'city'), row('Red', 'Wood10'), row('White', 'Wheat10'),
    row('Blue', 'Wheat10', 'city', true),
  ])
  assert.equal(announce(roll), '10! The robber blocks Wheat. Red gets 3 Wood. White gets 1 Wheat.')
})

test('an empty list means nobody collects and seven never pays', () => {
  assert.equal(announce(read(6, 3)), '9! Nobody collects this time.')
  assert.equal(announce(read(6, 1, [row('Red', 'Ore6')])), 'Seven! Move the robber. No resources this turn.')
})

test('a building on the wrong number is dropped and flagged', () => {
  const roll = read(5, 1, [row('Red', 'Brick6'), row('White', 'Ore11')])
  assert.equal(announce(roll), '6! Check the buildings. Some may be missing. Red gets 1 Brick.')
})

test('an unreadable die asks for another photo', () => {
  assert.equal(issue(read(5, null)), 'Red shows 5. Show both top faces and scan again.')
  assert.equal(issue(read(null, null)), 'Show both top faces and scan again.')
})

test('replies outside the schema are rejected', () => {
  assert.throws(() => read(7, 1))
  assert.throws(() => read(5, 1, [row('Purple', 'Brick6')]))
  assert.throws(() => readRoll('not JSON'))
})

function events(deltas: string[], last = 'response.completed') {
  const lines = deltas.map(delta => ({ type: 'response.output_text.delta', delta }))
  const text = [...lines, { type: last }].map(event => `event: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`).join('')
  const bytes = new TextEncoder().encode(text)
  return new ReadableStream<Uint8Array>({
    start(controller) {
      for (let i = 0; i < bytes.length; i += 37) controller.enqueue(bytes.slice(i, i + 37))
      controller.close()
    },
  })
}

test('the dice are known before the buildings have been written', async () => {
  const reply = await openReply(events(['{"red":5', ',"yellow":1,', '"collects":[]}']))
  assert.deepEqual(reply.dice, [5, 1])
  assert.equal(await reply.finish(), '{"red":5,"yellow":1,"collects":[]}')
})

test('an unreadable die is never called early', async () => {
  const reply = await openReply(events(['{"red":5,"yellow":null,"collects":[]}']))
  assert.equal(reply.dice, undefined)
  assert.equal(issue(readRoll(await reply.finish())), 'Red shows 5. Show both top faces and scan again.')
})

test('a reply that fails part-way is an error, not a payout', async () => {
  const reply = await openReply(events(['{"red":5,"yellow":1,'], 'response.failed'))
  await assert.rejects(reply.finish())
})

test('the called number and the spoken payouts join into one announcement', () => {
  const roll = read(5, 1, [row('Red', 'Brick6')])
  assert.equal(opening(6) + ' ' + details(roll), announce(roll))
  assert.equal(details(read(6, 1)), '')
})
