<template>
  <div class="relative flex h-[calc(100dvh-8.25rem-env(safe-area-inset-bottom))] w-full overflow-hidden xl:h-[calc(100dvh-4.5rem)]">
    <PipelinePicker v-model:open="showNodes" :allowed="nodeAllowed" @add="addNode" @locked="showProModal = true" />

    <div class="flex min-w-0 flex-1 flex-col">
      <div class="relative z-20 flex items-start gap-1 px-5 pb-2 pt-1 md:pb-3 md:pl-8 md:pt-3 xl:pr-12">
        <div class="mr-auto min-w-0">
          <h1 class="md:truncate text-[1.75rem] font-extrabold leading-tight tracking-[-0.02em] text-ink md:text-[2.25rem]" data-testid="pipeline-title">{{ nodes.length ? title : $t('editor.emptyTitle') }}</h1>
          <div v-if="nodes.length" class="flex flex-wrap items-center gap-x-3 text-[0.9375rem] text-soft">
            <button type="button" role="switch" class="flex min-h-[2rem] items-center gap-2 text-left" :aria-checked="autorun" data-testid="autorun" @click="autorun = !autorun">
              <span class="flex h-[1.125rem] w-8 flex-none items-center rounded-full p-0.5 transition-colors" :class="autorun ? 'bg-primary' : 'bg-mute'" aria-hidden="true">
                <span class="h-3.5 w-3.5 rounded-full bg-panel transition-transform" :class="autorun && 'translate-x-3.5'" />
              </span>
              {{ $t(autorun ? 'editor.autoOn' : 'editor.autoOff') }}
            </button>
            <button v-if="!autorun || autorunStatus === 'paused'" type="button" class="flex min-h-[2rem] items-center gap-1.5 font-bold text-accent disabled:opacity-50" :disabled="running" data-testid="run" @click="runPipeline({ manual: true })">
              <Play class="h-4 w-4" aria-hidden="true" />{{ $t('editor.run') }}
            </button>
            <span v-if="autorunStatus" role="status" data-testid="autorun-status">
              {{ autorunStatus === 'retrying' ? $t('editor.autorunRetrying', { seconds: autorunSeconds }) : $t('editor.autorunPaused') }}
            </span>
            <span class="hidden md:inline" role="status" aria-live="polite">{{ running ? $t('editor.running') : lastRunAt ? $t('editor.updated', { time: lastRunLabel }) : '' }}</span>
            <span v-if="errorCount > 0" data-testid="error-count" :data-count="errorCount" class="font-semibold text-down">{{ $t('editor.errors', { n: errorCount }, errorCount) }}</span>
          </div>
        </div>

        <div class="hidden flex-none items-center md:flex">
          <button v-for="tool in tools" :key="tool.id" type="button" class="icon-btn" :class="tool.active && 'icon-btn-on'" 
            :title="tool.label" :aria-label="tool.label" :data-testid="tool.id" @click="tool.run">
            <component :is="tool.icon" class="h-[1.375rem] w-[1.375rem]" aria-hidden="true" />
          </button>
        </div>
        <button type="button" class="icon-btn" :class="showSaver && 'icon-btn-on'" :title="$t('editor.saveLoad')" :aria-label="$t('editor.saveLoad')" :aria-pressed="showSaver" data-testid="saver-toggle" @click="showSaver = !showSaver">
          <Folder class="h-[1.375rem] w-[1.375rem]" aria-hidden="true" />
        </button>
        <div class="relative md:hidden" @keydown.esc="showMore = false">
          <button type="button" class="icon-btn" :title="$t('editor.more')" :aria-label="$t('editor.more')" :aria-expanded="showMore" data-testid="more-tools" @click="showMore = !showMore">
            <Ellipsis class="h-[1.375rem] w-[1.375rem]" aria-hidden="true" />
          </button>
          <div v-if="showMore" class="absolute right-0 top-full z-30 w-60 overflow-hidden rounded-2xl border border-line bg-panel py-1 shadow-xl">
            <button v-for="tool in tools" :key="tool.id" type="button" class="flex min-h-[3rem] w-full items-center gap-3 px-4 text-left text-base font-semibold text-ink hover:bg-raised" @click="showMore = false; tool.run()">
              <component :is="tool.icon" class="h-5 w-5 flex-none" aria-hidden="true" />{{ tool.label }}
            </button>
          </div>
        </div>
        <button v-if="wide" type="button" class="btn-primary ml-2 flex-none" data-testid="ai-toggle" :aria-expanded="showAI" @click="showAI = !showAI">
          <Sparkles class="h-5 w-5" aria-hidden="true" />{{ $t('editor.generate') }}
        </button>
        <PipelineConnect v-if="showConnect && nodes.length > 1" class="absolute left-5 right-5 top-full z-30 md:left-auto md:right-8 md:w-96" :nodes="nodes" :connect="connect" @close="closeConnect" />
        <PipelineSaver v-if="showSaver" class="absolute left-5 right-5 top-full z-30 md:left-auto md:right-8 md:w-96" :can-use-node="nodeAllowed" :max-saved="limitsFor(plan).savedPipelines" @load="onPipelineLoad" @locked="showLocked" @close="showSaver = false" />
      </div>

      <div v-if="nodes.length === 0" class="min-h-0 flex-1 overflow-y-auto px-5 pb-4 md:px-8 md:pt-[4vh]" @click="showSaver = false">
        <PipelineStart :allowed="templateAllowed" @choose="applyTemplate" />
      </div>
      <div v-else-if="!onCanvas" class="min-h-0 flex-1 overflow-y-auto px-5 pb-4">
        <PipelineSteps :nodes="nodes" :edges="edges" @receive="receive" @remove="removeNode" />
      </div>

      <div v-if="onCanvas" v-show="nodes.length" class="min-h-0 flex-1" :class="{ 'eraser-active': eraserMode }" @click="onCanvasClick">
        <VueFlow
          v-model:nodes="nodes"
          v-model:edges="edges"
          :default-viewport="{ x: 200, y: 200, zoom: 0.55 }"
          :delete-key-code="['Backspace', 'Delete']"
          :is-valid-connection="isValidConnection"
          fit-view-on-init
          :min-zoom="0.15"
          :max-zoom="1.5"
          :node-types="nodeTypes"
          :edge-types="edgeTypes"
          :nodes-draggable="interactive"
          :nodes-connectable="interactive"
          :elements-selectable="interactive"
          @connect="onConnect"
        >
          <Background id="fine" variant="lines" :gap="24" :line-width="1" color="rgb(var(--c-grid-fine))" />
          <Background id="bold" variant="lines" :gap="120" :line-width="1" color="rgb(var(--c-grid-bold))" />
          <Panel position="bottom-right" class="vue-flow__controls" data-testid="canvas-controls">
            <button v-for="c in controls" :key="c.name" type="button" class="vue-flow__controls-button" :class="`vue-flow__controls-${c.name}`" :aria-label="c.label" :title="c.label" :aria-pressed="c.pressed" @click="c.run()">
              <component :is="c.icon" class="h-5 w-5" aria-hidden="true" />
            </button>
          </Panel>
          <Panel position="bottom-left" class="hidden max-w-[70%] lg:block">
            <p class="text-sm text-soft">{{ $t('editor.connectHint') }}</p>
          </Panel>
        </VueFlow>
      </div>

      <div v-if="!wide" class="flex flex-none gap-2.5 px-5 pb-3 pt-2">
        <button type="button" class="btn-line flex-none" :aria-expanded="showNodes" data-testid="nodes-toggle" @click.stop="showNodes = !showNodes">
          <Plus class="h-5 w-5" aria-hidden="true" />{{ $t('editor.nodeBtn') }}
        </button>
        <button type="button" class="btn-primary flex-1" data-testid="ai-toggle" :aria-expanded="showAI" @click="showAI = !showAI">
          <Sparkles class="h-5 w-5" aria-hidden="true" />{{ $t('editor.generate') }}
        </button>
      </div>
    </div>

    <ProModal v-model="showProModal" />
    <PipelineAI v-model="showAI" @apply="requestPlan" />

    <div v-if="lockedNotice.length && showProModal" class="fixed bottom-4 left-1/2 z-[60] w-max max-w-[calc(100vw-2rem)] -translate-x-1/2 rounded-2xl bg-earth px-4 py-3 text-[0.9375rem] text-cream" role="status">
      {{ $t('editor.proNotice', { nodes: lockedNotice.join(', ') }) }}
    </div>

    <div v-if="pendingPlan" class="fixed inset-0 z-[70] flex items-end justify-center bg-deep/60 p-4 md:items-center" role="dialog" aria-modal="true" aria-labelledby="plan-mode-title">
      <div class="w-full max-w-md rounded-[1.5rem] bg-panel p-5 md:p-6">
        <h2 id="plan-mode-title" class="text-xl font-extrabold text-ink">{{ $t('editor.hasNodes') }}</h2>
        <p class="mt-1 text-base text-soft">{{ $t('editor.replaceHint') }}</p>
        <div class="mt-4 grid grid-cols-2 gap-2">
          <button type="button" data-testid="plan-add" class="btn-line" @click="choosePlanMode('add')">{{ $t('editor.addNext') }}</button>
          <button type="button" data-testid="plan-replace" class="btn-primary" @click="choosePlanMode('replace')">{{ $t('editor.replace') }}</button>
          <button type="button" data-testid="plan-cancel" class="col-span-2 min-h-[2.75rem] text-base font-semibold text-soft hover:text-ink" @click="pendingPlan = null">{{ $t('common.cancel') }}</button>
        </div>
      </div>
    </div>

    <div v-if="undoGraph" class="fixed bottom-[9.5rem] left-1/2 z-[54] flex w-max max-w-[calc(100vw-2rem)] -translate-x-1/2 items-center gap-1 rounded-2xl bg-earth py-1 pl-4 pr-1 text-[0.9375rem] text-cream md:bottom-24 xl:bottom-6" role="status">
      {{ $t('editor.replaced') }}
      <button type="button" data-testid="undo-replace" class="min-h-[2.75rem] px-3 font-bold text-glow hover:underline" @click="undoReplace">{{ $t('editor.undo') }}</button>
      <button type="button" class="flex h-11 w-11 items-center justify-center rounded-xl hover:bg-earth-3" :aria-label="$t('editor.dismiss')" @click="undoGraph = null"><X class="h-5 w-5" aria-hidden="true" /></button>
    </div>
  </div>
