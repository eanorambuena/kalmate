/**
 * Plans and what each one unlocks. This is the single source of truth for every Pro gate
 * (editor sidebar, templates, AI plans, saved/imported pipelines, the runner, the server).
 * Ids are stable strings and are never derived from translated text.
 */
import { nodeDefinitions } from '../pipeline/nodeDefinitions.ts'
import { templates } from '../pipeline/templates.ts'

export const PLAN_IDS = ['free', 'pro'] as const
export type PlanId = (typeof PLAN_IDS)[number]
export const DEFAULT_PLAN: PlanId = 'free'

export const FEATURES = [
  'basicNodes',
  'proNodes',
  'proTemplates',
  'aiGenerate',
  'saveLoad',
  'importExport',
] as const
export type Feature = (typeof FEATURES)[number]

export const PLAN_FEATURES: Record<PlanId, readonly Feature[]> = {
  free: ['basicNodes', 'aiGenerate', 'saveLoad', 'importExport'],
  pro: FEATURES,
}

/**
 * Numeric limits per plan. `null` means no limit. These are the only numbers the pricing page,
 * the AI quota and the pipeline saver use, so the copy and the enforcement cannot drift apart.
 */
export interface PlanLimits {
  /** AI pipeline generations per UTC day (per account, or per IP address when signed out). */
  aiPerDay: number
  /** Pipelines kept in the saved list. */
  savedPipelines: number | null
}

export const PLAN_LIMITS: Record<PlanId, PlanLimits> = {
  free: { aiPerDay: 5, savedPipelines: 3 },
  pro: { aiPerDay: 100, savedPipelines: null },
}

export function limitsFor(plan: PlanId): PlanLimits {
  return PLAN_LIMITS[plan] ?? PLAN_LIMITS[DEFAULT_PLAN]
}

/** Whether a plan may add one more pipeline to a saved list that already holds `count`. */
export function canSaveAnother(plan: PlanId, count: number): boolean {
  const max = limitsFor(plan).savedPipelines
  return max === null || count < max
}

export function isPlanId(x: unknown): x is PlanId {
  return typeof x === 'string' && (PLAN_IDS as readonly string[]).includes(x)
}

/** Any stored or claimed value, normalized; unknown values fall back to Free. */
export function parsePlan(x: unknown): PlanId {
  const v = typeof x === 'string' ? x.trim().toLowerCase() : x
  return isPlanId(v) ? v : DEFAULT_PLAN
}

export function canUse(plan: PlanId, feature: Feature): boolean {
  return PLAN_FEATURES[plan]?.includes(feature) ?? false
}

const PRO_NODE_TYPES = new Set(nodeDefinitions.filter(d => d.pro).map(d => d.type))
const PRO_TEMPLATE_IDS = new Set(templates.filter(t => t.pro).map(t => t.id))

export function isProNode(type: string): boolean {
  return PRO_NODE_TYPES.has(type)
}

export function isProTemplate(id: string): boolean {
  return PRO_TEMPLATE_IDS.has(id)
}

/** Whether a plan may use a node type. */
export function canUseNode(plan: PlanId, type: string): boolean {
  return !isProNode(type) || canUse(plan, 'proNodes')
}

/** Whether a plan may use a template. */
export function canUseTemplate(plan: PlanId, id: string): boolean {
  return !isProTemplate(id) || canUse(plan, 'proTemplates')
}

/** Distinct node types in the list that the plan may not use, in first-seen order. */
export function lockedNodeTypes(plan: PlanId, types: Iterable<string>): string[] {
  const out = new Set<string>()
  for (const t of types) if (!canUseNode(plan, t)) out.add(t)
  return [...out]
}

/** Node types of a saved or imported pipeline (`{ nodes: [{ type | data.type }] }`), tolerant of bad input. */
export function pipelineNodeTypes(saved: unknown): string[] {
  const nodes = (saved as any)?.nodes
  if (!Array.isArray(nodes)) return []
  return nodes
    .map((n: any) => n?.data?.type ?? n?.type)
    .filter((t: unknown): t is string => typeof t === 'string')
}
