import { z } from 'zod'

export const players = ['Red', 'Blue', 'Orange', 'White', 'Green', 'Brown'] as const
export const resources = ['Wheat', 'Wood', 'Brick', 'Sheep', 'Ore'] as const

const building = z.object({
  player: z.enum(players),
  kind: z.enum(['settlement', 'city']),
})
const tile = z.object({
  resource: z.enum(resources),
  blocked: z.boolean(),
  buildings: z.array(building).max(12),
})
export const observation = z.object({
  dice: z.array(z.int()),
  tiles: z.array(tile).max(10),
  problem: z.string(),
  checks: z.array(z.enum(['board', 'tiles', 'buildings', 'robber'])).max(4).optional(),
})
export type Building = z.infer<typeof building>
export type Tile = z.infer<typeof tile>
export type Roll = z.infer<typeof observation>
export type Player = Building['player']
export type Resource = Tile['resource']

export function sum(roll: Roll) {
  return roll.dice.reduce((a, b) => a + b, 0)
}

export function issue(roll: Roll) {
  if (roll.problem) return roll.problem
  if (roll.dice.length !== 2 || roll.dice.some(n => n < 1 || n > 6)) return 'Show both dice clearly.'
}

export function payouts(roll: Roll) {
  const grouped = new Map<Player, Map<Resource, number>>()
  if (sum(roll) === 7) return grouped
  for (const tile of roll.tiles) {
    if (tile.blocked) continue
    for (const { player, kind } of tile.buildings) {
      const items = grouped.get(player) ?? new Map<Resource, number>()
      items.set(tile.resource, (items.get(tile.resource) ?? 0) + (kind === 'city' ? 2 : 1))
      grouped.set(player, items)
    }
  }
  return grouped
}

export function warning(roll: Roll) {
  if (!roll.checks?.length) return ''
  if (roll.checks.includes('board')) return 'Could not read the board. Check payouts manually.'
  if (!roll.tiles.length) return 'Could not read the matching tiles. Check payouts manually.'
  const notes = []
  if (roll.checks.includes('robber')) notes.push('Check the robber. Estimates ignore it.')
  if (roll.checks.includes('tiles')) notes.push('Some tiles are missing.')
  if (roll.checks.includes('buildings')) notes.push('Check the buildings. Some may be missing.')
  return notes.join(' ')
}

export const nobody = 'Nobody collects this time.'

export function opening(total: number) {
  return total === 7 ? 'Seven! Move the robber. No resources this turn.' : total + '!'
}

export function details(roll: Roll) {
  if (sum(roll) === 7) return ''
  const lines = []
  const caution = warning(roll)
  if (caution) lines.push(caution)
  for (const tile of roll.tiles) {
    if (tile.blocked) lines.push('The robber blocks ' + tile.resource + '.')
  }
  const takes = payouts(roll)
  if (!takes.size && !caution) lines.push(nobody)
  for (const [player, items] of takes) {
    lines.push(player + ' gets ' + Array.from(items, ([r, count]) => count + ' ' + r).join(' and ') + '.')
  }
  return lines.join(' ')
}

export function announce(roll: Roll) {
  return [opening(sum(roll)), details(roll)].filter(Boolean).join(' ')
}
