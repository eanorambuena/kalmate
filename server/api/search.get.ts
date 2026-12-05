import { apiError } from '../utils/apiError'
import { servicesFor, toHttpError } from '../utils/services'

export default defineEventHandler(async (event) => {
  const q = getQuery(event).q as string | undefined
  if (!q) throw apiError(400, 'queryRequired')
  try {
    return await servicesFor(event).search(q)
  } catch (err) {
    toHttpError(err)
  }
})
