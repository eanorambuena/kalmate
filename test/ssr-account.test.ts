import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { memoryAccountDb } from '../utils/auth/users.ts'
import { createSession, registerUser, setUserPlan } from '../utils/auth/accounts.ts'
import { resolveRequestAccount } from '../server/utils/entitlements.ts'
import { applyAccountCacheHeaders, resolveSsrAccount } from '../server/utils/ssrAccount.ts'

/** Executes the SSR account resolution with the real session lookup over an in-memory KV. */
async function ssrState(opts: { plan?: 'free' | 'pro'; signedIn?: boolean; claim?: string }) {
  const db = memoryAccountDb()
  const cookies: string[] = []
  if (opts.signedIn) {
    const user = await registerUser(db, `ssr_${Math.random().toString(36).slice(2, 8)}`, 'password-ssr-test')
    if (opts.plan === 'pro') await setUserPlan(db, user.id, 'pro')
    cookies.push(`kalmate-session=${await createSession(db.kv, user)}`)
  }
  if (opts.claim) cookies.push(`kalmate-plan=${opts.claim}`)
  const event = {
    context: { cloudflare: { env: { KALMATE_KV: db.kv } } },
    node: { req: { headers: { cookie: cookies.join('; ') } } },
  }
  return resolveSsrAccount(() => resolveRequestAccount(event))
}

describe('SSR account state', () => {
  it('signed out with a Pro cookie: SSR renders Free (the cookie alone is not trusted)', async () => {
    const s = await ssrState({ claim: 'pro' })
    assert.equal(s.plan, 'free')
    assert.equal(s.account, null)
    assert.equal(s.ready, true)
    assert.equal(s.error, false)
  })

  it('signed out with no cookie: Free and ready', async () => {
    const s = await ssrState({})
    assert.deepEqual([s.plan, s.account, s.ready, s.error], ['free', null, true, false])
  })

  it('a valid Pro session renders Pro with the account', async () => {
    const s = await ssrState({ signedIn: true, plan: 'pro', claim: 'free' })
    assert.equal(s.plan, 'pro')
    assert.equal(s.account?.plan, 'pro')
    assert.equal(s.ready, true)
  })

  it('a valid Free session ignores a stale Pro cookie', async () => {
    const s = await ssrState({ signedIn: true, plan: 'free', claim: 'pro' })
    assert.equal(s.plan, 'free')
    assert.equal(s.account?.plan, 'free')
  })

  it('when account resolution throws: not ready, error set, Free, no account (client retries)', async () => {
    const db = memoryAccountDb()
    const user = await registerUser(db, 'ssr_down_user', 'password-ssr-test')
    await setUserPlan(db, user.id, 'pro')
    const token = await createSession(db.kv, user)
    // The session exists in the healthy store; the request then reads through a KV that throws.
    const down = { get: async () => { throw new Error('down') }, put: async () => {}, delete: async () => {} }
    const event = {
      context: { cloudflare: { env: { KALMATE_KV: down } } },
      node: { req: { headers: { cookie: `kalmate-session=${token}; kalmate-plan=pro` } } },
    }
    const s = await resolveSsrAccount(() => resolveRequestAccount(event))
    assert.deepEqual([s.plan, s.account, s.ready, s.error], ['free', null, false, true])
  })
})

describe('SSR responses that embed account data', () => {
  it('are private, uncacheable and vary on the cookie', () => {
    const set: Record<string, string> = {}
    const appended: Array<[string, string]> = []
    applyAccountCacheHeaders({
      set: (name, value) => { set[name] = value },
      append: (name, value) => appended.push([name, value]),
    })
    assert.equal(set['Cache-Control'], 'private, no-store')
    assert.deepEqual(appended, [['Vary', 'Cookie']])
  })
})