</template>

<script setup lang="ts">
const { t, te, locale } = useI18n()
const nt = useNodeText()
import { VueFlow, Panel, useVueFlow, type EdgeTypesObject, type NodeTypesObject } from '@vue-flow/core'
import { type Component, computed, markRaw, nextTick, onBeforeUnmount, onMounted, ref, toRaw, watch } from 'vue'
import { Background } from '@vue-flow/background'
import { layoutPlan, LAYOUT_COLUMN_GAP } from '../../utils/pipeline/layout'
import { limitsFor, pipelineNodeTypes } from '../../utils/billing/plans'
import { nodeDefinitions } from '../../utils/pipeline/nodeDefinitions'
import type { NodeDefinition } from '../../utils/pipeline/types'
import { loadEntitlements, runOnServer, type RemoteRun } from '../../utils/pipeline/remote'
import { codedError, localizedError } from '../../utils/pipeline/errors'
import { migratePipeline } from '../../utils/pipeline/migrate'
import {
  connectionAllowed,
  graphSignature,
  type Connection,
  stripEdges,
  stripResults,
  withConnection,
} from '../../utils/pipeline/graph'
import type { PipelineTemplate } from '../../utils/pipeline/templates'
import CustomNode from './nodes/CustomNode.vue'
import ChartNode from './nodes/ChartNode.vue'
import SignalEdge from './SignalEdge.vue'
import PipelinePicker from './PipelinePicker.vue'
import PipelineConnect from './PipelineConnect.vue'
import PipelineStart from './PipelineStart.vue'
import PipelineSteps from './PipelineSteps.vue'
import ProModal from './ProModal.vue'
import PipelineAI from './PipelineAI.vue'
import { snapshotGraph, type GraphSnapshot } from '../../utils/pipeline/snapshot'
import { intlLocale } from '../../utils/format'
import PipelineSaver from './PipelineSaver.vue'
import { CircleHelp, Ellipsis, Eraser, Folder, Link2, List, Lock, LockOpen, Maximize, Minus, Play, Plus, Sparkles, Trash2, Workflow, X } from '@lucide/vue'

