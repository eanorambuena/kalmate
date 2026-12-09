<template>
  <div class="h-[calc(100vh-120px)] w-full relative flex">
    <!-- Sidebar -->
    <div
      class="w-52 flex-shrink-0 bg-[#0d0d0d] border-r border-[#222] overflow-y-auto z-20 flex-col md:flex md:static absolute inset-y-0 left-0"
      :class="showNodes ? 'flex' : 'hidden'"
    >
      <div class="p-2 space-y-3">
        <div class="relative">
          <Search class="w-3 h-3 text-[#666] absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            v-model="query"
            data-testid="node-search"
            type="search"
            :placeholder="$t('editor.search')"
            :aria-label="$t('editor.search')"
            class="w-full bg-[#161616] border border-[#2a2a2a] rounded pl-6 pr-2 py-1.5 text-[10px] text-white placeholder:text-[#666] outline-none focus:border-[#00c853]"
          />
        </div>

        <div v-for="g in groups" :key="g.key">
          <div class="flex items-center gap-1 px-1 mb-1 text-[10px] font-mono uppercase tracking-wider text-[#888]">
            <Lock v-if="g.pro && !isProView" class="w-2.5 h-2.5" />
            <span>{{ g.title }}</span>
          </div>
          <div class="space-y-0.5">
            <button
              v-for="n in g.items" :key="n.type"
              :data-testid="`node-${n.type}`"
              :data-locked="isLocked(n) ? 'true' : undefined"
              type="button"
              class="w-full px-2.5 py-1.5 rounded text-[10px] font-bold text-left transition-colors flex items-center gap-2"
              :style="buttonStyle(n)"
              :aria-disabled="isLocked(n) ? 'true' : undefined"
              @click="isLocked(n) ? (showProModal = true) : (addNode(n.type), showNodes = false)"
              @mouseenter="showTip(n, $event)"
              @mouseleave="hideTip"
              @focus="showTip(n, $event)"
              @blur="hideTip"
            >
              <span class="w-1.5 h-1.5 rounded-full flex-shrink-0" :style="{ background: isLocked(n) ? '#444' : n.color }" />
              {{ nt.label(n.type) }}
            </button>
          </div>
        </div>

        <p v-if="groups.length === 0" class="px-1 text-[10px] text-[#666]">{{ $t('editor.noMatch', { query }) }}</p>
      </div>
    </div>

    <div class="flex-1 relative">
      <!-- Toolbar -->
      <div class="absolute top-2 right-2 left-2 md:left-auto z-10 flex flex-wrap justify-end items-center gap-1.5 bg-[#0d0d0d]/80 backdrop-blur-sm border border-[#222] rounded-lg px-2 py-1.5">
        <span
          v-if="nodes.length > 0"
          class="px-1.5 text-[10px] font-mono whitespace-nowrap"
          role="status"
          aria-live="polite"
        >
          <span v-if="running" class="text-[#2979ff]">{{ $t('editor.running') }}</span>
          <span v-else-if="lastRunAt" class="text-[#888]">{{ $t('editor.updated', { time: lastRunLabel }) }}</span>
          <span v-if="errorCount > 0" data-testid="error-count" :data-count="errorCount" class="ml-1.5 text-[#ff1744]">{{ $t('editor.errors', { n: errorCount }, errorCount) }}</span>
        </span>

        <div v-if="nodes.length > 0" class="w-px h-4 bg-[#333] mx-0.5" />

        <button
          type="button"
          class="md:hidden px-2 py-1 rounded text-[10px] font-bold bg-[#1a1a1a] text-[#bbb] hover:text-white"
          :aria-expanded="showNodes"
          data-testid="nodes-toggle"
          @click.stop="showNodes = !showNodes"
        >
          {{ $t('editor.nodesBtn') }}
        </button>
        <button
          class="px-2 py-1 rounded text-[10px] font-bold transition-all"
          :class="eraserMode ? 'bg-red-500/20 text-red-400 border border-red-500/40' : 'bg-[#1a1a1a] text-[#bbb] hover:text-white border border-transparent'"
          :aria-pressed="eraserMode"
          :title="$t('editor.eraser')"
          :aria-label="$t('editor.eraser')"
          @click="eraserMode = !eraserMode"
        >
          <Trash2 class="w-3.5 h-3.5" aria-hidden="true" />
        </button>
        <button
          v-if="nodes.length > 1"
          type="button"
          class="px-2 py-1 rounded text-[10px] font-bold transition-colors"
          :class="showConnect ? 'bg-[#00c853]/20 text-[#00c853] border border-[#00c853]/40' : 'bg-[#1a1a1a] text-[#bbb] border border-transparent hover:text-white'"
          :aria-expanded="showConnect"
          aria-controls="keyboard-connect"
          :title="$t('editor.connectTitle')"
          data-testid="connect-toggle"
          @click="toggleConnect"
        >
          <Link2 class="w-3 h-3 inline -mt-px" aria-hidden="true" /> {{ $t('editor.connect') }}
        </button>
        <button
          class="px-2 py-1 bg-[#1a1a1a] text-[#bbb] text-[10px] font-bold rounded hover:text-white transition-colors border border-transparent"
          data-testid="clear-all"
          @click="confirmClear"
        >
          {{ $t('editor.clearAll') }}
        </button>
        <button
          type="button"
          class="px-2 py-1 bg-[#1a1a1a] text-[#bbb] text-[10px] font-bold rounded hover:text-white transition-colors border border-transparent"
          :title="$t('editor.tutorial')"
          :aria-label="$t('editor.tutorial')"
          @click="$emit('help')"
        >
          <span aria-hidden="true">?</span>
        </button>

        <div class="w-px h-4 bg-[#333] mx-0.5" />

        <button
          class="px-2 py-1 rounded text-[10px] font-bold transition-colors"
          :class="autorun ? 'bg-[#00c853]/20 text-[#00c853] border border-[#00c853]/40' : 'bg-[#1a1a1a] text-[#bbb] border border-transparent hover:text-white'"
          :aria-pressed="autorun"
          data-testid="autorun"
          @click="autorun = !autorun"
        >
          <component :is="autorun ? Pause : Play" class="w-3 h-3 inline -mt-px" />
          {{ $t('editor.auto') }}
        </button>
        <span v-if="autorunStatus" class="text-[10px] text-[#bbb]" role="status" data-testid="autorun-status">
          {{ autorunStatus === 'retrying' ? $t('editor.autorunRetrying', { seconds: autorunSeconds }) : $t('editor.autorunPaused') }}
        </span>
        <button
          class="px-3 py-1 rounded text-[10px] font-bold transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
          :class="autorun ? 'bg-[#222] text-[#bbb]' : 'bg-[#00c853] text-black hover:bg-[#00e863]'"
          :disabled="nodes.length === 0 || running || autorun"
          data-testid="run"
          @click="runPipeline({ manual: true })"
        >
          <Play class="w-3 h-3 inline -mt-px" /> {{ $t('editor.run') }}
        </button>

        <div class="w-px h-4 bg-[#333] mx-0.5" />

        <button
          class="px-2 py-1 rounded text-[10px] font-bold transition-colors"
          :class="showAI ? 'bg-[#00c853]/20 text-[#00c853] border border-[#00c853]/40' : 'bg-[#1a1a1a] text-[#bbb] border border-transparent hover:text-white'"
          :title="$t('editor.generateTitle')"
          data-testid="ai-toggle"
          @click="showAI = !showAI"
        >
          <Sparkles class="w-3.5 h-3.5 inline -mt-px" />
          <span class="ml-1">{{ $t('editor.generate') }}</span>
        </button>
        <button
          class="px-2 py-1 rounded text-[10px] font-bold transition-colors"
          :class="showSaver ? 'bg-[#2979ff]/20 text-[#2979ff] border border-[#2979ff]/40' : 'bg-[#1a1a1a] text-[#bbb] border border-transparent hover:text-white'"
          :title="$t('editor.saveLoad')"
          :aria-label="$t('editor.saveLoad')"
          :aria-pressed="showSaver"
          data-testid="saver-toggle"
          @click="showSaver = !showSaver"
        >
          <Folder class="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </div>

      <form
        v-if="showConnect && nodes.length > 1"
        id="keyboard-connect"
        class="absolute top-14 right-2 left-2 md:left-auto md:w-80 z-20 bg-[#111] border border-[#333] rounded-lg p-3 space-y-2 shadow-xl"
        :aria-label="$t('editor.connectTitle')"
        data-testid="connect-panel"
        @submit.prevent="connectFromPanel"
        @keydown.esc="closeConnect"
      >
        <label class="block text-[10px] text-[#bbb]">
          {{ $t('editor.connectFrom') }}
          <select
            ref="connectFromEl"
            v-model="connectFrom"
            data-testid="connect-from"
            class="mt-1 w-full bg-[#161616] border border-[#2a2a2a] rounded px-2 py-1.5 text-[11px] text-white outline-none focus:border-[#00c853]"
          >
            <option v-for="p in ports.outputs" :key="portKey(p)" :value="portKey(p)">{{ portText(p, 'out') }}</option>
          </select>
        </label>
        <label class="block text-[10px] text-[#bbb]">
          {{ $t('editor.connectTo') }}
          <select
            v-model="connectTo"
            data-testid="connect-to"
            class="mt-1 w-full bg-[#161616] border border-[#2a2a2a] rounded px-2 py-1.5 text-[11px] text-white outline-none focus:border-[#00c853]"
          >
            <option v-for="p in ports.inputs" :key="portKey(p)" :value="portKey(p)">{{ portText(p, 'in') }}</option>
          </select>
        </label>
        <p v-if="connectMessage" class="text-[10px]" :class="connectOk ? 'text-[#00c853]' : 'text-[#ff8a80]'" role="status" data-testid="connect-message">{{ connectMessage }}</p>
        <div class="flex justify-end gap-2">
          <button type="button" class="px-3 py-1.5 text-[11px] text-[#bbb] hover:text-white" @click="closeConnect">{{ $t('common.close') }}</button>
          <button type="submit" data-testid="connect-submit" class="px-3 py-1.5 text-[11px] font-bold rounded bg-[#00c853] text-black">{{ $t('editor.connect') }}</button>
        </div>
      </form>

      <div ref="flowContainer" class="w-full h-full" :class="{ 'eraser-active': eraserMode }" @click="onCanvasClick">
        <VueFlow
          v-model:nodes="nodes"
          v-model:edges="edges"
          :default-viewport="{ x: 200, y: 200, zoom: 0.55 }"
          :delete-key-code="['Backspace', 'Delete']"
          :is-valid-connection="isValidConnection"
          fit-view-on-init
          :min-zoom="0.15"
          :node-types="nodeTypes"
          :nodes-draggable="interactive"
          :nodes-connectable="interactive"
          :elements-selectable="interactive"
          @connect="onConnect"
        >
          <Background :gap="20" pattern-color="#2a2a2a" />
          <Panel position="bottom-right" class="vue-flow__controls" data-testid="canvas-controls">
            <button type="button" class="vue-flow__controls-button vue-flow__controls-zoomin" :aria-label="$t('editor.zoomIn')" :title="$t('editor.zoomIn')" @click="zoomIn()">
              <span aria-hidden="true">+</span>
            </button>
            <button type="button" class="vue-flow__controls-button vue-flow__controls-zoomout" :aria-label="$t('editor.zoomOut')" :title="$t('editor.zoomOut')" @click="zoomOut()">
              <span aria-hidden="true">−</span>
            </button>
            <button type="button" class="vue-flow__controls-button vue-flow__controls-fitview" :aria-label="$t('editor.fitView')" :title="$t('editor.fitView')" @click="fitView({ padding: 0.15 })">
              <span aria-hidden="true">⤢</span>
            </button>
            <button
              type="button"
              class="vue-flow__controls-button vue-flow__controls-interactive"
              :aria-label="interactive ? $t('editor.lockCanvas') : $t('editor.unlockCanvas')"
              :aria-pressed="!interactive"
              :title="interactive ? $t('editor.lockCanvas') : $t('editor.unlockCanvas')"
              @click="interactive = !interactive"
            >
              <span aria-hidden="true">{{ interactive ? '🔓' : '🔒' }}</span>
            </button>
          </Panel>
        </VueFlow>
      </div>

      <!-- Empty state: starter templates -->
      <div
        v-if="nodes.length === 0"
        class="absolute inset-0 z-[5] flex items-center justify-center px-4 pb-4 pt-28 md:pt-16 pointer-events-none"
      >
        <div class="pointer-events-auto w-full max-w-md max-h-full overflow-y-auto bg-[#111] border border-[#333] rounded-2xl p-5 shadow-xl" role="region" :aria-label="$t('editor.emptyTitle')" data-testid="empty-state">
          <h1 class="text-white text-base font-bold mb-1">{{ $t('editor.emptyTitle') }}</h1>
          <p class="text-[#bbb] text-[11px] mb-4 leading-relaxed">{{ $t('editor.emptyIntro') }}</p>
          <button
            type="button"
            class="w-full mb-4 flex items-center justify-center gap-2 bg-[#00c853] hover:bg-[#00e863] text-black text-[11px] font-bold rounded-lg py-2.5 transition-colors"
            @click.stop="showAI = true"
          >
            <Sparkles class="w-3.5 h-3.5" /> {{ $t('editor.describe') }}
          </button>
          <h2 class="text-white text-sm font-bold mb-1">{{ $t('editor.orTemplate') }}</h2>
          <p class="text-[#999] text-[10px] mb-4 leading-relaxed">{{ $t('editor.templateHint') }}</p>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <button
              v-for="tpl in templates"
              :key="tpl.id"
              type="button"
              class="text-left bg-[#161616] hover:bg-[#1c1c1c] border border-[#2a2a2a] hover:border-[#00c853]/50 rounded-lg p-3 transition-colors"
              :data-testid="`template-${tpl.id}`"
              :data-locked="!templateAllowed(tpl.id) ? 'true' : undefined"
              @click="applyTemplate(tpl)"
            >
              <span class="flex items-center gap-1.5 text-[11px] font-bold text-white">
                {{ tplText(tpl, 'name') }}
                <Lock v-if="!templateAllowed(tpl.id)" class="w-2.5 h-2.5 text-[#ff69b4]" :aria-label="$t('editor.pro')" />
                <span v-if="tpl.pro" class="ml-auto text-[8px] font-bold text-[#ff69b4] bg-[#ff69b4]/10 px-1 rounded">{{ $t('pro.badge') }}</span>
              </span>
              <span class="block text-[10px] text-[#999] leading-snug mt-1">{{ tplText(tpl, 'description') }}</span>
            </button>
          </div>
        </div>
      </div>

      <div class="absolute bottom-3 left-3 z-10 hidden lg:flex items-center gap-2 text-[10px] text-[#bbb] font-mono bg-[#111]/80 border border-[#222] rounded-lg px-3 py-1.5">
        <MousePointer2 class="w-3 h-3 text-[#00c853] flex-shrink-0" aria-hidden="true" />
        <span>{{ $t('editor.connectHint') }}</span>
      </div>
    </div>

    <ProModal v-model="showProModal" />

    <div
      v-if="lockedNotice.length && showProModal"
      class="fixed bottom-4 left-1/2 -translate-x-1/2 z-[60] bg-[#161616] border border-[#ff69b4]/40 text-[11px] text-[#ddd] rounded-lg px-3 py-2"
      role="status"
    >
      {{ $t('editor.proNotice', { nodes: lockedNotice.join(', ') }) }}
    </div>

    <div v-if="pendingPlan" class="fixed inset-0 z-[70] bg-black/60 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby="plan-mode-title">
      <div class="w-full max-w-sm bg-[#111] border border-[#333] rounded-2xl p-5">
        <h2 id="plan-mode-title" class="text-white text-sm font-bold mb-1">{{ $t('editor.hasNodes') }}</h2>
        <p class="text-[#999] text-[11px] mb-4">{{ $t('editor.replaceHint') }}</p>
        <div class="flex flex-wrap gap-2 justify-end">
          <button type="button" data-testid="plan-cancel" class="px-3 py-1.5 text-[11px] text-[#bbb] hover:text-white" @click="pendingPlan = null">{{ $t('common.cancel') }}</button>
          <button type="button" data-testid="plan-add" class="px-3 py-1.5 text-[11px] font-bold rounded bg-[#1a1a1a] text-white border border-[#333]" @click="choosePlanMode('add')">{{ $t('editor.addNext') }}</button>
          <button type="button" data-testid="plan-replace" class="px-3 py-1.5 text-[11px] font-bold rounded bg-[#00c853] text-black" @click="choosePlanMode('replace')">{{ $t('editor.replace') }}</button>
        </div>
      </div>
    </div>

    <div v-if="undoGraph" class="fixed bottom-4 left-1/2 -translate-x-1/2 z-[60] flex items-center gap-3 bg-[#161616] border border-[#333] rounded-lg px-3 py-2 text-[11px] text-[#ddd]" role="status">
      {{ $t('editor.replaced') }}
      <button type="button" data-testid="undo-replace" class="font-bold text-[#00c853] hover:underline" @click="undoReplace">{{ $t('editor.undo') }}</button>
      <button type="button" class="text-[#888] hover:text-white" :aria-label="$t('editor.dismiss')" @click="undoGraph = null">×</button>
    </div>
    <PipelineAI v-model="showAI" @apply="requestPlan" />
    <PipelineSaver v-if="showSaver" :can-use-node="nodeAllowed" :max-saved="limitsFor(plan).savedPipelines" @load="onPipelineLoad" @locked="showLocked" @close="showSaver = false" />

    <Teleport to="body">
      <div
        v-if="tip && tip.def"
        class="fixed z-[100] w-64 pointer-events-none"
        :style="{ left: tip.x + 'px', top: tip.y + 'px' }"
        role="tooltip"
      >
        <div class="bg-[#161616] border border-[#333] rounded-lg p-3 shadow-xl">
          <p class="text-white font-bold text-[11px] mb-1" :style="{ color: tip.def.color }">{{ nt.label(tip.def.type) }}</p>
          <p class="text-[#bbb] text-[10px] leading-relaxed mb-2">{{ nt.description(tip.def.type) }}</p>

          <div v-if="tip.def.inputs.length > 0" class="mb-1.5">
            <p class="text-[9px] uppercase tracking-wider text-[#888] mb-1">{{ $t('editor.inputs') }}</p>
            <div class="space-y-1">
              <div v-for="inp in tip.def.inputs" :key="inp.id" class="flex items-center gap-1.5">
                <span class="w-1.5 h-1.5 rounded-full bg-[#2979ff] flex-shrink-0" />
                <span class="text-[10px] text-[#ccc]">{{ nt.input(tip.def.type, inp.id, inp.label) }}</span>
                <span class="text-[9px] text-[#777] font-mono ml-auto">{{ portType(inp.type) }}</span>
              </div>
            </div>
          </div>

          <div v-if="tip.def.outputs.length > 0">
            <p class="text-[9px] uppercase tracking-wider text-[#888] mb-1">{{ $t('editor.outputs') }}</p>
            <div class="space-y-1">
              <div v-for="out in tip.def.outputs" :key="out.id" class="flex items-center gap-1.5">
                <span class="text-[10px] text-[#ccc]">{{ nt.output(tip.def.type, out.id, out.label) }}</span>
                <span class="text-[9px] text-[#777] font-mono ml-auto">{{ portType(out.type) }}</span>
                <span class="w-1.5 h-1.5 rounded-full bg-[#ff69b4] flex-shrink-0" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<script setup lang="ts">
