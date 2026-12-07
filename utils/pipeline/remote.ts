// Client side of the server run. The editor never computes a node itself: it posts the graph to
// /api/pipeline/run and shows what comes back. Pure (fetch is passed in) so it can be tested.
import type { PipelineSpec } from './types.ts'

export interface RemoteEntitlements {
  plan: string
  allowedNodes: string[]
  allowedTemplates: string[]
}

export type RemoteRun =
  | { ok: true; results: Record<string, any> }
  | { ok: false; status: number; code: string; params?: Record<string, any>; nodes?: string[]; retryAfter?: number }

/** Runs the graph on the server. Network failures come back as `pipelineUnreachable` (status 0). */
export async function runOnServer(spec: PipelineSpec, fetchImpl: typeof fetch = fetch): Promise<RemoteRun> {
  let res: Response
  try {
    res = await fetchImpl('/api/pipeline/run', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(spec),
    })
  } catch {
    return { ok: false, status: 0, code: 'pipelineUnreachable' }
  }
  const body: any = await res.json().catch(() => null)
  if (res.ok) return { ok: true, results: body?.results ?? {} }
  const data = body?.data ?? {}
  const retry = Number(res.headers?.get?.('retry-after'))
  return {
    ok: false,
    status: res.status,
    code: typeof data.code === 'string' ? data.code : 'unknownError',
    ...(data.params ? { params: data.params } : {}),
    ...(Array.isArray(data.nodes) ? { nodes: data.nodes.filter((n: unknown): n is string => typeof n === 'string') } : {}),
    ...(Number.isFinite(retry) && retry > 0 ? { retryAfter: retry } : {}),
  }
}

/** What the server says this session may use. Null when the request fails, so the caller can fall back. */
export async function loadEntitlements(fetchImpl: typeof fetch = fetch): Promise<RemoteEntitlements | null> {
  try {
    const res = await fetchImpl('/api/pipeline/entitlements')
    if (!res.ok) return null
    const body: any = await res.json()
    if (!Array.isArray(body?.allowedNodes) || !Array.isArray(body?.allowedTemplates)) return null
    return body
  } catch {
    return null
  }
}