const STORAGE_KEY = 'kalmate-pipeline'
const AUTO_RUN_DELAY_MS = 1500
const AUTO_RETRY_MAX_S = 60
const SAVE_DELAY_MS = 300

// Vue Flow types node components as NodeProps-typed; these SFCs take the same props at runtime.
const nodeTypes = markRaw({ custom: CustomNode, chart: ChartNode, candle: ChartNode }) as unknown as NodeTypesObject
const edgeTypes = markRaw({ default: SignalEdge }) as unknown as EdgeTypesObject
const { fitView, zoomIn, zoomOut, onNodesInitialized, onPaneReady, dimensions } = useVueFlow()
const interactive = ref(true)

const emit = defineEmits<{ help: [] }>()

const nodes = ref<any[]>([])
const edges = ref<any[]>([])
const running = ref(false)
const autorun = ref(true)
/** Auto-run's rate-limit state, shown quietly next to the Auto button. '' when there is nothing to say. */
const autorunStatus = ref<'' | 'retrying' | 'paused'>('')
const autorunSeconds = ref(0)
const { plan, canUseNode, canUseTemplate } = usePlan()
// What the server allows this session to run. The client plan only stands in until that answers
// (or if it cannot be reached); the server enforces the same rule on every run either way.
const serverPlan = ref<string | null>(null)
const serverAllowed = ref<{ nodes: Set<string>; templates: Set<string> } | null>(null)
const nodeAllowed = (type: string) => (serverAllowed.value ? serverAllowed.value.nodes.has(type) : canUseNode(type))
const templateAllowed = (id: string) => (serverAllowed.value ? serverAllowed.value.templates.has(id) : canUseTemplate(id))
const lockedFor = (types: Iterable<string>) => [...new Set(types)].filter(type => !nodeAllowed(type))
const toast = useToast()

async function refreshEntitlements() {
  const entitlements = await loadEntitlements()
  if (!entitlements) return
  serverPlan.value = entitlements.plan
  serverAllowed.value = { nodes: new Set(entitlements.allowedNodes), templates: new Set(entitlements.allowedTemplates) }
}
const eraserMode = ref(false)
const showProModal = ref(false)
const showNodes = ref(false)
const showAI = ref(false)
const showSaver = ref(false)
const lastRunAt = ref<Date | null>(null)
let nodeCounter = 0