const { t, te, locale } = useI18n()
const nt = useNodeText()
import { VueFlow, Panel, useVueFlow, type NodeTypesObject } from '@vue-flow/core'
import { computed, markRaw, nextTick, onBeforeUnmount, onMounted, ref, toRaw, watch } from 'vue'
import { layoutPlan, LAYOUT_COLUMN_GAP } from '../../utils/pipeline/layout'
import { limitsFor, pipelineNodeTypes } from '../../utils/billing/plans'
import { Background } from '@vue-flow/background'
import { nodeDefinitions } from '../../utils/pipeline/nodeDefinitions'
import type { NodeDefinition } from '../../utils/pipeline/types'
import { loadEntitlements, runOnServer, type RemoteRun } from '../../utils/pipeline/remote'
import { codedError, localizedError } from '../../utils/pipeline/errors'
import { migratePipeline } from '../../utils/pipeline/migrate'
import {
  connectionAllowed,
  graphSignature,
  stripEdges,
  stripResults,
  withConnection,
} from '../../utils/pipeline/graph'
import { templates, type PipelineTemplate } from '../../utils/pipeline/templates'
import CustomNode from './nodes/CustomNode.vue'
import ChartNode from './nodes/ChartNode.vue'
import CandleNode from './nodes/CandleNode.vue'
import ProModal from './ProModal.vue'
import PipelineAI from './PipelineAI.vue'
import { snapshotGraph, type GraphSnapshot } from '../../utils/pipeline/snapshot'
import { intlLocale } from '../../utils/format'
import PipelineSaver from './PipelineSaver.vue'
import { Trash2, Play, Pause, MousePointer2, Sparkles, Folder, Lock, Search, Link2 } from '@lucide/vue'
import { listPorts, portKey, type PortRef } from '../../utils/pipeline/ports'

