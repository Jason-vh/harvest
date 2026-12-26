import { historyAccess } from '../../history'

export default defineEventHandler(event => {
  const access = historyAccess(event)
  const scan = access?.store.get(access.owner, getRouterParam(event, 'id')!)
  if (!scan) throw createError({statusCode: 404})
  return scan
})