// ---- Layout ----

const wide = ref(true)
/** Phones start with the list; the canvas is one tap away for whoever wants to arrange it by hand. */
const canvasOnPhone = ref(false)
const onCanvas = computed(() => wide.value || canvasOnPhone.value)
const showMore = ref(false)
let wideQuery: MediaQueryList | null = null
const syncWide = () => { wide.value = wideQuery?.matches ?? true }

onMounted(() => {
  wideQuery = window.matchMedia('(min-width: 768px)')
  wideQuery.addEventListener('change', syncWide)
  syncWide()
})
onBeforeUnmount(() => wideQuery?.removeEventListener('change', syncWide))

/** Shows the whole graph. The list needs no framing, so this does nothing there. */
async function frame(duration = 0): Promise<boolean> {
  return onCanvas.value && await fitView({ padding: 0.12, maxZoom: 1.1, duration })
}

/** A loaded graph is framed once both the canvas and its nodes have been measured, in whichever order that happens. */
let framePending = false
async function framePendingGraph() {
  if (!framePending || !dimensions.value.width) return
  await nextTick()
  if (await frame()) framePending = false
}
onNodesInitialized(framePendingGraph)
onPaneReady(framePendingGraph)
watch(dimensions, framePendingGraph)

interface Tool { id: string; label: string; icon: Component; active: boolean; run: () => void }
/** Less used actions: icons on wide screens, a menu on phones. */
const tools = computed<Tool[]>(() => {
  const list: (Tool | false)[] = [
    nodes.value.length > 1 && { id: 'connect-toggle', label: t('editor.connectTitle'), icon: Link2, active: showConnect.value, run: toggleConnect },
    onCanvas.value && nodes.value.length > 0 && { id: 'eraser', label: t('editor.eraser'), icon: Eraser, active: eraserMode.value, run: () => { eraserMode.value = !eraserMode.value } },
    !wide.value && nodes.value.length > 0 && {
      id: 'view-toggle',
      label: t(canvasOnPhone.value ? 'editor.asList' : 'editor.asCanvas'),
      icon: canvasOnPhone.value ? List : Workflow,
      active: false,
      run: () => { canvasOnPhone.value = !canvasOnPhone.value },
    },
    nodes.value.length > 0 && { id: 'clear-all', label: t('editor.clearAll'), icon: Trash2, active: false, run: confirmClear },
    { id: 'tutorial-open', label: t('editor.tutorial'), icon: CircleHelp, active: false, run: () => emit('help') },
  ]
  return list.filter((tool): tool is Tool => tool !== false)
})

const controls = computed(() => [
  { name: 'zoomin', label: t('editor.zoomIn'), icon: Plus, run: () => zoomIn() },
  { name: 'zoomout', label: t('editor.zoomOut'), icon: Minus, run: () => zoomOut() },
  { name: 'fitview', label: t('editor.fitView'), icon: Maximize, run: () => frame() },
  {
    name: 'interactive',
    label: t(interactive.value ? 'editor.lockCanvas' : 'editor.unlockCanvas'),
    icon: interactive.value ? LockOpen : Lock,
    pressed: !interactive.value,
    run: () => { interactive.value = !interactive.value },
  },
])

// ---- Title ----

/** Name of what is open: a template's id, a saved pipeline's name, or nothing yet. */
const source = ref<{ template?: string; name?: string }>({})
const title = computed(() => {
  const key = `editor.templates.${source.value.template}.name`
  if (source.value.template && te(key)) return t(key)
  return source.value.name || t('editor.untitled')
})

// ---- Nodes and connections ----

function nodeTypeFor(type: string) {
  return type === 'chartOutput' ? 'chart' : type === 'candleChart' ? 'candle' : 'custom'
}

/** "Price Feed", then "Price Feed 2" and so on: a number only when the canvas already has one of its kind. */
function defaultLabel(def: NodeDefinition, others: any[]): string {
  const used = new Set(others.map(n => n.data?.label))
  if (!used.has(def.label)) return def.label
  let n = 2
  while (used.has(`${def.label} ${n}`)) n++
  return `${def.label} ${n}`
}

function makeNode(def: NodeDefinition, id: string, position: { x: number; y: number }, data: Record<string, any>) {
  return {
    id,
    type: nodeTypeFor(def.type),
    position,
    zIndex: 10,
    // Screen readers announce this when Tab reaches the node; arrow keys then move it (Vue Flow keyboard a11y).
    ariaLabel: t('editor.nodeAria', { name: nt.displayLabel(data.label) }),
    data: { ...data, type: def.type, pro: def.pro, label: data.label },
  }
}