const STORAGE_KEY = 'kalmate-pipeline'
const AUTO_RUN_DELAY_MS = 1500
const AUTO_RETRY_MAX_S = 60
const SAVE_DELAY_MS = 300

// Vue Flow types node components as NodeProps-typed; these SFCs take the same props at runtime.
const nodeTypes = markRaw({ custom: CustomNode, chart: ChartNode, candle: CandleNode }) as unknown as NodeTypesObject
const flowContainer = ref<HTMLElement | null>(null)
const { screenToFlowCoordinate, zoomIn, zoomOut } = useVueFlow()
const interactive = ref(true)

const emit = defineEmits<{ help: [] }>()

const nodes = ref<any[]>([])
const edges = ref<any[]>([])
const running = ref(false)
const autorun = ref(true)
/** Auto-run's rate-limit state, shown quietly next to the Auto button. '' when there is nothing to say. */
const autorunStatus = ref<'' | 'retrying' | 'paused'>('')
const autorunSeconds = ref(0)
const { plan, isPro, canUseNode, canUseTemplate } = usePlan()
// What the server allows this session to run. The client plan only stands in until that answers
// (or if it cannot be reached); the server enforces the same rule on every run either way.
const serverPlan = ref<string | null>(null)
const serverAllowed = ref<{ nodes: Set<string>; templates: Set<string> } | null>(null)
const isProView = computed(() => (serverPlan.value ? serverPlan.value === 'pro' : isPro.value))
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
const query = ref('')
const lastRunAt = ref<Date | null>(null)
const tip = ref<{ def: any; x: number; y: number } | null>(null)
let nodeCounter = 0

