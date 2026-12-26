import { historyAccess } from '../../history'

export default defineEventHandler(event => {
  const access = historyAccess(event)
  access?.store.clear(access.owner)
  return { cleared: true }
})
