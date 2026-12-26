import type { Resource, Building, Roll } from '../shared/harvest'

const layout: [Resource | 'Desert', number][] = [
  ['Wood',10], ['Sheep',2], ['Brick',9],
  ['Ore',12], ['Wheat',8], ['Wood',4], ['Sheep',10],
  ['Brick',5], ['Sheep',11], ['Desert',0], ['Brick',8], ['Wheat',3],
  ['Wood',9], ['Ore',6], ['Wheat',5], ['Wood',11],
  ['Sheep',4], ['Wheat',3], ['Ore',6],
]
export const tiles = layout.map(([resource, number], i) => {
  const row = [0,3,7,12,16].findLastIndex(start => i >= start)
  const col = i - [0,3,7,12,16][row]! - 2 + Math.abs(row - 2) / 2
  return { resource, number, x: 360 + col * 109.12, y: 278 + (row - 2) * 94.5 }
})

function place(index: number, corner: number, player: Building['player'], kind: Building['kind'] = 'settlement') {
  const tile = tiles[index]!
  const radians = corner * Math.PI / 3
  return { player, kind, x: tile.x + Math.sin(radians) * 63, y: tile.y - Math.cos(radians) * 63, angle: corner * 60 }
}
export const buildings = [
  place(4,5,'Red','city'), place(4,2,'Blue'), place(10,2,'Orange'),
  place(0,5,'Blue'), place(2,3,'Orange'), place(7,3,'Orange','city'),
  place(13,3,'Red'), place(15,3,'Blue','city'), place(16,5,'Red'),
]

export function demoRoll(a: number, b: number): Roll {
  const result: Roll = { dice: [a,b], tiles: [], problem: '' }
  for (const tile of tiles) {
    if (tile.number !== a + b || tile.resource === 'Desert') continue
    result.tiles.push({
      resource: tile.resource,
      blocked: false,
      buildings: buildings.filter(p => Math.hypot(tile.x - p.x, tile.y - p.y) < 64),
    })
  }
  return result
}
