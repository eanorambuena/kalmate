<template>
  <div class="absolute inset-0 z-20 pointer-events-none">
    <div class="absolute top-3 left-3 w-72 bg-[#111] border border-[#333] rounded-xl p-3 pointer-events-auto shadow-2xl">
      <div class="flex items-center justify-between mb-2">
        <span class="text-[10px] font-bold text-[#2979ff] uppercase tracking-wider">{{ $t('saver.title') }}</span>
        <button class="text-[#bbb] hover:text-white text-[9px]" :aria-label="$t('common.close')" @click="$emit('close')">✕</button>
      </div>

      <div class="flex gap-1 mb-2">
        <input
          v-model="newName"
          data-testid="saver-name"
          type="text"
          :placeholder="$t('saver.name')"
          class="flex-1 bg-[#222] border border-[#444] rounded px-2 py-1 text-white text-[10px] font-mono outline-none focus:border-[#2979ff]"
          @keydown.enter="saveCurrent"
        />
        <button data-testid="saver-save" class="bg-[#2979ff] hover:bg-[#2962ff] text-white text-[10px] font-bold px-2 py-1 rounded-lg transition-colors disabled:opacity-40" :disabled="!newName.trim()" @click="saveCurrent">
          {{ $t('saver.save') }}
        </button>
      </div>

      <p v-if="maxSaved !== null" data-testid="saver-count" class="text-[9px] text-[#999] mb-1">{{ $t('saver.count', { used: savedPipelines.length, max: maxSaved }) }}</p>
      <p v-if="limitReached" role="alert" data-testid="saver-limit" class="text-[10px] text-[#ffb3d9] bg-[#ff69b4]/10 border border-[#ff69b4]/20 rounded px-2 py-1 mb-2 leading-snug">
        {{ $t('saver.limit', { max: maxSaved }) }}
        <NuxtLink to="/terminal/pricing" data-testid="saver-limit-pricing" class="underline underline-offset-2 font-bold text-white hover:text-[#ff69b4]">{{ $t('saver.seePlans') }}</NuxtLink>
      </p>

      <div v-if="savedPipelines.length === 0" class="text-[#666] text-[10px] text-center py-4">
        {{ $t('saver.none') }}
      </div>

      <div v-for="p in savedPipelines" :key="p.name" class="flex items-center gap-1 py-1.5 border-b border-[#222] last:border-0 group">
        <div v-if="editing === p.name" class="flex-1 flex gap-1">
          <input
            v-model="renameValue"
            data-testid="saver-rename-input"
            class="flex-1 bg-[#222] border border-[#444] rounded px-1.5 py-0.5 text-white text-[10px] font-mono outline-none"
            @keydown.enter="doRename(p.name)"
            @keydown.escape="editing = ''"
          />
          <button data-testid="saver-rename-ok" class="text-[#00c853] text-[9px]" @click="doRename(p.name)">{{ $t('saver.ok') }}</button>
        </div>
        <template v-else>
          <button data-testid="saver-load" class="flex-1 text-left text-[10px] text-[#bbb] hover:text-white truncate" @click="loadPipeline(p.name)">
            {{ p.name }}
          </button>
          <button data-testid="saver-rename" class="text-[#999] hover:text-[#2979ff] text-[11px] px-1 py-0.5 md:opacity-0 md:group-hover:opacity-100 md:group-focus-within:opacity-100 focus-visible:opacity-100 transition-opacity" @click="startRename(p.name)" :title="$t('saver.rename')" :aria-label="$t('saver.renameItem', { name: p.name })">✎</button>
          <button data-testid="saver-download" class="text-[#999] hover:text-[#2979ff] text-[11px] px-1 py-0.5 md:opacity-0 md:group-hover:opacity-100 md:group-focus-within:opacity-100 focus-visible:opacity-100 transition-opacity" @click="downloadPipeline(p.name)" :title="$t('saver.download')" :aria-label="$t('saver.downloadItem', { name: p.name })">↓</button>
          <button data-testid="saver-delete" class="text-[#999] hover:text-[#ff1744] text-[11px] px-1 py-0.5 md:opacity-0 md:group-hover:opacity-100 md:group-focus-within:opacity-100 focus-visible:opacity-100 transition-opacity" @click="deletePipeline(p.name)" :title="$t('common.delete')" :aria-label="$t('saver.deleteItem', { name: p.name })">✕</button>
        </template>
      </div>

      <div class="mt-2 pt-2 border-t border-[#222] flex gap-1">
        <button data-testid="saver-import" class="flex-1 text-[9px] text-[#bbb] hover:text-white py-1 rounded bg-[#1a1a1a] hover:bg-[#222] transition-colors" @click="importPipeline">
          {{ $t('saver.import') }}
        </button>
        <input ref="fileInput" data-testid="saver-file" type="file" accept=".json" class="hidden" @change="onFileSelected" />
      </div>
      <p v-if="importError" role="alert" data-testid="saver-import-error" class="text-[#ff1744] text-[9px] mt-1">{{ $t(`saver.${importError}`) }}</p>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { pipelineNodeTypes } from '../../utils/billing/plans'

