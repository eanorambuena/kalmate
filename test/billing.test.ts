import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import {
  PLAN_IDS, FEATURES, canUse, canUseNode, canUseTemplate, isProNode, isProTemplate,
  lockedNodeTypes, parsePlan, pipelineNodeTypes,
} from '../utils/billing/plans.ts'
import { supportMethods } from '../utils/billing/checkout.ts'
import { getEntitlements } from '../server/utils/entitlements.ts'
import { nodeDefinitions } from '../utils/pipeline/nodeDefinitions.ts'
import { templates } from '../utils/pipeline/templates.ts'
import { executePipeline } from '../utils/pipeline/runner.ts'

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

describe('support methods', () => {
  it('are external links with unique ids', () => {
    const ids = supportMethods.map(m => m.id)
    assert.deepEqual(ids, ['buda', 'mach', 'github'])
    for (const m of supportMethods) assert.match(m.url ?? '', /^https:\/\//, m.id)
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

  it('a forged plan cookie or header never grants Pro', () => {
    assert.equal(getEntitlements(ev({ cookie: 'x=1; kalmate-plan=pro' })).plan, 'free')
    assert.equal(getEntitlements(ev({ cookie: 'kalmate-plan=pro', 'x-kalmate-plan': 'pro' })).plan, 'free')
    assert.equal(getEntitlements(ev({ 'x-kalmate-plan': 'pro' })).plan, 'free')
    assert.equal(getEntitlements({ node: { req: { headers: { cookie: 'kalmate-plan=pro' } } } }).plan, 'free')
    assert.equal(getEntitlements({ node: { req: { headers: { cookie: 'kalmate-plan=pro' } } } }).can('proNodes'), false)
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
