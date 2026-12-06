import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import {
  PLAN_IDS, FEATURES, canUse, canUseNode, canUseTemplate, isProNode, isProTemplate,
  lockedNodeTypes, parsePlan, pipelineNodeTypes,
} from '../utils/billing/plans.ts'
import {
  PLAN_STORAGE_KEY, planCookie, planFromStorageEvent, readCookie, readStoredPlan, resolvePlan, writeStoredPlan,
} from '../utils/billing/planStorage.ts'
import { checkoutReducer, createCheckout, honorProvider, INITIAL_CHECKOUT, type PaymentProvider } from '../utils/billing/checkout.ts'
import { getEntitlements } from '../server/utils/entitlements.ts'
import { nodeDefinitions } from '../utils/pipeline/nodeDefinitions.ts'
import { templates } from '../utils/pipeline/templates.ts'
import { executePipeline } from '../utils/pipeline/runner.ts'

const memStorage = (init: Record<string, string> = {}) => {
  const m = new Map(Object.entries(init))
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), m }
}

describe('plans', () => {
  it('has free and pro, pro can use every feature, free cannot use pro nodes/templates', () => {
    assert.deepEqual([...PLAN_IDS], ['free', 'pro'])
    for (const f of FEATURES) assert.equal(canUse('pro', f), true)
    assert.equal(canUse('free', 'proNodes'), false)
    assert.equal(canUse('free', 'proTemplates'), false)
    assert.equal(canUse('free', 'basicNodes'), true)
  })

  it('parsePlan normalizes and falls back to free', () => {
    assert.equal(parsePlan('pro'), 'pro')
    assert.equal(parsePlan(' PRO '), 'pro')
    assert.equal(parsePlan('Pro plan'), 'free')
    assert.equal(parsePlan(null), 'free')
    assert.equal(parsePlan(42), 'free')
  })

  it('isProNode matches node definitions; isProTemplate matches templates', () => {
    for (const d of nodeDefinitions) assert.equal(isProNode(d.type), !!d.pro, d.type)
    for (const t of templates) assert.equal(isProTemplate(t.id), t.pro, t.id)
    assert.equal(isProNode('nope'), false)
  })

  it('gates nodes and templates by plan', () => {
    const pro = nodeDefinitions.find(d => d.pro)!.type
    const free = nodeDefinitions.find(d => !d.pro)!.type
    assert.equal(canUseNode('free', pro), false)
    assert.equal(canUseNode('free', free), true)
    assert.equal(canUseNode('pro', pro), true)
    const proTpl = templates.find(t => t.pro)!.id
    assert.equal(canUseTemplate('free', proTpl), false)
    assert.equal(canUseTemplate('pro', proTpl), true)
    assert.deepEqual(lockedNodeTypes('free', [free, pro, pro]), [pro])
    assert.deepEqual(lockedNodeTypes('pro', [free, pro]), [])
  })

  it('pipelineNodeTypes reads data.type or type and tolerates junk', () => {
    assert.deepEqual(pipelineNodeTypes({ nodes: [{ type: 'custom', data: { type: 'smaIndicator' } }, { type: 'display' }, null] }), ['smaIndicator', 'display'])
    assert.deepEqual(pipelineNodeTypes('nope'), [])
    assert.deepEqual(pipelineNodeTypes({ nodes: 3 }), [])
  })
})

describe('plan storage (usePlan logic)', () => {
  it('uses the legacy kalmate-plan key', () => {
    assert.equal(PLAN_STORAGE_KEY, 'kalmate-plan')
    const s = memStorage({ 'kalmate-plan': 'pro' })
    assert.equal(readStoredPlan(s), 'pro')
    writeStoredPlan(s, 'free')
    assert.equal(s.m.get('kalmate-plan'), 'free')
  })

  it('survives missing or throwing storage', () => {
    assert.equal(readStoredPlan(null), null)
    const bad = { getItem() { throw new Error('blocked') }, setItem() { throw new Error('quota') } }
    assert.equal(readStoredPlan(bad), null)
    assert.equal(readStoredPlan(memStorage({})), null)
    assert.doesNotThrow(() => writeStoredPlan(bad, 'pro'))
  })

  it('blocked or empty storage never downgrades a pro cookie', () => {
    assert.equal(resolvePlan('pro', null), 'pro')
    assert.equal(resolvePlan(null, 'pro'), 'pro') // legacy localStorage-only Pro migrates
    assert.equal(resolvePlan('pro', 'free'), 'pro') // the cookie is the source of truth
    assert.equal(resolvePlan('free', 'pro'), 'free')
    assert.equal(resolvePlan(null, null), 'free')
  })

  it('cookie mirror round-trips', () => {
    const c = planCookie('pro')
    assert.match(c, /^kalmate-plan=pro; Path=\/; Max-Age=31536000; SameSite=Lax$/)
    assert.match(planCookie('pro', true), /; Secure$/)
    assert.equal(readCookie('a=1; kalmate-plan=pro; b=2', 'kalmate-plan'), 'pro')
    assert.equal(readCookie('a=1', 'kalmate-plan'), undefined)
    assert.equal(readCookie(undefined, 'kalmate-plan'), undefined)
  })

  it('storage events from other tabs', () => {
    assert.equal(planFromStorageEvent({ key: 'kalmate-plan', newValue: 'pro' }), 'pro')
    assert.equal(planFromStorageEvent({ key: 'kalmate-plan', newValue: null }), 'free')
    assert.equal(planFromStorageEvent({ key: null, newValue: null }), 'free')
    assert.equal(planFromStorageEvent({ key: 'other', newValue: 'pro' }), null)
  })
})

