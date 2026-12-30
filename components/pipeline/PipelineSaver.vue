<template>
  <section class="flex max-h-[calc(100dvh-14rem)] flex-col rounded-2xl border border-line bg-panel shadow-xl" :aria-label="$t('saver.title')" @keydown.esc.stop="emit('close')">
    <div class="flex items-center justify-between pl-4 pr-2 pt-2">
      <h2 class="text-lg font-extrabold text-ink">{{ $t('saver.title') }}</h2>
      <button type="button" class="icon-btn" :aria-label="$t('common.close')" @click="emit('close')"><X class="h-5 w-5" aria-hidden="true" /></button>
    </div>

    <form class="flex gap-2 px-4 pt-1" @submit.prevent="saveCurrent">
      <input v-model="newName" data-testid="saver-name" type="text" :placeholder="$t('saver.name')" :aria-label="$t('saver.name')" class="field min-w-0 flex-1">
      <button type="submit" data-testid="saver-save" class="btn-primary min-h-[2.75rem] flex-none" :disabled="!newName.trim()">{{ $t('saver.save') }}</button>
    </form>
    <p v-if="limitReached" role="alert" data-testid="saver-limit" class="mx-4 mt-2 text-sm text-soft">
      {{ $t('saver.limit', { max: maxSaved }) }}
      <NuxtLink to="/terminal/pricing" data-testid="saver-limit-pricing" class="font-bold text-accent underline underline-offset-2">{{ $t('saver.seePlans') }}</NuxtLink>
    </p>

    <p v-if="savedPipelines.length === 0" class="px-4 pt-3 text-base text-mute">{{ $t('saver.none') }}</p>
    <ul v-else class="mt-2 min-h-0 flex-1 overflow-y-auto pl-4 pr-1.5">
      <li v-for="p in savedPipelines" :key="p.name" class="flex min-h-[3rem] items-center border-t border-line">
        <form v-if="editing === p.name" class="flex flex-1 items-center gap-2 py-1.5 pr-2.5" @submit.prevent="doRename(p.name)">
          <input v-model="renameValue" data-testid="saver-rename-input" class="field min-w-0 flex-1" :aria-label="$t('saver.renameItem', { name: p.name })" @keydown.escape.stop="editing = ''">
          <button type="submit" data-testid="saver-rename-ok" class="btn-line min-h-[2.75rem] flex-none px-4">{{ $t('saver.ok') }}</button>
        </form>
        <template v-else>
          <button type="button" data-testid="saver-load" class="min-h-[2.75rem] min-w-0 flex-1 truncate text-left text-base font-semibold text-ink hover:text-accent" @click="loadPipeline(p.name)">{{ p.name }}</button>
          <button type="button" data-testid="saver-rename" class="icon-btn text-mute hover:text-ink" :title="$t('saver.rename')" :aria-label="$t('saver.renameItem', { name: p.name })" @click="startRename(p.name)"><Pencil class="h-[1.125rem] w-[1.125rem]" aria-hidden="true" /></button>
          <button type="button" data-testid="saver-download" class="icon-btn text-mute hover:text-ink" :title="$t('saver.download')" :aria-label="$t('saver.downloadItem', { name: p.name })" @click="downloadPipeline(p.name)"><Download class="h-[1.125rem] w-[1.125rem]" aria-hidden="true" /></button>
          <button type="button" data-testid="saver-delete" class="icon-btn text-mute hover:text-down" :title="$t('common.delete')" :aria-label="$t('saver.deleteItem', { name: p.name })" @click="deletePipeline(p.name)"><Trash2 class="h-[1.125rem] w-[1.125rem]" aria-hidden="true" /></button>
        </template>
      </li>
    </ul>

    <div class="flex items-center justify-between gap-3 px-4 py-2 text-sm text-mute">
      <button type="button" data-testid="saver-import" class="flex min-h-[2.75rem] items-center gap-2 text-[0.9375rem] font-semibold text-ink hover:text-accent" @click="importPipeline"><Upload class="h-[1.125rem] w-[1.125rem]" aria-hidden="true" />{{ $t('saver.import') }}</button>
      <span v-if="maxSaved !== null" data-testid="saver-count">{{ $t('saver.count', { used: savedPipelines.length, max: maxSaved }) }}</span>
      <input ref="fileInput" data-testid="saver-file" type="file" accept=".json" class="hidden" @change="onFileSelected">
    </div>
    <p v-if="importError" role="alert" data-testid="saver-import-error" class="px-4 pb-3 text-sm text-down">{{ $t(`saver.${importError}`) }}</p>
  </section>
</template>

<script setup lang="ts">
import { Download, Pencil, Trash2, Upload, X } from '@lucide/vue'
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
    emit('load', { ...data, source: { name } })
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
