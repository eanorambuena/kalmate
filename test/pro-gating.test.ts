import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { getRequestEntitlements, type Entitlements } from '../server/utils/entitlements.ts'
import { memoryAccountDb } from '../utils/auth/users.ts'
import { createSession, registerUser, setUserPlan } from '../utils/auth/accounts.ts'
import { canUse, type Feature } from '../utils/billing/plans.ts'

/**
 * Pro gating, per caller. Three callers exist: signed out (the cookie or localStorage claim is shown
 * but never trusted), signed in on a Free account, signed in on a Pro account (the stored plan).
 * A server gate for a paid feature must accept only `verified` Pro entitlements.
 */
const PRO_FEATURES: Feature[] = ['proNodes', 'proTemplates']

/** The rule a Pro-only server route applies: the feature must be on the plan AND the plan must be verified. */
function serverAllows(e: Entitlements, feature: Feature): boolean {
  return e.verified && e.can(feature)
}

async function eventFor(opts: { plan?: 'free' | 'pro'; signedIn?: boolean; claim?: string }) {
  // One in-memory store for accounts and sessions, the same KV the route would read through KALMATE_KV.
  const db = memoryAccountDb()
  const cookies: string[] = []
  if (opts.signedIn) {
    const user = await registerUser(db, `pro_${Math.random().toString(36).slice(2, 8)}`, 'password-pro-gate')
    if (opts.plan === 'pro') await setUserPlan(db, user.id, 'pro')
    const token = await createSession(db.kv, user)
    cookies.push(`kalmate-session=${token}`)
  }
  if (opts.claim) cookies.push(`kalmate-plan=${opts.claim}`)
  const headers = cookies.length ? { cookie: cookies.join('; ') } : {}
  return { context: { cloudflare: { env: { KALMATE_KV: db.kv } } }, node: { req: { headers } } }
}

describe('server gate: signed-out visitors', () => {
  it('without any claim, the plan is free and not verified', async () => {
    const e = await getRequestEntitlements(await eventFor({}))
    assert.equal(e.plan, 'free')
    assert.equal(e.source, 'default')
    assert.equal(e.verified, false)
    for (const f of PRO_FEATURES) assert.equal(serverAllows(e, f), false)
  })

  it('a pro cookie claim is shown but not trusted: a Pro-only route still refuses it', async () => {
    const e = await getRequestEntitlements(await eventFor({ claim: 'pro' }))
    assert.equal(e.plan, 'pro')
    assert.equal(e.source, 'cookie')
    assert.equal(e.verified, false)
    for (const f of PRO_FEATURES) assert.equal(serverAllows(e, f), false, `${f} must not be granted from a claim`)
  })
})

describe('server gate: signed-in accounts', () => {
  it('a Free account is refused Pro features, even with a pro cookie claim', async () => {
    const e = await getRequestEntitlements(await eventFor({ signedIn: true, plan: 'free', claim: 'pro' }))
    assert.equal(e.plan, 'free')
    assert.equal(e.source, 'account')
    assert.equal(e.verified, true)
    for (const f of PRO_FEATURES) assert.equal(serverAllows(e, f), false)
    assert.equal(canUse(e.plan, 'basicNodes'), true, 'Free keeps the basic features')
  })

  it('a Pro account is allowed Pro features from its stored plan', async () => {
    const e = await getRequestEntitlements(await eventFor({ signedIn: true, plan: 'pro' }))
    assert.equal(e.plan, 'pro')
    assert.equal(e.source, 'account')
    assert.equal(e.verified, true)
    for (const f of PRO_FEATURES) assert.equal(serverAllows(e, f), true, `${f} must be allowed`)
  })

  it('a Pro account with no cookie claim still gets Pro (the plan lives on the account)', async () => {
    const e = await getRequestEntitlements(await eventFor({ signedIn: true, plan: 'pro' }))
    assert.equal(e.plan, 'pro')
  })
})

describe('SSR plan resolver: the session decides, the cookie is ignored when a session exists', () => {
  it('session Free + cookie pro resolves to free', async () => {
    const e = await getRequestEntitlements(await eventFor({ signedIn: true, plan: 'free', claim: 'pro' }))
    assert.equal(e.plan, 'free')
    assert.equal(e.source, 'account')
  })

  it('session Pro + cookie free resolves to pro', async () => {
    const e = await getRequestEntitlements(await eventFor({ signedIn: true, plan: 'pro', claim: 'free' }))
    assert.equal(e.plan, 'pro')
    assert.equal(e.source, 'account')
  })

  it('no session gives the cookie claim, untrusted', async () => {
    const e = await getRequestEntitlements(await eventFor({ claim: 'pro' }))
    assert.equal(e.plan, 'pro')
    assert.equal(e.source, 'cookie')
    assert.equal(e.verified, false)
  })

  it('the SSR plugin seeds the same state keys the composables read', () => {
    const src = readFileSync(new URL('../plugins/plan.server.ts', import.meta.url), 'utf8')
    assert.match(src, /useState<PlanId>\('kalmate-plan'/)
    assert.match(src, /useState<AccountUser \| null>\('account-user'/)
    assert.match(src, /'account-ready'/)
  })
})

describe('static guards on the Pro gate', () => {
  it('no API route gates on the client plan claim (kalmate-plan cookie or x-kalmate-plan header)', () => {
    const root = new URL('../server/api/', import.meta.url)
    const walk = (d: URL): string[] => readdirSync(d, { withFileTypes: true }).flatMap(e => {
      const child = new URL(`${e.name}${e.isDirectory() ? '/' : ''}`, d)
      return e.isDirectory() ? walk(child) : [child.pathname]
    })
    const files = walk(root)
    assert.ok(files.length > 0)
    for (const f of files) {
      const src = readFileSync(f, 'utf8')
      assert.equal(/PLAN_COOKIE|PLAN_HEADER|getEntitlements\(/.test(src), false, `${f} must not read the plan claim directly`)
    }
  })

  it('useAccount clears the account plan when the session ends (no stale Pro after sign-out)', () => {
    const src = readFileSync(new URL('../composables/useAccount.ts', import.meta.url), 'utf8')
    assert.match(src, /planStore\.syncFromStorage\(\)/)
    assert.match(src, /planStore\.mirrorAccountPlan\(accountPlan\)/)
    assert.match(src, /const accountPlan = parsePlan\(account\.plan\)/)
    assert.match(src, /planStore\.plan\.value = accountPlan/)
  })
})
