/**
 * Re-checks the session when the page is seen again (window focus, tab becoming visible), so an
 * expired session drops the Pro UI without a reload. Throttled: at most one check per interval.
 */
export const SESSION_RECHECK_MS = 60_000

type Listening = Pick<EventTarget, 'addEventListener' | 'removeEventListener'>

export interface SessionRecheckOptions {
  win: Listening
  doc: Listening & { visibilityState: string }
  recheck: () => unknown
  now?: () => number
  minIntervalMs?: number
}

/**
 * Starts listening. The mount check counts as the first one, so the first focus within the interval
 * does not repeat it. Returns a function that removes the listeners.
 */
export function watchSessionRecheck(opts: SessionRecheckOptions): () => void {
  const now = opts.now ?? Date.now
  const minInterval = opts.minIntervalMs ?? SESSION_RECHECK_MS
  let last = now()

  const onVisible = () => {
    if (opts.doc.visibilityState !== 'visible') return
    const t = now()
    if (t - last < minInterval) return
    last = t
    void opts.recheck()
  }

  opts.win.addEventListener('focus', onVisible)
  opts.doc.addEventListener('visibilitychange', onVisible)
  return () => {
    opts.win.removeEventListener('focus', onVisible)
    opts.doc.removeEventListener('visibilitychange', onVisible)
  }
}
