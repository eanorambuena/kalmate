import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { getRequestEntitlements } from '../server/utils/entitlements.ts'
import { hashPassword, verifyPassword, constantTimeEqual, randomToken, sha256Hex, fromBase64, PBKDF2_ITERATIONS } from '../utils/auth/crypto.ts'
import { memoryKv } from '../utils/auth/kv.ts'
import { d1UserStore, memoryAccountDb, accountDbFor } from '../utils/auth/users.ts'
import {
  AuthError, accountPlanFor, authenticate, checkPassword, createSession, destroySession, lookupSession,
  normalizeUsername, readSessionCookie, registerUser, sessionKey, setUserPlan, SESSION_TTL_SECONDS,
} from '../utils/auth/accounts.ts'
import { createRateLimiter } from '../utils/auth/rateLimit.ts'

describe('password hashing', () => {
  it('uses PBKDF2 with at least 100k iterations and a 16-byte salt', async () => {
    const rec = await hashPassword('correct horse')
    assert.ok(rec.iterations >= 100_000)
    assert.equal(rec.iterations, PBKDF2_ITERATIONS)
    assert.equal(fromBase64(rec.salt).length, 16)
    assert.equal(fromBase64(rec.hash).length, 32)
  })

  it('verifies the right password and rejects others', async () => {
    const rec = await hashPassword('correct horse')
    assert.equal(await verifyPassword('correct horse', rec), true)
    assert.equal(await verifyPassword('correct horse ', rec), false)
    assert.equal(await verifyPassword('wrong password', rec), false)
  })

  it('salts each hash, so equal passwords get different records', async () => {
    const a = await hashPassword('same-password')
    const b = await hashPassword('same-password')
    assert.notEqual(a.salt, b.salt)
    assert.notEqual(a.hash, b.hash)
  })

  it('compares in constant time over the whole buffer', () => {
    assert.equal(constantTimeEqual(new Uint8Array([1, 2, 3]), new Uint8Array([1, 2, 3])), true)
    assert.equal(constantTimeEqual(new Uint8Array([1, 2, 3]), new Uint8Array([1, 2, 4])), false)
    assert.equal(constantTimeEqual(new Uint8Array([1, 2, 3]), new Uint8Array([1, 2])), false)
  })

  it('produces URL-safe random tokens and a stable SHA-256', async () => {
    const t = randomToken(32)
    assert.match(t, /^[A-Za-z0-9_-]+$/)
    assert.equal(t.length, 43)
    assert.notEqual(randomToken(32), t)
    assert.equal(await sha256Hex('abc'), 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad')
  })
})

describe('usernames and passwords', () => {
  it('lowercases and trims usernames that match the rule', () => {
    assert.equal(normalizeUsername('  Ana_B.c-1 '), 'ana_b.c-1')
  })

  it('rejects usernames that are too short, too long or use other characters', () => {
    for (const bad of ['ab', 'a'.repeat(33), 'bad name', 'x@y.com', 'ñandú', '', null, 42]) {
      assert.throws(() => normalizeUsername(bad), (e: any) => e instanceof AuthError && e.code === 'usernameInvalid', String(bad))
    }
    assert.equal(normalizeUsername('a'.repeat(32)), 'a'.repeat(32))
  })

  it('requires passwords of 8 to 128 characters', () => {
    assert.equal(checkPassword('12345678'), '12345678')
    assert.equal(checkPassword('x'.repeat(128)).length, 128)
    for (const bad of ['1234567', 'x'.repeat(129), '', undefined, 12345678]) {
      assert.throws(() => checkPassword(bad), (e: any) => e instanceof AuthError && e.code === 'passwordInvalid')
    }
  })
})

/** A D1 stand-in that enforces UNIQUE(username) the way SQLite does, for the statements users.ts runs. */
function fakeD1() {
  const rows = new Map<string, Record<string, unknown>>()
  const prepare = (sql: string) => ({
    bind(...args: unknown[]) {
      return {
        async first<T>() {
          if (/WHERE username = \?/.test(sql)) return ([...rows.values()].find(r => r.username === args[0]) ?? null) as T | null
          if (/WHERE id = \?/.test(sql)) return (rows.get(String(args[0])) ?? null) as T | null
          throw new Error(`fakeD1: unhandled ${sql}`)
        },
        async run() {
          if (sql.startsWith('INSERT INTO users')) {
            const [id, username, salt, hash, iterations, plan, created_at] = args
            if ([...rows.values()].some(r => r.username === username)) throw new Error('UNIQUE constraint failed: users.username')
            rows.set(String(id), { id, username, salt, hash, iterations, plan, created_at })
            return {}
          }
          if (sql.startsWith('UPDATE users SET plan')) {
            const [plan, proUntil, id] = sql.includes('pro_until') ? args : [args[0], null, args[1]]
            const row = rows.get(String(id))
            if (row) {
              row.plan = plan
              row.pro_until = proUntil
            }
            return {}
          }
          throw new Error(`fakeD1: unhandled ${sql}`)
        },
      }
    },
  })
  return { prepare }
}

describe('register and login', () => {
  it('registers once, stores only a hash, and logs in with the right password', async () => {
    const db = memoryAccountDb()
    const user = await registerUser(db, 'Alice', 'hunter22-secret')
    assert.equal(user.username, 'alice')
    const stored = await db.users.byUsername('alice')
    assert.ok(stored)
    assert.equal(JSON.stringify(stored).includes('hunter22-secret'), false, 'plain password must not be stored')
    assert.equal((await authenticate(db, 'ALICE', 'hunter22-secret')).id, user.id)
  })

  it('refuses a second registration with the same username and keeps the first account', async () => {
    const db = memoryAccountDb()
    const first = await registerUser(db, 'bob_1', 'password-one')
    await assert.rejects(registerUser(db, 'BOB_1', 'password-two'), (e: any) => e.code === 'usernameTaken')
    const stored = await db.users.byUsername('bob_1')
    assert.equal(stored?.id, first.id, 'the original account is untouched')
    assert.equal((await authenticate(db, 'bob_1', 'password-one')).id, first.id)
  })

  it('two concurrent registrations of one name never leave a record that belongs to neither', async () => {
    const db = memoryAccountDb()
    const results = await Promise.allSettled([
      registerUser(db, 'racer', 'password-one'),
      registerUser(db, 'racer', 'password-two'),
    ])
    const winners = results.flatMap(r => (r.status === 'fulfilled' ? [r.value.id] : []))
    assert.ok(winners.length >= 1)
    const stored = await db.users.byUsername('racer')
    assert.ok(stored && winners.includes(stored.id), 'stored record is one of the accounts that registered')
  })

  it('D1 enforces UNIQUE(username): the second insert is usernameTaken, never an overwrite', async () => {
    const d1 = fakeD1()
    const kv = memoryKv()
    const db = { kv, users: d1UserStore(d1 as any) }
    const first = await registerUser(db, 'carl_x', 'password-first')
    await assert.rejects(registerUser(db, 'carl_x', 'password-second'), (e: any) => e.code === 'usernameTaken')
    assert.equal((await authenticate(db, 'carl_x', 'password-first')).id, first.id)
    await assert.rejects(authenticate(db, 'carl_x', 'password-second'), (e: any) => e.code === 'invalidCredentials')
  })

  it('accountDbFor picks D1 when the TICKERS_DB binding exists and KV otherwise', async () => {
    const d1 = fakeD1()
    const withD1 = accountDbFor({ TICKERS_DB: d1 })
    const user = await registerUser(withD1, 'dora_1', 'password-dora')
    assert.equal((await accountDbFor({ TICKERS_DB: d1 }).users.byId(user.id))?.username, 'dora_1')
    assert.equal(await accountDbFor({}).users.byUsername('dora_1'), null, 'KV fallback is a separate store')
  })

  it('answers every failed login with the same generic error', async () => {
    const db = memoryAccountDb()
    await registerUser(db, 'carol', 'correct-pass')
    for (const [name, pass] of [['carol', 'wrong-pass'], ['nobody', 'correct-pass'], ['!!', 'x'], ['carol', 42]] as const) {
      await assert.rejects(authenticate(db, name, pass as any), (e: any) => e.code === 'invalidCredentials')
    }
  })
})

describe('sessions', () => {
  it('creates a session that resolves to its user, and stores only the token hash', async () => {
    const db = memoryAccountDb()
    const user = await registerUser(db, 'dana', 'password-dana')
    const token = await createSession(db.kv, user)
    assert.deepEqual(await lookupSession(db.kv, token), { id: user.id, username: 'dana' })
    assert.ok(await db.kv.get(sessionKey(await sha256Hex(token))))
    assert.equal(await db.kv.get(sessionKey(token)), null, 'raw token must not be a key')
  })

  it('returns null for missing, unknown or oversized tokens', async () => {
    const kv = memoryKv()
    assert.equal(await lookupSession(kv, undefined), null)
    assert.equal(await lookupSession(kv, ''), null)
    assert.equal(await lookupSession(kv, 'not-a-session'), null)
    assert.equal(await lookupSession(kv, 'x'.repeat(200)), null)
  })

  it('expires sessions after the 30-day TTL', async () => {
    let clock = 1_000_000
    const db = memoryAccountDb(() => clock)
    const user = await registerUser(db, 'erin', 'password-erin')
    const token = await createSession(db.kv, user, clock)
    clock += (SESSION_TTL_SECONDS - 1) * 1000
    assert.ok(await lookupSession(db.kv, token, clock), 'still valid just before expiry')
    clock += 2000
    assert.equal(await lookupSession(db.kv, token, clock), null, 'expired after 30 days')
  })

  it('stops working after logout', async () => {
    const db = memoryAccountDb()
    const user = await registerUser(db, 'fran', 'password-fran')
    const token = await createSession(db.kv, user)
    await destroySession(db.kv, token)
    assert.equal(await lookupSession(db.kv, token), null)
  })

  it('reads the session cookie out of a Cookie header', () => {
    assert.equal(readSessionCookie('a=1; kalmate-session=tok_en-1; b=2'), 'tok_en-1')
    assert.equal(readSessionCookie('kalmate-plan=pro'), null)
    assert.equal(readSessionCookie(undefined), null)
  })
})

describe('login rate limit', () => {
  it('blocks after the limit within the window and recovers after it', () => {
    let t = 0
    const limiter = createRateLimiter({ max: 2, windowMs: 60_000, now: () => t })
    assert.equal(limiter.hit('ip').allowed, true)
    assert.equal(limiter.hit('ip').allowed, true)
    const blocked = limiter.hit('ip')
    assert.equal(blocked.allowed, false)
    assert.ok(blocked.retryAfterSeconds > 0)
    assert.equal(limiter.hit('other').allowed, true, 'limits are per key')
    t = 60_000
    assert.equal(limiter.hit('ip').allowed, true)
  })
})

describe('account plan', () => {
  it('defaults to free at signup', async () => {
    const db = memoryAccountDb()
    const user = await registerUser(db, 'gina', 'password-gina')
    assert.equal(await accountPlanFor(db, user), 'free')
  })

  it('setUserPlan (server-side only) changes the plan that entitlements read', async () => {
    const db = memoryAccountDb()
    const user = await registerUser(db, 'hugo', 'password-hugo')
    await setUserPlan(db, user.id, 'pro')
    assert.equal(await accountPlanFor(db, user), 'pro')
    await setUserPlan(db, user.id, 'free')
    assert.equal(await accountPlanFor(db, user), 'free')
  })

  it('setUserPlan works on D1 too and rejects unknown users and plans', async () => {
    const db = accountDbFor({ TICKERS_DB: fakeD1() })
    const user = await registerUser(db, 'ivan_1', 'password-ivan')
    await setUserPlan(db, user.id, 'pro')
    assert.equal(await accountPlanFor(db, user), 'pro')
    await assert.rejects(setUserPlan(db, 'no-such-id', 'pro'), /unknown user/)
    await assert.rejects(setUserPlan(db, user.id, 'gold' as any), /unknown plan/)
  })

  it('no API route can set or read a client-supplied plan (static check of server/api)', () => {
    const root = new URL('../server/api/', import.meta.url)
    const files: string[] = []
    const walk = (d: URL) => {
      for (const e of readdirSync(d, { withFileTypes: true })) {
        const child = new URL(`${e.name}${e.isDirectory() ? '/' : ''}`, d)
        if (e.isDirectory()) walk(child)
        else files.push(child.pathname)
      }
    }
    walk(root)
    assert.ok(files.length > 0)
    for (const f of files) {
      const src = readFileSync(f, 'utf8')
      assert.equal(/setUserPlan|body\??\.plan\b|\bplan\s*:\s*['"]pro/.test(src), false, `${f} must not set or read a client plan`)
    }
  })

  it('a signed-in session reads the stored plan, not the cookie claim', async () => {
    const db = memoryAccountDb()
    const user = await registerUser(db, 'joanna', 'password-joanna')
    const token = await createSession(db.kv, user)
    const event = { context: { cloudflare: { env: { KALMATE_KV: db.kv } } }, node: { req: { headers: { cookie: `kalmate-session=${token}; kalmate-plan=pro` } } } }
    const free = await getRequestEntitlements(event)
    assert.equal(free.plan, 'free', 'a pro cookie claim is ignored for a free account')
    assert.equal(free.source, 'account')
    assert.equal(free.verified, true)
  })

  it('signed-out visitors are Free even with a forged plan cookie or header', async () => {
    const event = { context: { cloudflare: { env: { KALMATE_KV: memoryKv() } } }, node: { req: { headers: { cookie: 'kalmate-plan=pro', 'x-kalmate-plan': 'pro' } } } }
    const e = await getRequestEntitlements(event)
    assert.equal(e.plan, 'free')
    assert.equal(e.source, 'default')
    assert.equal(e.verified, false)
  })
})