function addNode(type: string) {
  undoGraph.value = null // edits after a Replace make Undo unsafe
  const def = nodeDefinitions.find(n => n.type === type)
  if (!def) return
  nodeCounter++
  // Data flows to the right, so a new node goes one column after the last one.
  const last = nodes.value.reduce<any>((far, n) => (!far || n.position.x > far.position.x ? n : far), null)
  const position = last ? { x: last.position.x + (last.type === 'custom' ? LAYOUT_COLUMN_GAP : LAYOUT_COLUMN_GAP + 200), y: last.position.y } : { x: 80, y: 80 }
  nodes.value = [...nodes.value, makeNode(def, `${type}-${nodeCounter}`, position, { ...structuredClone(def.defaultData), label: defaultLabel(def, nodes.value) })]
  setTimeout(() => frame(200), 50)
}

function isValidConnection(conn: any) {
  return connectionAllowed(conn, nodes.value, edges.value)
}

/** Adds a connection when both ports accept it. */
function connect(connection: Connection): boolean {
  undoGraph.value = null // edits after a Replace make Undo unsafe
  if (!connectionAllowed(connection, nodes.value, edges.value)) return false
  edges.value = withConnection(edges.value, connection)
  syncPortfolioInputs()
  return true
}
const onConnect = (connection: any) => { connect(connection) }

/** The phone list chose where an input gets its data from. An empty source disconnects it. */
function receive(target: string, targetHandle: string, from: string) {
  const [origin, sourceHandle] = from.split('::')
  if (origin) connect({ source: origin, sourceHandle, target, targetHandle })
  else edges.value = edges.value.filter(e => !(e.target === target && e.targetHandle === targetHandle))
}

function removeNode(id: string) {
  nodes.value = nodes.value.filter(n => n.id !== id)
  edges.value = edges.value.filter(e => e.source !== id && e.target !== id)
}

/**
 * Weighted Average has one weight (and one input handle) per slot. Keep
 * at least two slots, plus one free slot after the last connected input.
 */
function syncPortfolioInputs() {
  for (const node of nodes.value) {
    if (node.data?.type !== 'portfolioInput') continue
    let maxIdx = -1
    for (const e of edges.value) {
      if (e.target !== node.id) continue
      const m = /^in(\d+)$/.exec(e.targetHandle ?? '')
      if (m) maxIdx = Math.max(maxIdx, Number(m[1]))
    }
    const weights: number[] = Array.isArray(node.data.weights) ? node.data.weights : [1, 1]
    const needed = Math.max(2, maxIdx + 2)
    if (weights.length < needed) {
      node.data.weights = [...weights, ...Array.from({ length: needed - weights.length }, () => 1)]
    } else if (!Array.isArray(node.data.weights)) {
      node.data.weights = weights
    }
  }
}

/** Nearest element with the class in the event path. Edges are SVG elements, so this is not limited to HTMLElement. */
function findInPath(e: Event, className: string): Element | null {
  for (const el of e.composedPath()) {
    if (el instanceof Element && el.classList.contains(className)) return el
  }
  return null
}

function onCanvasClick(e: MouseEvent) {
  if (showAI.value) {
    showAI.value = false
    return
  }
  if (!eraserMode.value) return
  // composedPath is fixed when the event is dispatched, so it still finds the
  // node even when a click on its title has already swapped the title for an input.
  const edgeEl = findInPath(e, 'vue-flow__edge')
  if (edgeEl) {
    const edgeId = edgeEl.getAttribute('data-id')
    if (edgeId) edges.value = edges.value.filter(ed => ed.id !== edgeId)
    return
  }
  const nodeEl = findInPath(e, 'vue-flow__node')
  if (nodeEl) {
    const nodeId = nodeEl.getAttribute('data-id')
    if (nodeId) removeNode(nodeId)
  }
}

// ---- Running ----

const errorCount = computed(() => nodes.value.filter(n => n.data?.result?.error).length)

const lastRunLabel = computed(() => {
  const d = lastRunAt.value
  if (!d) return ''
  return d.toLocaleTimeString(intlLocale(locale.value), { hour: '2-digit', minute: '2-digit', second: '2-digit' })
})

/**
 * Changes only when something that affects results changes (not positions,
 * labels or results), so writing results back never schedules another run.
 */
const signature = computed(() => graphSignature(nodes.value, edges.value))

let runTimer: ReturnType<typeof setTimeout> | null = null
let queued = false
/** Signature of the graph the last successful run answered. Auto-run skips when nothing changed since. */
const lastRunSignature = ref<string | null>(null)
/** One automatic retry per rate-limit episode; reset when the graph changes. */
let autoRetried = false

function scheduleRun(delay = AUTO_RUN_DELAY_MS) {
  if (runTimer) clearTimeout(runTimer)
  runTimer = setTimeout(() => {
    runTimer = null
    runPipeline()
  }, delay)
}

/** Node data without the last run's result, so results never travel to the server. */
function withoutResult(data: Record<string, any> | undefined): Record<string, any> {
  const rest = { ...(data ?? {}) }
  delete rest.result
  return rest
}