// ---- Sidebar ----

const matchesQuery = (def: NodeDefinition) => {
  const q = query.value.trim().toLowerCase()
  return !q || def.label.toLowerCase().includes(q) || nt.label(def.type).toLowerCase().includes(q)
}

const portType = (type: string) => (te(`editor.portTypes.${type}`) ? t(`editor.portTypes.${type}`) : type)
const tplText = (tpl: PipelineTemplate, field: 'name' | 'description') => {
  const key = `editor.templates.${tpl.id}.${field}`
  return te(key) ? t(key) : tpl[field]
}

const groups = computed(() => {
  const of = (category: NodeDefinition['category']) =>
    nodeDefinitions.filter(d => d.category === category && !d.pro && matchesQuery(d))
  return [
    { key: 'input', title: t('editor.groups.input'), pro: false, items: of('input') },
    { key: 'process', title: t('editor.groups.process'), pro: false, items: of('process') },
    { key: 'output', title: t('editor.groups.output'), pro: false, items: of('output') },
    { key: 'pro', title: t('editor.groups.pro'), pro: true, items: nodeDefinitions.filter(d => d.pro && matchesQuery(d)) },
  ].filter(g => g.items.length > 0)
})

const isLocked = (def: NodeDefinition) => !nodeAllowed(def.type)

