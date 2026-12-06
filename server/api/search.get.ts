import { servicesFor, toHttpError } from '../utils/services'
import { optionalText, TEXT_MAX } from '../utils/validate'

export default defineEventHandler(async (event) => {
  const query = getQuery(event)
  try {
    const q = optionalText(query.q, 'q', TEXT_MAX, 'queryRequired') as string
    return await servicesFor(event).search(q)
  } catch (err) {
    toHttpError(err)
  }
})
