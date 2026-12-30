import { getHistory } from '../../utils/yahoo'
import { handleMcp } from '../utils/mcp'
import { servicesFor } from '../utils/services'

// Remote MCP endpoint: https://kalmate.pages.dev/mcp. See server/utils/mcp.ts.
export default defineEventHandler(async (event) => {
  if (event.method !== 'POST') {
    setResponseStatus(event, 405)
    setResponseHeader(event, 'allow', 'POST')
    return null
  }
  let body: unknown
  try {
    body = await readBody(event)
  } catch {
    body = null
  }
  const answer = await handleMcp(body, {
    services: servicesFor(event),
    history: getHistory as any,
    today: () => new Date().toISOString().slice(0, 10),
  })
  if (!answer) {
    setResponseStatus(event, 202)
    return null
  }
  return answer
})
