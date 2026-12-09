import { readFileSync } from 'fs'
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'

const FILE = new URL('../plugins/keyboard.client.ts', import.meta.url).pathname

describe('keyboard plugin', () => {
  it('tecla R no debe usar window.location.reload()', () => {
    const content = readFileSync(FILE, 'utf-8')
    const hasWindowReload = content.includes('window.location.reload')
    const hasRouterGo = content.includes('router.go') || content.includes('refreshNuxtData')

    assert.ok(!hasWindowReload, 'no debe usar window.location.reload()')
    assert.ok(hasRouterGo, 'debe usar router.go(0) o refreshNuxtData()')
  })
})

describe('header shortcut hints', () => {
  it('every [n] hint in the header has a matching key handler', () => {
    const header = readFileSync(new URL('../components/Header.vue', import.meta.url).pathname, 'utf-8')
    const plugin = readFileSync(FILE, 'utf-8')
    const links = [...header.matchAll(/\{ to: '([^']+)', label: '[^']+', key: '(\d)'/g)]
    assert.ok(links.length >= 7)
    for (const [, to, key] of links) {
      assert.ok(plugin.includes(`if (e.key === '${key}') router.push('${to}')`), `key ${key} should open ${to}`)
    }
  })
})