describe('checkout machine', () => {
  const ids = honorProvider.methods.map(m => m.id)

  it('goes plans → methods → activate and back one step at a time', () => {
    let s = INITIAL_CHECKOUT
    s = checkoutReducer(s, { type: 'upgrade' }, ids)
    assert.deepEqual(s, { step: 'methods' })
    s = checkoutReducer(s, { type: 'selectMethod', methodId: 'mach' }, ids)
    assert.deepEqual(s, { step: 'activate', methodId: 'mach' })
    s = checkoutReducer(s, { type: 'back' }, ids)
    assert.deepEqual(s, { step: 'methods' }, 'back from activate returns to methods')
    s = checkoutReducer(s, { type: 'back' }, ids)
    assert.deepEqual(s, { step: 'plans' }, 'back from methods returns to plans')
    assert.deepEqual(checkoutReducer(s, { type: 'back' }, ids), { step: 'plans' })
  })

  it('ignores out-of-place events and unknown methods', () => {
    assert.deepEqual(checkoutReducer(INITIAL_CHECKOUT, { type: 'selectMethod', methodId: 'mach' }, ids), INITIAL_CHECKOUT)
    assert.deepEqual(checkoutReducer({ step: 'methods' }, { type: 'selectMethod', methodId: 'nope' }, ids), { step: 'methods' })
    assert.deepEqual(checkoutReducer({ step: 'methods' }, { type: 'upgrade' }, ids), { step: 'methods' })
  })

  it('honor provider activates Pro for every method', async () => {
    for (const m of honorProvider.methods) {
      const plans: string[] = []
      const c = createCheckout(honorProvider, p => plans.push(p))
      c.send({ type: 'upgrade' })
      c.send({ type: 'selectMethod', methodId: m.id })
      assert.equal(c.method()?.id, m.id)
      assert.deepEqual(await c.activate(), { status: 'active', plan: 'pro' })
      assert.deepEqual(plans, ['pro'])
      assert.deepEqual(c.state, INITIAL_CHECKOUT)
    }
    assert.equal((await honorProvider.activate('nope')).status, 'failed')
  })

  it('a pending provider does not change the plan', async () => {
    const pending: PaymentProvider = { id: 'p', methods: [{ id: 'card', icon: '', color: '#000' }], activate: async () => ({ status: 'pending' }) }
    const plans: string[] = []
    const c = createCheckout(pending, p => plans.push(p))
    assert.equal((await c.activate()).status, 'failed')
    c.send({ type: 'upgrade' })
    c.send({ type: 'selectMethod', methodId: 'card' })
    assert.deepEqual(await c.activate(), { status: 'pending' })
    assert.deepEqual(plans, [])
    assert.equal(c.state.step, 'activate')
  })
})

describe('entitlements', () => {
  const ev = (h: Record<string, string>) => ({ headers: { get: (n: string) => h[n] ?? null } })

  it('defaults to free and is never verified', () => {
    const e = getEntitlements(ev({}))
    assert.equal(e.plan, 'free')
    assert.equal(e.source, 'default')
    assert.equal(e.verified, false)
    assert.equal(e.can('proNodes'), false)
  })

  it('reads the cookie, then the header', () => {
    assert.equal(getEntitlements(ev({ cookie: 'x=1; kalmate-plan=pro' })).plan, 'pro')
    const h = getEntitlements(ev({ cookie: 'kalmate-plan=pro', 'x-kalmate-plan': 'free' }))
    assert.equal(h.plan, 'free')
    assert.equal(h.source, 'header')
    assert.equal(getEntitlements(ev({ cookie: 'kalmate-plan=gold' })).plan, 'free')
  })

  it('works with node-style request headers', () => {
    const e = getEntitlements({ node: { req: { headers: { cookie: 'kalmate-plan=pro' } } } })
    assert.equal(e.plan, 'pro')
    assert.equal(e.can('proNodes'), true)
  })
})

describe('runner gate', () => {
  const spec = {
    nodes: [
      { id: 'a', type: 'smaIndicator', position: { x: 0, y: 0 }, data: { period: 5 } },
      { id: 'b', type: 'symbolInput', position: { x: 0, y: 0 }, data: { symbol: 'AAPL' } },
    ],
    edges: [],
  }

  it('refuses Pro nodes on the free plan with engine.proRequired', async () => {
    const res = await executePipeline(spec as any, { plan: 'free' })
    assert.equal(res.a.errorCode, 'proRequired')
    assert.notEqual(res.b.errorCode, 'proRequired')
  })

  it('fails closed: no plan means Free', async () => {
    const res = await executePipeline(spec as any)
    assert.equal(res.a.errorCode, 'proRequired')
  })

  it('gate: false skips the gate for server tools and engine tests', async () => {
    const res = await executePipeline(spec as any, { gate: false })
    assert.notEqual(res.a.errorCode, 'proRequired')
  })

  it('runs Pro nodes on the pro plan', async () => {
    const res = await executePipeline(spec as any, { plan: 'pro' })
    assert.notEqual(res.a.errorCode, 'proRequired')
  })
})
