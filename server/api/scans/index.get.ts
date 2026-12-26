import { historyAccess } from '../../history'

export default defineEventHandler(event => {
  const access = historyAccess(event)
  if (!access) return null
  return access.store.list(access.owner)
})
