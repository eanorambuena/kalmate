import { describe, it, beforeEach, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import { useAccount } from '../composables/useAccount.ts'
import { usePlan } from '../composables/usePlan.ts'
import { planCookieClearHeader } from '../utils/billing/planStorage.ts'
import { watchSessionRecheck, SESSION_RECHECK_MS } from '../utils/auth/sessionRecheck.ts'

/**
 * Client account state, executed for real: useAccount and usePlan run against a fake browser
 * (a document.cookie jar, a localStorage map, Nuxt's useState and $fetch) installed on globalThis.
 */
type Reply = { status?: 'ok'; body?: unknown } | { status: 'fail' }
const g = globalThis as any

let jar: Map<string, string>
let store: Map<string, string>
let states: Map<string, { value: unknown }>
let replies: Record<string, Reply[]>
let calls: string[]
const saved = { document: g.document, window: g.window, location: g.location, useState: g.useState, $fetch: g.$fetch }

beforeEach(() => {
  jar = new Map()
  store = new Map()
  states = new Map()
  replies = {}
  calls = []
  g.document = {
    get cookie() { return [...jar].map(([k, v]) => `${k}=${v}`).join('; ') },
    set cookie(line: string) {
      const [pair, ...attrs] = line.split(';').map(s => s.trim())
      const i = pair!.indexOf('=')
      const name = pair!.slice(0, i)
      if (attrs.includes('Max-Age=0')) jar.delete(name)
      else jar.set(name, pair!.slice(i + 1))
    },
  }
  g.location = { protocol: 'http:' }
  g.window = {
    localStorage: {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => { store.set(k, String(v)) },
      removeItem: (k: string) => { store.delete(k) },
    },
  }
  g.useState = (key: string, init: () => unknown) => {
    let s = states.get(key)
    if (!s) { s = { value: init() }; states.set(key, s) }
    return s
  }
  // Each URL pops its queued replies; the last one repeats.
  g.$fetch = async (url: string) => {
    calls.push(url)
    const queue = replies[url] ?? []
    const reply = queue.length > 1 ? queue.shift()! : queue[0]
    if (!reply || reply.status === 'fail') throw new Error('network down')
    return reply.body
  }
})

afterEach(() => {
  g.document = saved.document
  g.window = saved.window
  g.location = saved.location
  g.useState = saved.useState
  g.$fetch = saved.$fetch
})

const proAccount = { user: { username: 'ana', plan: 'pro' } }
const freeAccount = { user: { username: 'ana', plan: 'free' } }

describe('sign-out resets the plan to Free', () => {
  it('logout then syncFromStorage gives free for a previously Pro account', async () => {
    jar.set('kalmate-plan', 'pro')
    store.set('kalmate-plan', 'pro')
    replies['/api/auth/me'] = [{ body: proAccount }]
    replies['/api/auth/logout'] = [{ body: { success: true } }]

    const account = useAccount()
    await account.refresh()
    assert.equal(usePlan().plan.value, 'pro')

    await account.logout()
    usePlan().syncFromStorage()

    assert.equal(usePlan().plan.value, 'free')
    assert.equal(account.user.value, null)
    assert.equal(jar.get('kalmate-plan'), 'free', 'cookie no longer claims Pro')
    assert.equal(store.get('kalmate-plan'), 'free', 'localStorage no longer claims Pro')
  })

  it('a logout whose request fails still resets the plan to free', async () => {
    jar.set('kalmate-plan', 'pro')
    store.set('kalmate-plan', 'pro')
    replies['/api/auth/me'] = [{ body: proAccount }]
    replies['/api/auth/logout'] = [{ status: 'fail' }]

    const account = useAccount()
    await account.refresh()
    await account.logout().catch(() => {})
    usePlan().syncFromStorage()

    assert.equal(usePlan().plan.value, 'free')
  })

  it('the server logout clears the plan cookie with the same path as the client mirror', () => {
    const header = planCookieClearHeader(false)
    assert.match(header, /^kalmate-plan=;/)
    assert.match(header, /Path=\/(;|$)/)
    assert.match(header, /Max-Age=0/)
    assert.match(planCookieClearHeader(true), /; Secure/)
  })
})

describe('a failed /api/auth/me does not fall back to the cookie claim', () => {
  it('keeps the signed-in account and its plan when a later check fails', async () => {
    replies['/api/auth/me'] = [{ body: proAccount }]
    const account = useAccount()
    await account.refresh()
    assert.equal(usePlan().plan.value, 'pro')

    // The API goes down: the account stays, the plan is not downgraded, the prompt does not appear.
    replies['/api/auth/me'] = [{ status: 'fail' }]
    await account.refresh()
    assert.equal(account.user.value?.username, 'ana', 'account kept, not replaced by the signed-out prompt')
    assert.equal(account.ready.value, true)
    assert.equal(account.error.value, true)
    assert.equal(usePlan().plan.value, 'pro')
  })

  it('a single transient failure is retried once and the account is then loaded', async () => {
    replies['/api/auth/me'] = [{ status: 'fail' }, { body: proAccount }]
    const account = useAccount()
    await account.refresh()
    assert.equal(calls.filter(c => c === '/api/auth/me').length, 2)
    assert.equal(account.user.value?.username, 'ana')
    assert.equal(usePlan().plan.value, 'pro')
    assert.equal(account.error.value, false)
  })

  it('with no known account, a failed check is Free and ignores a Pro cookie claim', async () => {
    jar.set('kalmate-plan', 'pro')
    store.set('kalmate-plan', 'pro')
    replies['/api/auth/me'] = [{ status: 'fail' }]
    const account = useAccount()
    await account.refresh()
    assert.equal(account.user.value, null)
    assert.equal(usePlan().plan.value, 'free')
    assert.equal(account.error.value, true)
    assert.equal(account.ready.value, false, 'pages keep waiting instead of showing the signed-out prompt')
  })

  it('a Free account stays Free when a later check fails, even with a Pro cookie', async () => {
    jar.set('kalmate-plan', 'pro')
    replies['/api/auth/me'] = [{ body: freeAccount }]
    const account = useAccount()
    await account.refresh()
    assert.equal(usePlan().plan.value, 'free')
    replies['/api/auth/me'] = [{ status: 'fail' }]
    await account.refresh()
    assert.equal(usePlan().plan.value, 'free')
  })
})

describe('plan claims are ignored until the account state is known', () => {
  it('a failed boot check never applies the cookie or localStorage Pro claim', async () => {
    jar.set('kalmate-plan', 'pro')
    store.set('kalmate-plan', 'pro')
    replies['/api/auth/me'] = [{ status: 'fail' }]
    const account = useAccount()
    await account.refresh()
    usePlan().syncFromStorage() // the post-hydration sync in plugins/plan.client.ts
    assert.equal(usePlan().plan.value, 'free')
    assert.equal(account.error.value, true)
    assert.equal(account.ready.value, false)
  })

  it('SSR could not resolve the session (not ready, error): the claim is not applied on sync', () => {
    jar.set('kalmate-plan', 'pro')
    store.set('kalmate-plan', 'pro')
    g.useState('account-ready', () => false).value = false
    g.useState('account-error', () => false).value = true
    usePlan().plan.value = 'free' // what the SSR plugin seeded
    usePlan().syncFromStorage()
    assert.equal(usePlan().plan.value, 'free')
  })

  it('a claim is applied once the signed-out check has settled', async () => {
    jar.set('kalmate-plan', 'pro')
    replies['/api/auth/me'] = [{ body: { user: null } }]
    const account = useAccount()
    await account.refresh()
    assert.equal(account.ready.value, true)
    assert.equal(usePlan().plan.value, 'pro', 'a settled signed-out check keeps the cookie claim')
  })
})

describe('a refresh that started before logout cannot restore the account', () => {
  it('a stale refresh that finishes after logout is discarded', async () => {
    jar.set('kalmate-plan', 'pro')
    store.set('kalmate-plan', 'pro')
    let release!: () => void
    const gate = new Promise<void>(r => { release = r })
    g.$fetch = async (url: string) => {
      calls.push(url)
      if (url === '/api/auth/me') {
        await gate
        return proAccount
      }
      return { success: true }
    }

    const account = useAccount()
    const pending = account.refresh()
    await account.logout()
    release()
    await pending

    assert.equal(account.user.value, null, 'the stale check does not sign the account back in')
    assert.equal(usePlan().plan.value, 'free')
    assert.equal(jar.get('kalmate-plan'), 'free')
    assert.equal(store.get('kalmate-plan'), 'free')
  })
})

describe('session recheck on focus and visibility', () => {
  function clock(start = 1_000_000) {
    let t = start
    return { now: () => t, advance: (ms: number) => { t += ms } }
  }
  function targets(visible = true) {
    const win = new EventTarget()
    const doc = Object.assign(new EventTarget(), { visibilityState: visible ? 'visible' : 'hidden' })
    return { win, doc }
  }

  it('rechecks on focus, but at most once per 60 seconds', () => {
    const c = clock()
    const { win, doc } = targets()
    let rechecks = 0
    watchSessionRecheck({ win, doc, now: c.now, recheck: () => { rechecks++ } })
    win.dispatchEvent(new Event('focus'))
    assert.equal(rechecks, 0, 'the mount check just ran, so focus right away is throttled')
    c.advance(SESSION_RECHECK_MS - 1)
    win.dispatchEvent(new Event('focus'))
    assert.equal(rechecks, 0)
    c.advance(1)
    win.dispatchEvent(new Event('focus'))
    assert.equal(rechecks, 1)
    win.dispatchEvent(new Event('focus'))
    assert.equal(rechecks, 1, 'a second focus inside the window is ignored')
  })

  it('rechecks when the page becomes visible, and ignores hidden', () => {
    const c = clock()
    const { win, doc } = targets(false)
    let rechecks = 0
    watchSessionRecheck({ win, doc, now: c.now, recheck: () => { rechecks++ } })
    c.advance(SESSION_RECHECK_MS)
    doc.dispatchEvent(new Event('visibilitychange'))
    assert.equal(rechecks, 0, 'hidden tabs do not check')
    doc.visibilityState = 'visible'
    doc.dispatchEvent(new Event('visibilitychange'))
    assert.equal(rechecks, 1)
  })

  it('the returned stop function removes the listeners', () => {
    const c = clock()
    const { win, doc } = targets()
    let rechecks = 0
    const stop = watchSessionRecheck({ win, doc, now: c.now, recheck: () => { rechecks++ } })
    stop()
    c.advance(SESSION_RECHECK_MS)
    win.dispatchEvent(new Event('focus'))
    doc.dispatchEvent(new Event('visibilitychange'))
    assert.equal(rechecks, 0)
  })
})
