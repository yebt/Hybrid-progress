<script setup lang="ts">
import { computed } from 'vue'
import { PHASE, spokenDuration } from '../core/format'
import type { Segment } from '../core/types'

const props = defineProps<{ segments: Segment[]; current?: number; progress?: number; onColor?: boolean }>()

const fill = (i: number) => {
  if (props.current === undefined) return 100
  return i < props.current ? 100 : i === props.current ? (props.progress ?? 0) * 100 : 0
}
const label = computed(() => {
  const by = new Map<string, number>()
  for (const s of props.segments) by.set(PHASE[s.kind], (by.get(PHASE[s.kind]) ?? 0) + s.sec)
  return [...by].map(([k, sec]) => `${k}: ${spokenDuration(sec)}`).join('. ')
})
</script>

<template>
  <div class="strip" :class="{ on: onColor }" role="img" :aria-label="label">
    <i v-for="(s, i) in segments" :key="i" :data-phase="s.kind" :style="{ flexGrow: s.sec, '--p': `${fill(i)}%` }" />
  </div>
</template>

<style scoped>
.strip { display: flex; align-items: flex-end; gap: 2px; height: 56px; }
i { flex: 1 1 0; min-width: 2px; height: 34%; border-radius: 2px; background: var(--c); }
i[data-phase='easy'] { height: 62%; }
i[data-phase='fast'] { height: 100%; }
.on i { background: linear-gradient(to right, #fff var(--p), rgb(255 255 255 / 0.38) var(--p)); }
</style>
