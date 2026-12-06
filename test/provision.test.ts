import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
// @ts-ignore plain ESM helper used by the CI provisioning script
import { extractJson, findD1Database, hasPagesProject, renderWranglerToml } from '../scripts/provision-lib.mjs'

describe('provisioning helpers', () => {
  it('extracts JSON after a wrangler banner and warnings', () => {
    const out = '\n ⛅️ wrangler 4.157.0\n───────────────\n▲ [WARNING] something\n\n[\n  { "id": "abc", "name": "kalmate-tickers" }\n]\n'
    assert.deepEqual(extractJson(out), [{ id: 'abc', name: 'kalmate-tickers' }])
  })

  it('throws when the output has no JSON', () => {
    assert.throws(() => extractJson('✘ [ERROR] Unknown argument: json'))
  })

  it('reads the D1 id from the uuid field', () => {
    assert.deepEqual(findD1Database([{ name: 'kalmate-tickers', uuid: 'u-1' }], 'kalmate-tickers'), { name: 'kalmate-tickers', id: 'u-1' })
    assert.equal(findD1Database([{ name: 'x', uuid: 'u-2' }], 'kalmate-tickers'), null)
  })

  it('detects an existing Pages project', () => {
    assert.equal(hasPagesProject([{ 'Project Name': 'kalmate' }], 'kalmate'), true)
    assert.equal(hasPagesProject([{ 'Project Name': 'other' }], 'kalmate'), false)
  })

  it('renders bindings once, even when run twice', () => {
    const base = 'name = "kalmate"\n'
    const once = renderWranglerToml(base, { d1Name: 'kalmate-tickers', d1Id: 'd' })
    const twice = renderWranglerToml(once, { d1Name: 'kalmate-tickers', d1Id: 'd' })
    assert.equal(once, twice)
    assert.equal(once.match(/\[\[d1_databases\]\]/g)?.length, 1)
    assert.doesNotMatch(once, /kv_namespaces/)
  })

  it('the provisioning script only uses flags that wrangler accepts', () => {
    const src = readFileSync('scripts/provision.mjs', 'utf8')
    assert.doesNotMatch(src, /'kv', 'namespace', 'list', '--json'/)
    assert.doesNotMatch(src, /'create', [A-Z0-9_]+, '--json'/)
    assert.doesNotMatch(src, /kv_namespaces|KALMATE_KV/)
  })
})

// @ts-ignore plain ESM helper
import { isPermissionError } from '../scripts/provision-lib.mjs'

describe('provisioning degrades when the token lacks a permission', () => {
  it('recognises Cloudflare authentication errors', () => {
    assert.equal(isPermissionError('A request to the Cloudflare API failed.\n  Authentication error [code: 10000]'), true)
    assert.equal(isPermissionError('Unknown argument: json'), false)
  })

  it('omits a binding whose resource could not be provisioned', () => {
    const out = renderWranglerToml('name = "kalmate"\n', { d1Name: 'kalmate-tickers', d1Id: 'd' })
    assert.match(out, /d1_databases/)
    const none = renderWranglerToml('name = "kalmate"\n', { d1Name: 'kalmate-tickers', d1Id: null })
    assert.doesNotMatch(none, /d1_databases/)
  })

  it('the workflow only applies migrations when D1 was provisioned', () => {
    const wf = readFileSync('.github/workflows/deploy.yml', 'utf8')
    assert.match(wf, /id: provision/)
    assert.match(wf, /if: steps\.provision\.outputs\.d1 == 'true'/)
  })
})