function buttonStyle(def: NodeDefinition) {
  if (isLocked(def)) return { background: '#111', color: '#555', border: '1px solid #222' }
  return { background: def.color + '15', color: def.color, border: '1px solid ' + def.color + '25' }
}

function showTip(node: any, event: MouseEvent | FocusEvent) {
  const e = event as MouseEvent
  const x = Math.min(e.clientX + 12, window.innerWidth - 280)
  const y = Math.min(e.clientY + 12, window.innerHeight - 200)
  tip.value = { def: node, x: Math.max(8, x), y: Math.max(8, y) }
}

function hideTip() {
  tip.value = null
}

// ---- Nodes and connections ----

function nodeTypeFor(type: string) {
  return type === 'chartOutput' ? 'chart' : type === 'candleChart' ? 'candle' : 'custom'
}

function makeNode(def: NodeDefinition, id: string, position: { x: number; y: number }, data: Record<string, any>) {
  return {
    id,
    type: nodeTypeFor(def.type),
    position,
    zIndex: 10,
    // Screen readers announce this when Tab reaches the node; arrow keys then move it (Vue Flow keyboard a11y).
    ariaLabel: t('editor.nodeAria', { name: nt.displayLabel(data.label ?? `${def.label} ${nodeCounter}`) }),
    data: { ...data, type: def.type, pro: def.pro, label: data.label ?? `${def.label} ${nodeCounter}` },
  }
}