/**
 * A run the server refused or could not finish. A Pro refusal marks those nodes locked and, for a
 * manual run, opens the Pro modal. Other failures show a short message (rate limit, upstream, network).
 */
function reportRunFailure(failure: Extract<RemoteRun, { ok: false }>) {
  if (failure.code === 'PRO_REQUIRED') {
    const locked = failure.nodes ?? []
    nodes.value = nodes.value.map((n: any) =>
      locked.includes(n.data?.type) ? { ...n, data: { ...n.data, result: markRaw(codedError('proRequired')) } } : n,
    )
    void refreshEntitlements()
    if (!autorun.value) showLocked(locked)
    return
  }
  const message = localizedError({ errorCode: failure.code, errorParams: failure.params, error: '' }, t, te)
  toast.add(message || t('engine.unknownError'), 'error')
}

/**
 * Auto-run answered 429: retry once after the server's Retry-After, then stop and say so quietly.
 * Manual runs never get here; they keep the toast.
 */
function onAutorunRateLimited(failure: Extract<RemoteRun, { ok: false }>) {
  const hinted = failure.retryAfter ?? (Number(failure.params?.seconds) || 1)
  const seconds = Math.min(AUTO_RETRY_MAX_S, Math.max(1, Math.ceil(hinted) || 1))
  if (autoRetried) {
    autorunStatus.value = 'paused'
    return
  }
  autoRetried = true
  autorunStatus.value = 'retrying'
  autorunSeconds.value = seconds
  scheduleRun(seconds * 1000)
}

/**
 * Runs the graph on the server. Auto runs (the default) are coalesced: one request in flight, the
 * latest graph queued behind it, and nothing sent when the graph matches the last successful run.
 */
async function runPipeline(opts: { manual?: boolean } = {}) {
  if (nodes.value.length === 0) return
  if (running.value) {
    queued = true
    return
  }
  if (!opts.manual && signature.value === lastRunSignature.value) return
  running.value = true
  const sent = signature.value
  try {
    const spec = {
      nodes: nodes.value.map((n: any) => ({
        id: n.id,
        type: n.data?.type || n.type,
        position: n.position,
        data: withoutResult(n.data),
      })),
      edges: edges.value.map((e: any) => ({
        id: e.id,
        source: e.source,
        target: e.target,
        sourceHandle: e.sourceHandle,
        targetHandle: e.targetHandle,
      })),
    }
    const outcome = await runOnServer(spec)
    if (!outcome.ok) {
      if (!opts.manual && outcome.code === 'pipelineRateLimited') return onAutorunRateLimited(outcome)
      return reportRunFailure(outcome)
    }
    const res = outcome.results
    // Results go into each node's data. The signature ignores them, so this does not trigger another run.
    nodes.value = nodes.value.map((n: any) =>
      res[n.id] === undefined
        ? n
        : { ...n, data: { ...n.data, result: markRaw(res[n.id]) } },
    )
    lastRunAt.value = new Date()
    lastRunSignature.value = sent
    autoRetried = false
    autorunStatus.value = ''
  } catch (e) {
    console.error(e)
    // Never fail silently: say what happened and how to recover.
    if (opts.manual || !autorun.value) toast.add(t('editor.runFailed'), 'error')
    else autorunStatus.value = 'paused'
  } finally {
    running.value = false
    if (queued) {
      queued = false
      scheduleRun(0)
    }
  }
}

watch(signature, () => {
  autoRetried = false
  if (autorun.value) scheduleRun()
})

// Upgrading (here or in another tab) re-runs so `proRequired` errors clear; downgrading shows them.
watch(plan, () => {
  void refreshEntitlements()
  lastRunSignature.value = null
  if (autorun.value && nodes.value.length > 0) scheduleRun(0)
})

watch(autorun, (on) => {
  scheduleSave()
  if (on) scheduleRun(0)
  else autorunStatus.value = ''
})

onMounted(refreshEntitlements)

// ---- Saving and loading ----

let saveTimer: ReturnType<typeof setTimeout> | null = null

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      nodes: stripResults(nodes.value),
      edges: stripEdges(edges.value),
      counter: nodeCounter,
      autorun: autorun.value,
      source: source.value,
    }))
  } catch (e) {
    // Quota or private-mode errors must not break the editor.
    console.warn('Pipeline could not be saved', e)
  }
}

function scheduleSave() {
  if (saveTimer) clearTimeout(saveTimer)
  saveTimer = setTimeout(() => {
    saveTimer = null
    saveState()
  }, SAVE_DELAY_MS)
}

watch([nodes, edges], scheduleSave, { deep: true })
watch(edges, syncPortfolioInputs)

const textOrNothing = (v: unknown) => (typeof v === 'string' ? v.slice(0, 80) : undefined)

