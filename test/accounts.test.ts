import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { getRequestEntitlements } from '../server/utils/entitlements.ts'
import { hashPassword, verifyPassword, constantTimeEqual, randomToken, sha256Hex, fromBase64, PBKDF2_ITERATIONS } from '../utils/auth/crypto.ts'
import { memoryKv } from '../utils/auth/kv.ts'
import {
  AuthError, authenticate, checkPassword, createSession, destroySession, lookupSession,
  accountPlanFor, normalizeUsername, readSessionCookie, registerUser, sessionKey, setUserPlan, SESSION_TTL_SECONDS, userKey,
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

describe('register and login', () => {
  it('registers once, stores only a hash, and logs in with the right password', async () => {
    const kv = memoryKv()
    const user = await registerUser(kv, 'Alice', 'hunter22-secret')
    assert.equal(user.username, 'alice')
    const stored = await kv.get(userKey('alice'))
    assert.ok(stored)
    assert.equal(stored.includes('hunter22-secret'), false, 'plain password must not be stored')

    const again = await authenticate(kv, 'ALICE', 'hunter22-secret')
    assert.equal(again.id, user.id)
  })

  it('refuses a second registration with the same username', async () => {
    const kv = memoryKv()
    await registerUser(kv, 'bob_1', 'password-one')
    await assert.rejects(registerUser(kv, 'BOB_1', 'password-two'), (e: any) => e.code === 'usernameTaken')
  })

  it('answers every failed login with the same generic error', async () => {
    const kv = memoryKv()
    await registerUser(kv, 'carol', 'correct-pass')
    for (const [name, pass] of [['carol', 'wrong-pass'], ['nobody', 'correct-pass'], ['!!', 'x'], ['carol', 42]] as const) {
      await assert.rejects(authenticate(kv, name, pass as any), (e: any) => e.code === 'invalidCredentials')
    }
  })
})

describe('sessions', () => {
  it('creates a session that resolves to its user, and stores only the token hash', async () => {
    const kv = memoryKv()
    const user = await registerUser(kv, 'dana', 'password-dana')
    const token = await createSession(kv, user)
    assert.deepEqual(await lookupSession(kv, token), { id: user.id, username: 'dana' })
    assert.ok(await kv.get(sessionKey(await sha256Hex(token))))
    assert.equal(await kv.get(sessionKey(token)), null, 'raw token must not be a key')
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
    const kv = memoryKv(() => clock)
    const user = await registerUser(kv, 'erin', 'password-erin')
    const token = await createSession(kv, user, clock)
    clock += (SESSION_TTL_SECONDS - 1) * 1000
    assert.ok(await lookupSession(kv, token, clock), 'still valid just before expiry')
    clock += 2000
    assert.equal(await lookupSession(kv, token, clock), null, 'expired after 30 days')
  })

  it('stops working after logout', async () => {
    const kv = memoryKv()
    const user = await registerUser(kv, 'fran', 'password-fran')
    const token = await createSession(kv, user)
    await destroySession(kv, token)
    assert.equal(await lookupSession(kv, token), null)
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
    const kv = memoryKv()
    const user = await registerUser(kv, 'gina', 'password-gina')
    assert.equal(await accountPlanFor(kv, user), 'free')
  })

  it('setUserPlan (server-side only) changes the plan that entitlements read', async () => {
    const kv = memoryKv()
    const user = await registerUser(kv, 'hugo', 'password-hugo')
    await setUserPlan(kv, user.id, 'pro')
    assert.equal(await accountPlanFor(kv, user), 'pro')
    await setUserPlan(kv, user.id, 'free')
    assert.equal(await accountPlanFor(kv, user), 'free')
  })

  it('setUserPlan rejects unknown users and unknown plans', async () => {
    const kv = memoryKv()
    const user = await registerUser(kv, 'ivan', 'password-ivan')
    await assert.rejects(setUserPlan(kv, 'no-such-id', 'pro'), /unknown user/)
    await assert.rejects(setUserPlan(kv, user.id, 'gold' as any), /unknown plan/)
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
      assert.equal(/setUserPlan|body\??\.plan\b/.test(src), false, `${f} must not set or read a client plan`)
    }
  })

  it('a signed-in session reads the stored plan, not the cookie claim', async () => {
    const kv = memoryKv()
    const user = await registerUser(kv, 'joanna', 'password-joanna')
    const token = await createSession(kv, user)
    const event = { context: { cloudflare: { env: { KALMATE_KV: kv } } }, node: { req: { headers: { cookie: `kalmate-session=${token}; kalmate-plan=pro` } } } }
    const free = await getRequestEntitlements(event)
    assert.equal(free.plan, 'free', 'a pro cookie claim is ignored for a free account')
    assert.equal(free.source, 'account')
    assert.equal(free.verified, true)

    await setUserPlan(kv, user.id, 'pro')
    assert.equal((await getRequestEntitlements(event)).plan, 'pro')
  })

  it('signed-out visitors keep the untrusted cookie claim', async () => {
    const event = { context: { cloudflare: { env: { KALMATE_KV: memoryKv() } } }, node: { req: { headers: { cookie: 'kalmate-plan=pro' } } } }
    const e = await getRequestEntitlements(event)
    assert.equal(e.plan, 'pro')
    assert.equal(e.source, 'cookie')
    assert.equal(e.verified, false)
  })
})
