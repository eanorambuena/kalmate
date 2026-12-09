import { apiCacheControl } from '../utils/apiCacheHeaders'

// Lets the browser reuse public market data for a short time (repeat navigations, several components asking
// for the same symbol) instead of hitting the Worker again. See server/utils/apiCacheHeaders.ts.
export default defineNitroPlugin((nitro) => {
  nitro.hooks.hook('beforeResponse', (event) => {
    const value = apiCacheControl(
      event.method,
      event.path,
      getResponseStatus(event),
      getResponseHeader(event, 'cache-control') as string | undefined,
    )
    if (value) setResponseHeader(event, 'cache-control', value)
  })
})
