import { randomUUID, createHash } from 'node:crypto'
import { join } from 'node:path'
import type { H3Event } from 'h3'
import { ScanStore } from './scan-store'

let store: ScanStore | undefined

export function historyAccess(event: H3Event) {
  setHeader(event, 'Cache-Control', 'private, no-store')
  const path = process.env.HARVEST_HISTORY_DIR
  if (!path) return
  let cookie = getCookie(event, 'harvest-history')
  if (!cookie || !/^[a-f0-9-]{36}$/.test(cookie)) {
    cookie = randomUUID()
    setCookie(event, 'harvest-history', cookie, {
      path: '/api', httpOnly: true, sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production', maxAge: 31536000,
    })
  }
  const owner = createHash('sha256').update(cookie).digest('hex')
  store ??= new ScanStore(join(path, 'history.sqlite'))
  return { owner, store }
}
