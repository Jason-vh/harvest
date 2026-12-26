import test from 'node:test'
import assert from 'node:assert/strict'
import { announce, issue, type Roll } from '../shared/harvest.ts'
import { demoRoll } from './board-fixture.ts'

test('the demo is a valid standard board for all 36 rolls', () => {
  for (let a = 1; a <= 6; a++) {
    for (let b = 1; b <= 6; b++) assert.equal(issue(demoRoll(a,b)), undefined)
  }
  assert.equal(announce(demoRoll(5,3)), '8! Red gets 2 Wheat. Blue gets 1 Wheat. Orange gets 1 Brick.')
  assert.equal(announce(demoRoll(3,4)), 'Seven! Move the robber. No resources this turn.')
})

test('a shared city earns twice on each tile unless the robber blocks production', () => {
  const roll: Roll = {
    dice: [4,5], problem: '',
    tiles: [
      { resource: 'Ore', blocked: false, buildings: [{ player:'Blue',kind:'city' }] },
      { resource: 'Ore', blocked: false, buildings: [{ player:'Blue',kind:'city' }] },
    ],
  }
  assert.equal(announce(roll), '9! Blue gets 4 Ore.')
  roll.tiles[0]!.blocked = true
  assert.equal(announce(roll), '9! The robber blocks Ore. Blue gets 2 Ore.')
})

test('nobody collects when no building touches a matching tile', () => {
  const roll: Roll = { dice:[5,3], tiles:[], problem:'' }
  assert.equal(issue(roll), undefined)
  assert.equal(announce(roll), '8! Nobody collects this time.')
})

test('unreadable dice are not announced', () => {
  assert.ok(issue({ dice:[7,1], tiles:[], problem:'' }))
  assert.ok(issue({ dice:[], tiles:[], problem:'' }))
  assert.ok(issue({ ...demoRoll(1,1), problem:'Dice are blurry.' }))
})