/** Replaces the canvas with a saved pipeline, migrated to the current node set. */
function loadGraph(saved: any) {
  const m = migratePipeline(saved)
  // Saved nodes get the same screen-reader name as newly added ones (in the current language).
  nodes.value = m.nodes.map((n: any) => ({
    ...n,
    zIndex: n.zIndex ?? 10,
    ariaLabel: t('editor.nodeAria', { name: nt.displayLabel(n.data?.label ?? n.id) }),
  }))
  edges.value = m.edges
  framePending = true
  nodeCounter = m.counter
  autorun.value = m.autorun
  source.value = { template: textOrNothing(saved?.source?.template), name: textOrNothing(saved?.source?.name) }
  syncPortfolioInputs()
}

/** Opens the Pro modal listing the locked node types. */
function showLocked(types: string[]) {
  lockedNotice.value = types.map(ty => nt.label(ty))
  showProModal.value = true
}

function onPipelineLoad(data: any) {
  const locked = lockedFor(pipelineNodeTypes(data))
  if (locked.length) return showLocked(locked)
  loadGraph(data)
  scheduleRun(300)
}

onMounted(() => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) loadGraph(JSON.parse(raw))
  } catch (e) {
    console.warn('Saved pipeline could not be read', e)
  }
  committed = snapshotGraph(toRaw(nodes.value), toRaw(edges.value))
  committedSig = signature.value
  window.addEventListener('keydown', onGlobalKeydown)
  if (nodes.value.length > 0) scheduleRun(0)
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onGlobalKeydown)
  if (saveTimer) {
    clearTimeout(saveTimer)
    saveState()
  }
  if (runTimer) clearTimeout(runTimer)
})

function confirmClear() {
  if (nodes.value.length === 0) return
  if (confirm(t('editor.clearConfirm'))) {
    nodes.value = []
    edges.value = []
    source.value = {}
  }
}

// ---- Undo history (Ctrl/Cmd+Z) ----
// Each change to the graph's structure (adds, deletes, connections, parameter edits) pushes the
// graph as it was before the change. Positions and results do not count, so dragging a node or
// a run never adds an entry. The Replace bar above keeps its own single-step undo.
const HISTORY_LIMIT = 50
const history: GraphSnapshot[] = []
let committed: GraphSnapshot | null = null
let committedSig = ''

watch(signature, (sig) => {
  if (sig === committedSig) return
  if (committed) {
    history.push(committed)
    if (history.length > HISTORY_LIMIT) history.shift()
  }
  committed = snapshotGraph(toRaw(nodes.value), toRaw(edges.value))
  committedSig = sig
})

function undoLast() {
  const prev = history.pop()
  if (!prev) return
  nodes.value = structuredClone(prev.nodes)
  edges.value = structuredClone(prev.edges)
  syncPortfolioInputs()
  committed = snapshotGraph(toRaw(nodes.value), toRaw(edges.value))
  committedSig = signature.value
  scheduleRun(300)
}

function onGlobalKeydown(e: KeyboardEvent) {
  if (!(e.ctrlKey || e.metaKey) || e.shiftKey || e.altKey || e.key.toLowerCase() !== 'z') return
  const target = e.target as HTMLElement | null
  // Text fields keep their own undo.
  if (target?.closest?.('input, textarea, select, [contenteditable="true"]')) return
  e.preventDefault()
  undoLast()
}

// ---- Applying AI plans and templates (one code path) ----

type PlanNode = { type: string; data?: Record<string, any>; position?: { x: number; y: number } }
type PlanEdge = { source: number; target: number; sourceHandle: string; targetHandle: string }
type Plan = { nodes: PlanNode[]; edges: PlanEdge[]; template?: string }

// Rendered heights measured on production (chart 404px, tallest custom node 249px), plus margin.
const NODE_HEIGHT: Record<string, number> = { chart: 420, candle: 440, custom: 260 }
const pendingPlan = ref<Plan | null>(null)
const undoGraph = ref<{ nodes: any[]; edges: any[] } | null>(null)
const lockedNotice = ref<string[]>([])
const UNDO_WINDOW_MS = 10_000
let undoTimer: ReturnType<typeof setTimeout> | null = null
watch(showProModal, v => { if (!v) lockedNotice.value = [] })

/** Entry point for AI plans and templates: gates Pro nodes, then asks Replace or Add. */
function requestPlan(plan: Plan) {
  const locked = lockedFor(plan.nodes.map(n => n.type))
  if (locked.length) return showLocked(locked)
  if (nodes.value.length === 0) return applyPlan(plan, 'add')
  pendingPlan.value = plan
}

function choosePlanMode(mode: 'replace' | 'add') {
  const plan = pendingPlan.value
  pendingPlan.value = null
  if (plan) applyPlan(plan, mode)
}

function undoReplace() {
  if (!undoGraph.value) return
  nodes.value = undoGraph.value.nodes
  edges.value = undoGraph.value.edges
  undoGraph.value = null
  syncPortfolioInputs()
  scheduleRun(300)
  nextTick(() => frame())
}