function addNode(type: string) {
  undoGraph.value = null // edits after a Replace make Undo unsafe
  const def = nodeDefinitions.find(n => n.type === type)
  if (!def) return
  nodeCounter++
  let x = 250
  let y = 200
  if (flowContainer.value) {
    const rect = flowContainer.value.getBoundingClientRect()
    const center = screenToFlowCoordinate({ x: rect.width / 2, y: rect.height / 2 })
    x = center.x - 100
    y = center.y - 100
  }
  // Move down past any node already occupying this spot so handles stay reachable
  const h = (t: string) => NODE_HEIGHT[nodeTypeFor(t)] ?? 200
  let moved = true
  while (moved) {
    moved = false
    for (const n of nodes.value) {
      const nh = h(n.data?.type ?? n.type ?? '')
      if (Math.abs(n.position.x - x) < 240 && y < n.position.y + nh + 20 && n.position.y < y + h(type) + 20) {
        y = n.position.y + nh + 30
        moved = true
      }
    }
  }
  nodes.value = [...nodes.value, makeNode(def, `${type}-${nodeCounter}`, { x, y }, structuredClone(def.defaultData))]
}

function isValidConnection(conn: any) {
  return connectionAllowed(conn, nodes.value, edges.value)
}

function onConnect(connection: any) {
  undoGraph.value = null // edits after a Replace make Undo unsafe
  if (!connectionAllowed(connection, nodes.value, edges.value)) return
  edges.value = withConnection(edges.value, connection)
  syncPortfolioInputs()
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
    if (nodeId) {
      nodes.value = nodes.value.filter(n => n.id !== nodeId)
      edges.value = edges.value.filter(e => e.source !== nodeId && e.target !== nodeId)
    }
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
  nodeCounter = m.counter
  autorun.value = m.autorun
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

// Rendered heights measured on production (chart 404px, tallest custom node 249px), plus margin.
const NODE_HEIGHT: Record<string, number> = { chart: 420, candle: 440, custom: 260 }
const pendingPlan = ref<{ nodes: PlanNode[]; edges: PlanEdge[] } | null>(null)
const undoGraph = ref<{ nodes: any[]; edges: any[] } | null>(null)
const lockedNotice = ref<string[]>([])
const UNDO_WINDOW_MS = 10_000
let undoTimer: ReturnType<typeof setTimeout> | null = null
watch(showProModal, v => { if (!v) lockedNotice.value = [] })
const { fitView } = useVueFlow()

/** Entry point for AI plans and templates: gates Pro nodes, then asks Replace or Add. */
function requestPlan(plan: { nodes: PlanNode[]; edges: PlanEdge[] }) {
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
  nextTick(() => fitView({ padding: 0.15 }))
}

function applyPlan(plan: { nodes: PlanNode[]; edges: PlanEdge[] }, mode: 'replace' | 'add' = 'add') {
  if (mode === 'replace') {
    undoGraph.value = snapshotGraph(toRaw(nodes.value), toRaw(edges.value))
    nodes.value = []
    edges.value = []
    if (undoTimer) clearTimeout(undoTimer)
    undoTimer = setTimeout(() => { undoGraph.value = null }, UNDO_WINDOW_MS)
  } else {
    undoGraph.value = null
  }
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
    newNodes.push(makeNode(def, id, positions[i]!, { ...structuredClone(def.defaultData), ...(spec.data ?? {}) }))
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
  setTimeout(() => fitView({ padding: 0.15, duration: 300 }), 50)
}

// ---- Keyboard connecting: pick an output and an input instead of dragging ----
const showConnect = ref(false)
const connectFrom = ref('')
const connectTo = ref('')
const connectMessage = ref('')
const connectOk = ref(false)
const connectFromEl = ref<HTMLSelectElement | null>(null)
const ports = computed(() => listPorts(nodes.value as any[], nodeDefinitions))

function portText(p: PortRef, dir: 'in' | 'out') {
  const port = dir === 'out' ? nt.output(p.type, p.portId, p.portLabel) : nt.input(p.type, p.portId, p.portLabel)
  return `${nt.displayLabel(p.label)} · ${port}`
}

function toggleConnect() {
  if (showConnect.value) return closeConnect()
  showConnect.value = true
  connectMessage.value = ''
  const firstOut = ports.value.outputs[0]
  connectFrom.value = firstOut ? portKey(firstOut) : ''
  const firstIn = ports.value.inputs.find(p => p.nodeId !== firstOut?.nodeId) ?? ports.value.inputs[0]
  connectTo.value = firstIn ? portKey(firstIn) : ''
  nextTick(() => connectFromEl.value?.focus())
}

function closeConnect() {
  showConnect.value = false
  nextTick(() => (document.querySelector('[data-testid="connect-toggle"]') as HTMLElement | null)?.focus())
}

function connectFromPanel() {
  const [source, sourceHandle] = connectFrom.value.split('::')
  const [target, targetHandle] = connectTo.value.split('::')
  if (!source || !target) return
  const conn = { source, target, sourceHandle: sourceHandle ?? null, targetHandle: targetHandle ?? null }
  if (!connectionAllowed(conn, nodes.value, edges.value)) {
    connectOk.value = false
    connectMessage.value = t('editor.connectInvalid')
    return
  }
  onConnect(conn)
  connectOk.value = true
  connectMessage.value = t('editor.connectDone')
}

function applyTemplate(t: PipelineTemplate) {
  if (!templateAllowed(t.id)) {
    showProModal.value = true
    return
  }
  requestPlan(t.plan)
}
</script>

<style>
@import '@vue-flow/core/dist/style.css';
@import '@vue-flow/core/dist/theme-default.css';
@import '@vue-flow/controls/dist/style.css';

.vue-flow {
  background: #0a0a0a;
}
.vue-flow__node {
  cursor: grab;
}
.vue-flow__node:active {
  cursor: grabbing;
}
/* Keyboard users see which node has focus (Tab to reach it, arrow keys to move it). */
.vue-flow__node:focus-visible {
  outline: 2px solid #00c853;
  outline-offset: 3px;
  border-radius: 10px;
}
.vue-flow__edge-path {
  stroke: #555 !important;
  stroke-width: 2 !important;
}
.vue-flow__connection-path {
  stroke: #00c853 !important;
  stroke-width: 2 !important;
}
.vue-flow__controls-button {
  background: #1a1a1a !important;
  border-color: #333 !important;
  fill: #888 !important;
}
.vue-flow__controls-button:hover {
  background: #2a2a2a !important;
}
.eraser-active,
.eraser-active .vue-flow__pane {
  cursor: not-allowed !important;
}
.eraser-active .vue-flow__edge,
.eraser-active .vue-flow__node {
  cursor: pointer !important;
}
.eraser-active .vue-flow__edge-path {
  pointer-events: stroke;
}
</style>