const props = defineProps<{
  /** Plan gate from the shared store (`usePlan().canUseNode`). */
  canUseNode: (type: string) => boolean
  /**
   * Most pipelines the saved list may hold on this plan (`null` = no limit), from PLAN_LIMITS.
   * Saved pipelines live only in this browser's localStorage, so this cap is enforced here in the UI.
   */
  maxSaved?: number | null
}>()

const maxSaved = computed(() => props.maxSaved ?? null)
/** Set when a save or import was refused because the list is full. */
const limitReached = ref(false)
function roomFor(name?: string): boolean {
  const full = maxSaved.value !== null && savedPipelines.value.length >= maxSaved.value
  // Overwriting a pipeline with the same name does not add one.
  const ok = !full || (name !== undefined && savedPipelines.value.some(p => p.name === name))
  limitReached.value = !ok
  return ok
}

const emit = defineEmits<{
  load: [data: { nodes: any[]; edges: any[]; results: any; counter: number; autorun: boolean }]
  close: []
  /** A saved or imported pipeline uses node types the current plan cannot use. */
  locked: [types: string[]]
}>()

function lockedIn(data: unknown): string[] {
  return [...new Set(pipelineNodeTypes(data).filter(t => !props.canUseNode(t)))]
}

const STORAGE_KEY = 'kalmate-pipelines'
const ACTIVE_KEY = 'kalmate-pipeline'

type SavedPipeline = {
  name: string
  data: string
  savedAt: string
}

const newName = ref('')
const editing = ref('')
const renameValue = ref('')
const fileInput = ref<HTMLInputElement>()
const savedPipelines = ref<SavedPipeline[]>([])

onMounted(() => {
  loadList()
})

function loadList() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    savedPipelines.value = raw ? JSON.parse(raw) : []
  } catch {
    savedPipelines.value = []
  }
}

function saveList() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(savedPipelines.value))
}

function saveCurrent() {
  const name = newName.value.trim()
  if (!name) return
  const current = localStorage.getItem(ACTIVE_KEY)
  if (!current) return
  if (!roomFor(name)) return
  const existing = savedPipelines.value.findIndex(p => p.name === name)
  const entry: SavedPipeline = { name, data: current, savedAt: new Date().toISOString() }
  if (existing >= 0) {
    savedPipelines.value[existing] = entry
  } else {
    savedPipelines.value.push(entry)
  }
  saveList()
  newName.value = ''
}

function loadPipeline(name: string) {
  const p = savedPipelines.value.find(p => p.name === name)
  if (!p) return
  try {
    const data = JSON.parse(p.data)
    const locked = lockedIn(data)
    if (locked.length) return emit('locked', locked)
    localStorage.setItem(ACTIVE_KEY, p.data)
    emit('load', data)
  } catch {}
}

function deletePipeline(name: string) {
  savedPipelines.value = savedPipelines.value.filter(p => p.name !== name)
  saveList()
  limitReached.value = false
}

function startRename(name: string) {
  editing.value = name
  renameValue.value = name
}

function doRename(oldName: string) {
  const newN = renameValue.value.trim()
  if (!newN) return
  const p = savedPipelines.value.find(p => p.name === oldName)
  if (p) p.name = newN
  saveList()
  editing.value = ''
}

function downloadPipeline(name: string) {
  const p = savedPipelines.value.find(p => p.name === name)
  if (!p) return
  const blob = new Blob([p.data], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `${name.replace(/[^a-zA-Z0-9_-]/g, '_')}.pipeline.json`
  a.click()
  URL.revokeObjectURL(url)
}

/** Largest pipeline file accepted by Import; real pipelines are a few KB. */
const MAX_IMPORT_BYTES = 1024 * 1024
const importError = ref<'' | 'tooLarge'>('')

function importPipeline() {
  importError.value = ''
  fileInput.value?.click()
}

function onFileSelected(e: Event) {
  const file = (e.target as HTMLInputElement).files?.[0]
  if (!file) return
  importError.value = ''
  if (file.size > MAX_IMPORT_BYTES) {
    importError.value = 'tooLarge'
    ;(e.target as HTMLInputElement).value = ''
    return
  }
  const reader = new FileReader()
  reader.onload = () => {
    const content = reader.result as string
    try {
      const locked = lockedIn(JSON.parse(content))
      if (locked.length) return emit('locked', locked)
      if (!roomFor()) return
      const name = file.name.replace(/\.pipeline\.json$/, '').replace(/_/g, ' ')
      const entry: SavedPipeline = { name, data: content, savedAt: new Date().toISOString() }
      savedPipelines.value.push(entry)
      saveList()
    } catch {}
  }
  reader.readAsText(file)
  ;(e.target as HTMLInputElement).value = ''
}
</script>