function applyPlan(plan: Plan, mode: 'replace' | 'add' = 'add') {
  if (mode === 'replace') {
    undoGraph.value = snapshotGraph(toRaw(nodes.value), toRaw(edges.value))
    nodes.value = []
    edges.value = []
    if (undoTimer) clearTimeout(undoTimer)
    undoTimer = setTimeout(() => { undoGraph.value = null }, UNDO_WINDOW_MS)
  } else {
    undoGraph.value = null
  }
  if (nodes.value.length === 0) source.value = { template: plan.template }
  const idMap = new Map<number, string>()
  const newNodes: any[] = []
  const existingMaxX = nodes.value.length
    ? Math.max(...nodes.value.map(n => n.position?.x ?? 0))
    : null
  const originX = existingMaxX === null ? 80 : existingMaxX + LAYOUT_COLUMN_GAP
  const defs = plan.nodes.map(spec => nodeDefinitions.find(n => n.type === spec.type))
  const positions = layoutPlan(plan.nodes.length, plan.edges, i => NODE_HEIGHT[nodeTypeFor(plan.nodes[i]!.type)] ?? 200, { x: originX, y: 80 })

  plan.nodes.forEach((spec, i) => {
    const def = defs[i]
    if (!def) return
    nodeCounter++
    const id = `${spec.type}-${nodeCounter}`
    idMap.set(i, id)
    newNodes.push(makeNode(def, id, positions[i]!, {
      ...structuredClone(def.defaultData),
      label: defaultLabel(def, [...nodes.value, ...newNodes]),
      ...(spec.data ?? {}),
    }))
  })

  const allNodes = [...nodes.value, ...newNodes]
  let nextEdges = edges.value
  for (const e of plan.edges) {
    const source = idMap.get(e.source)
    const target = idMap.get(e.target)
    if (!source || !target) continue
    const conn = { source, target, sourceHandle: e.sourceHandle, targetHandle: e.targetHandle }
    if (!connectionAllowed(conn, allNodes, nextEdges)) continue
    nextEdges = withConnection(nextEdges, conn)
  }
  nodes.value = allNodes
  edges.value = nextEdges
  syncPortfolioInputs()
  scheduleRun(300)
  setTimeout(() => frame(300), 50)
}

// ---- Keyboard connecting: pick an output and an input instead of dragging ----
const showConnect = ref(false)

function toggleConnect() {
  if (showConnect.value) return closeConnect()
  showSaver.value = false
  showConnect.value = true
}

function closeConnect() {
  showConnect.value = false
  nextTick(() => (document.querySelector('[data-testid="connect-toggle"]') as HTMLElement | null)?.focus())
}

function applyTemplate(template: PipelineTemplate) {
  if (!templateAllowed(template.id)) {
    showProModal.value = true
    return
  }
  requestPlan({ ...template.plan, template: template.id })
}
</script>

<style>
@import '@vue-flow/core/dist/style.css';
@import '@vue-flow/core/dist/theme-default.css';
@import '@vue-flow/controls/dist/style.css';

.vue-flow {
  background-color: rgb(var(--c-sky));
}
.vue-flow__node {
  cursor: grab;
}
.vue-flow__node:active {
  cursor: grabbing;
}
/* Keyboard users see which node has focus (Tab to reach it, arrow keys to move it). */
.vue-flow__node:focus-visible,
.vue-flow__node.selected {
  outline: 2px solid rgb(var(--c-ridge));
  outline-offset: 3px;
  border-radius: 1.125rem;
}
/* Wires are copper, like the ridge line; what travels on them is drawn by SignalEdge. */
.vue-flow__edge-path,
.vue-flow__connection-path {
  stroke: rgb(var(--c-ridge)) !important;
  stroke-width: 2.5 !important;
  stroke-linejoin: round;
}
.vue-flow__edge.selected .vue-flow__edge-path {
  stroke-width: 4 !important;
}
.vue-flow__handle.port {
  width: 0.875rem;
  height: 0.875rem;
  border: 2.5px solid rgb(var(--c-ridge));
  background: rgb(var(--c-panel));
}
.vue-flow__handle.port:hover,
.vue-flow__handle.connecting {
  background: rgb(var(--c-ridge));
}
.vue-flow__controls {
  overflow: hidden;
  border: 1px solid rgb(var(--c-line));
  border-radius: 0.875rem;
  box-shadow: none;
}
.vue-flow__controls-button {
  box-sizing: border-box;
  width: 2.75rem;
  height: 2.75rem;
  padding: 0;
  border: 0;
  background: rgb(var(--c-panel));
  color: rgb(var(--c-ink));
}
.vue-flow__controls-button svg {
  max-width: none;
  max-height: none;
  fill: none;
}
.vue-flow__controls-button:hover {
  background: rgb(var(--c-raised));
}
.eraser-active,
.eraser-active .vue-flow__pane {
  cursor: not-allowed;
}
.eraser-active .vue-flow__edge,
.eraser-active .vue-flow__node {
  cursor: pointer;
}
.eraser-active .vue-flow__edge-path {
  pointer-events: stroke;
}
</style>
