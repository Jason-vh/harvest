import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { ScanStore } from '../server/scan-store.ts'
import { demoRoll } from './board-fixture.ts'

const scan = {
  original: demoRoll(5,3), image: 'data:image/jpeg;base64,YWJj', review: true,
  model:'test', raw:'{"answers":[]}', scores:[{name:'die_1',choice:'5',confidence:.8}], problem:'',
}

test('only the latest 20 attempts persist across restarts, including failures', () => {
  const dir = mkdtempSync(join(tmpdir(), 'harvest-test-'))
  const file = join(dir, 'scans.sqlite')
  let db = new ScanStore(file)
  try {
    const first = db.save('a', scan)
    for (let i=0; i<19; i++) db.save('a', scan)
    const last = db.save('b', {...scan, problem:'Unreadable'})
    db.close()
    db = new ScanStore(file)
    assert.equal(db.get('a',first), undefined)
    assert.equal(db.list('a').length,19)
    assert.equal(db.list('b')[0]!.problem, 'Unreadable')
    assert.equal(db.get('b',last)?.image,scan.image)
    assert.equal(db.get('a',last),undefined)
    db.clear('a')
    assert.equal(db.list('a').length,0)
    assert.equal(db.list('b').length,1)
  } finally {
    db.close()
    rmSync(dir,{recursive:true})
  }
})

test('only the original browser can confirm once and the prediction remains intact', () => {
  const db = new ScanStore(':memory:')
  const id = db.save('a',scan)
  const edit = demoRoll(5,3)
  edit.tiles[0]!.blocked = true
  assert.equal(db.confirm('b',id,edit),false)
  assert.equal(db.confirm('a',id,edit),true)
  assert.equal(db.confirm('a',id,scan.original),false)
  const saved = db.get('a',id)!
  assert.deepEqual(saved.original,scan.original)
  assert.deepEqual(saved.confirmed,edit)
  assert.deepEqual(saved.scores,scan.scores)
  assert.equal(saved.raw,scan.raw)
  db.close()
})
