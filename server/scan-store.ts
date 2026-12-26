import { DatabaseSync } from 'node:sqlite'
import { randomUUID } from 'node:crypto'
import type { SavedScan, ScanSummary } from '../shared/scans'
import type { Roll } from '../shared/harvest'

type NewScan = Omit<SavedScan, 'id' | 'created' | 'confirmed'>

export class ScanStore {
  private db: DatabaseSync

  constructor(path: string) {
    this.db = new DatabaseSync(path)
    this.db.exec(`
      PRAGMA secure_delete = ON;
      PRAGMA busy_timeout = 3000;
      CREATE TABLE IF NOT EXISTS scans (
        id TEXT UNIQUE NOT NULL,
        owner TEXT NOT NULL,
        created TEXT NOT NULL,
        original TEXT NOT NULL,
        confirmed TEXT,
        review INTEGER NOT NULL,
        problem TEXT NOT NULL,
        model TEXT NOT NULL,
        jpeg BLOB NOT NULL,
        raw TEXT NOT NULL,
        scores TEXT NOT NULL
      );
      CREATE TRIGGER IF NOT EXISTS keep_latest AFTER INSERT ON scans BEGIN
        DELETE FROM scans WHERE rowid IN
          (SELECT rowid FROM scans ORDER BY rowid DESC LIMIT -1 OFFSET 20);
      END;
    `)
  }

  save(owner: string, scan: NewScan) {
    const id = randomUUID()
    this.db.prepare(`INSERT INTO scans
      (id, owner, created, original, review, problem, model, jpeg, raw, scores)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(
      id, owner, new Date().toISOString(), JSON.stringify(scan.original),
      Number(scan.review), scan.problem, scan.model,
      Buffer.from(scan.image.split(',')[1]!, 'base64'), scan.raw, JSON.stringify(scan.scores),
    )
    return id
  }

  list(owner: string): ScanSummary[] {
    return this.db.prepare(`SELECT id, created, original, confirmed, review, problem
      FROM scans WHERE owner = ? ORDER BY rowid DESC`).all(owner).map(summary)
  }

  get(owner: string, id: string): SavedScan | undefined {
    const row = this.db.prepare('SELECT * FROM scans WHERE id = ? AND owner = ?').get(id, owner)
    if (!row) return
    return {
      ...summary(row),
      model: String(row.model),
      image: 'data:image/jpeg;base64,' + Buffer.from(row.jpeg as Uint8Array).toString('base64'),
      raw: String(row.raw),
      scores: JSON.parse(String(row.scores)),
    }
  }

  confirm(owner: string, id: string, roll: Roll) {
    return this.db.prepare(`UPDATE scans SET confirmed = ?
      WHERE id = ? AND owner = ? AND review = 1 AND confirmed IS NULL`)
      .run(JSON.stringify(roll), id, owner).changes === 1
  }

  clear(owner: string) {
    this.db.prepare('DELETE FROM scans WHERE owner = ?').run(owner)
  }

  close() {
    this.db.close()
  }
}

function summary(row: Record<string, unknown>): ScanSummary {
  return {
    id: String(row.id),
    created: String(row.created),
    original: JSON.parse(String(row.original)),
    confirmed: row.confirmed ? JSON.parse(String(row.confirmed)) : null,
    review: Boolean(row.review),
    problem: String(row.problem),
  }
}
