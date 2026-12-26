import { historyAccess } from '../../history'
import { observation, issue } from '../../../shared/harvest'

export default defineEventHandler(async event => {
  const length = Number(getHeader(event, 'content-length'))
  if (!getHeader(event, 'content-type')?.startsWith('application/json') || !length || length > 8192)
    throw createError({statusCode: 400})
  const access = historyAccess(event)
  const id = getRouterParam(event, 'id')!
  const roll = await readValidatedBody(event, observation.parse)
  if (issue(roll)) throw createError({statusCode: 400})
  if (!access?.store.confirm(access.owner, id, roll)) throw createError({statusCode: 404})
  return { saved: true }
})
