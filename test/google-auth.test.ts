import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import { googleKeys, verifyGoogleIdToken } from '../utils/auth/google.ts'
import {
  AuthError, authenticate, linkGoogle, registerUser, signInWithGoogle, usernameFromEmail,
} from '../utils/auth/accounts.ts'
import { d1UserStore, memoryAccountDb, type AccountDb } from '../utils/auth/users.ts'
import { memoryKv } from '../utils/auth/kv.ts'

const CLIENT = 'client.apps.googleusercontent.com'
const NOW = Date.UTC(2026, 11, 30, 12)

const pair = await crypto.subtle.generateKey(
  { name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' },
  true, ['sign', 'verify'],
)
const jwk = { ...await crypto.subtle.exportKey('jwk', pair.publicKey), kid: 'k1' }
const part = (v: unknown) => Buffer.from(JSON.stringify(v)).toString('base64url')

async function token(claims: Record<string, unknown> = {}, header: Record<string, unknown> = {}) {
  const head = part({ alg: 'RS256', kid: 'k1', ...header })
  const body = part({
    aud: CLIENT, iss: 'https://accounts.google.com', sub: '1234567890', nonce: 'n1',
    iat: NOW / 1000 - 10, exp: NOW / 1000 + 3600, email: 'Ana.Perez+x@gmail.com', email_verified: true, ...claims,
  })
  const sig = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', pair.privateKey, new TextEncoder().encode(`${head}.${body}`))
  return `${head}.${body}.${Buffer.from(sig).toString('base64url')}`
}

const verify = (t: unknown, over: Partial<{ clientId: string; nonce: string }> = {}) =>
  verifyGoogleIdToken(t, { clientId: CLIENT, nonce: 'n1', now: NOW, keys: async kid => (kid === 'k1' ? jwk : null), ...over })

describe('Google ID token', () => {
  it('accepts a signed token for this client and nonce', async () => {
    assert.deepEqual(await verify(await token()), { sub: '1234567890', email: 'Ana.Perez+x@gmail.com' })
  })

  it('refuses another audience, issuer or nonce, and expired tokens', async () => {
    assert.equal(await verify(await token({ aud: 'someone-else' })), null)
    assert.equal(await verify(await token({ iss: 'https://evil.example' })), null)
    assert.equal(await verify(await token({ nonce: 'other' })), null)
    assert.equal(await verify(await token({ nonce: undefined })), null)
    assert.equal(await verify(await token({ exp: NOW / 1000 - 1 })), null)
    assert.equal(await verify(await token(), { nonce: '' }), null)
    assert.equal(await verify(await token(), { clientId: '' }), null)
  })

  it('refuses a changed payload, an unsigned token and unknown keys', async () => {
    const [head, , sig] = (await token()).split('.')
    assert.equal(await verify(`${head}.${part({ aud: CLIENT, sub: '1', nonce: 'n1' })}.${sig}`), null)
    assert.equal(await verify(await token({}, { alg: 'none' })), null)
    assert.equal(await verify(await token({}, { kid: 'k2' })), null)
    assert.equal(await verify('not-a-token'), null)
    assert.equal(await verify(undefined), null)
  })

  it('drops an unverified email', async () => {
    assert.equal((await verify(await token({ email_verified: false })))?.email, null)
  })

  it('caches the signing keys for as long as Google allows', async () => {
    let calls = 0
    let now = NOW
    const keys = googleKeys('https://certs.test', (async () => {
      calls++
      return new Response(JSON.stringify({ keys: [jwk] }), { headers: { 'cache-control': 'max-age=600' } })
    }) as typeof fetch, () => now)
    assert.ok(await keys('k1'))
    assert.ok(await keys('k1'))
    assert.equal(calls, 1)
    now += 601_000
    assert.ok(await keys('k1'))
    assert.equal(calls, 2)
  })
})

/** D1 on a real SQLite database built from the migrations. */
function sqliteAccountDb(): AccountDb {
  const db = new DatabaseSync(':memory:')
  for (const file of readdirSync('migrations').sort()) db.exec(readFileSync(`migrations/${file}`, 'utf8'))
  const d1 = {
    prepare: (sql: string) => ({
      bind: (...args: any[]) => ({
        first: async <T>() => (db.prepare(sql).get(...args) ?? null) as T | null,
        run: async () => db.prepare(sql).run(...args),
      }),
    }),
  }
  return { kv: memoryKv(), users: d1UserStore(d1) }
}

describe('usernames from Google accounts', () => {
  it('keeps the allowed characters before the @', () => {
    assert.equal(usernameFromEmail('Ana.Perez+x@gmail.com'), 'ana.perezx')
    assert.equal(usernameFromEmail('a@b.cl'), 'user')
    assert.equal(usernameFromEmail(null), 'user')
    assert.equal(usernameFromEmail(`${'a'.repeat(40)}@b.cl`).length, 26)
  })
})

for (const [name, make] of [['D1', sqliteAccountDb], ['KV', () => memoryAccountDb()]] as const) {
  describe(`Google accounts on ${name}`, () => {
    it('creates the account once and returns the same one afterwards', async () => {
      const db = make()
      const first = await signInWithGoogle(db, { sub: '1', email: 'ana@gmail.com' })
      assert.deepEqual([first.created, first.user.username], [true, 'ana'])
      const again = await signInWithGoogle(db, { sub: '1', email: 'renamed@gmail.com' })
      assert.deepEqual(again, { created: false, user: first.user })
      assert.equal(await db.users.hasGoogle(first.user.id), true)
    })

    it('never takes over a password account with the same name', async () => {
      const db = make()
      const owner = await registerUser(db, 'ana', 'password-123')
      const { user, created } = await signInWithGoogle(db, { sub: '2', email: 'ana@gmail.com' })
      assert.equal(created, true)
      assert.notEqual(user.id, owner.id)
      assert.match(user.username, /^ana-[a-z0-9]+$/)
    })

    it('has no password to sign in with', async () => {
      const db = make()
      await signInWithGoogle(db, { sub: '3', email: 'bob@gmail.com' })
      for (const password of ['', 'password-123']) {
        await assert.rejects(authenticate(db, 'bob', password), (e: any) => e instanceof AuthError && e.code === 'invalidCredentials')
      }
    })

    it('links Google to a password account, one to one', async () => {
      const db = make()
      const ana = await registerUser(db, 'ana', 'password-123')
      const eva = await registerUser(db, 'eva', 'password-123')
      await linkGoogle(db, ana, '9')
      await linkGoogle(db, ana, '9')
      const taken = (e: any) => e instanceof AuthError && e.code === 'googleTaken'
      await assert.rejects(linkGoogle(db, eva, '9'), taken)
      await assert.rejects(linkGoogle(db, ana, '10'), taken)
      assert.equal((await signInWithGoogle(db, { sub: '9', email: null })).user.id, ana.id)
      assert.equal((await authenticate(db, 'ana', 'password-123')).id, ana.id)
    })
  })
}
