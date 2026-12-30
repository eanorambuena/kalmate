<template>
  <div v-if="open" class="fixed inset-0 z-[55] bg-deep/60 md:hidden" aria-hidden="true" @click="open = false" />
  <aside
    class="fixed inset-x-0 bottom-0 z-[56] max-h-[78dvh] flex-col rounded-t-[1.75rem] bg-earth text-cream md:static md:z-20 md:flex md:max-h-none md:w-56 md:flex-none md:rounded-none md:rounded-tr-[1.75rem]"
    :class="open ? 'flex' : 'hidden'"
    :aria-label="$t('editor.nodesBtn')"
    @keydown.esc="open = false"
  >
    <div class="flex items-center gap-2 px-5 pb-2 pt-4 md:px-4 xl:pl-12">
      <label class="flex h-11 min-w-0 flex-1 items-center gap-2 rounded-xl bg-deep/60 px-3 focus-within:ring-2 focus-within:ring-glow">
        <Search class="h-4 w-4 flex-none text-dust" aria-hidden="true" />
        <input
          v-model="query"
          data-testid="node-search"
          type="search"
          :placeholder="$t('editor.search')"
          :aria-label="$t('editor.search')"
          class="w-full min-w-0 bg-transparent text-[0.9375rem] text-cream outline-none placeholder:text-dust"
        >
      </label>
      <button type="button" class="flex h-11 w-11 flex-none items-center justify-center rounded-xl text-cream md:hidden" :aria-label="$t('common.close')" @click="open = false">
        <X class="h-5 w-5" aria-hidden="true" />
      </button>
    </div>
    <div class="min-h-0 flex-1 overflow-y-auto px-2 pb-6 md:px-1 xl:pl-9">
      <section v-for="g in groups" :key="g.key" class="pt-2">
        <h2 class="px-3 pb-1 text-[0.8125rem] font-medium text-dust">{{ g.title }}</h2>
        <button
          v-for="n in g.items" :key="n.type"
          :data-testid="`node-${n.type}`"
          :data-locked="allowed(n.type) ? undefined : 'true'"
          type="button"
          class="flex min-h-[2.75rem] w-full items-center gap-2 rounded-lg px-3 text-left text-base font-semibold transition-colors hover:bg-earth-3 focus-visible:bg-earth-3 md:min-h-[2rem] md:text-[0.9375rem]"
          :class="allowed(n.type) ? 'text-cream' : 'text-dust'"
          :aria-disabled="allowed(n.type) ? undefined : 'true'"
          @click="pick(n)"
          @mouseenter="showTip(n, $event)"
          @mouseleave="tip = null"
          @focus="showTip(n, $event)"
          @blur="tip = null"
        >
          <span class="min-w-0">{{ nt.label(n.type) }}</span>
          <Lock v-if="!allowed(n.type)" class="h-3.5 w-3.5 flex-none" aria-hidden="true" />
        </button>
      </section>
      <p v-if="groups.length === 0" class="px-3 pt-3 text-sm text-dust">{{ $t('editor.noMatch', { query }) }}</p>
    </div>
  </aside>

  <Teleport to="body">
    <div v-if="tip" class="pointer-events-none fixed z-[100] hidden w-72 rounded-2xl border border-line bg-panel p-4 shadow-xl md:block" :style="{ left: `${tip.x}px`, top: `${tip.y}px` }" role="tooltip">
      <p class="text-base font-bold text-ink">{{ nt.label(tip.def.type) }}</p>
      <p class="mt-1 text-sm leading-relaxed text-soft">{{ nt.description(tip.def.type) }}</p>
      <dl class="mt-2 space-y-1 text-[0.8125rem]">
        <div v-for="side in tipPorts" :key="side.title">
          <dt class="text-mute">{{ side.title }}</dt>
          <dd v-for="port in side.ports" :key="port.id" class="flex justify-between gap-3 text-ink">
            <span>{{ port.label }}</span><span class="text-mute">{{ port.type }}</span>
          </dd>
        </div>
      </dl>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { Lock, Search, X } from '@lucide/vue'
import { nodeDefinitions } from '../../utils/pipeline/nodeDefinitions'
import type { NodeDefinition } from '../../utils/pipeline/types'

/** Every node that can be added: a brown sidebar on wide screens, a bottom sheet on phones. */
const props = defineProps<{ allowed: (type: string) => boolean }>()
const emit = defineEmits<{ add: [type: string]; locked: [] }>()
const open = defineModel<boolean>('open', { default: false })

const { t, te } = useI18n()
const nt = useNodeText()
const query = ref('')

const groups = computed(() => {
  const q = query.value.trim().toLowerCase()
  const matching = nodeDefinitions.filter(d => !q || d.label.toLowerCase().includes(q) || nt.label(d.type).toLowerCase().includes(q))
  return (['input', 'process', 'output', 'pro'] as const)
    .map(key => ({
      key,
      title: t(`editor.groups.${key}`),
      items: matching.filter(d => (key === 'pro' ? d.pro : !d.pro && d.category === key)),
    }))
    .filter(g => g.items.length > 0)
})

function pick(def: NodeDefinition) {
  tip.value = null
  if (!props.allowed(def.type)) return emit('locked')
  emit('add', def.type)
  open.value = false
}

const tip = ref<{ def: NodeDefinition; x: number; y: number } | null>(null)
const TIP_ROOM = 300

function showTip(def: NodeDefinition, event: Event) {
  const box = (event.currentTarget as HTMLElement).getBoundingClientRect()
  tip.value = { def, x: box.right + 12, y: Math.max(8, Math.min(box.top - 8, window.innerHeight - TIP_ROOM)) }
}

const portType = (type: string) => (te(`editor.portTypes.${type}`) ? t(`editor.portTypes.${type}`) : type)
const tipPorts = computed(() => {
  const def = tip.value?.def
  if (!def) return []
  return [
    { title: t('editor.inputs'), ports: def.inputs.map(p => ({ id: p.id, label: nt.input(def.type, p.id, p.label), type: portType(p.type) })) },
    { title: t('editor.outputs'), ports: def.outputs.map(p => ({ id: p.id, label: nt.output(def.type, p.id, p.label), type: portType(p.type) })) },
  ].filter(side => side.ports.length > 0)
})
</script>
