<script setup lang="ts">
import { computed } from 'vue'
import { decode } from '../core/geo'
import type { SegmentResult } from '../core/types'

const props = defineProps<{ segments: SegmentResult[] }>()

const shape = computed(() => {
  const legs = props.segments.map((s) => ({ kind: s.kind, pts: s.route ? decode(s.route) : [] })).filter((l) => l.pts.length)
  const all = legs.flatMap((l) => l.pts)
  if (all.length < 3) return null
  const k = Math.cos((all[0]![0] * Math.PI) / 180)
  const xs = all.map((p) => p[1] * k)
  const ys = all.map((p) => -p[0])
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
  const size = Math.max(x1 - x0, y1 - y0)
  if (size === 0) return null
  const f = 100 / size
  const at = (p: [number, number]) => [(p[1] * k - x0) * f, (-p[0] - y0) * f] as const
  let prev: [number, number] | undefined
  const paths = legs.map((l) => {
    // Une cada tramo con el final del anterior para que el trazo sea continuo.
    const pts = prev ? [prev, ...l.pts] : l.pts
    prev = l.pts.at(-1)
    return { kind: l.kind, d: pts.map((p, i) => `${i ? 'L' : 'M'}${at(p).map((n) => n.toFixed(2)).join(' ')}`).join('') }
  })
  return { w: (x1 - x0) * f, h: (y1 - y0) * f, paths, start: at(all[0]!), end: at(all.at(-1)!) }
})
</script>

<template>
  <svg v-if="shape" class="route" :viewBox="`-6 -6 ${shape.w + 12} ${shape.h + 12}`" role="img" aria-label="Trazado del recorrido, coloreado por fase">
    <path v-for="(p, i) in shape.paths" :key="i" :d="p.d" :data-phase="p.kind" />
    <circle :cx="shape.start[0]" :cy="shape.start[1]" r="2.6" class="start" />
    <circle :cx="shape.end[0]" :cy="shape.end[1]" r="2.6" class="end" />
  </svg>
</template>

<style scoped>
.route { display: block; width: 100%; max-height: 300px; background: var(--surface); border-radius: var(--radius); }
path { fill: none; stroke: var(--c); stroke-width: 3px; vector-effect: non-scaling-stroke; stroke-linecap: round; stroke-linejoin: round; }
.start { fill: var(--surface); stroke: var(--text); stroke-width: 1.2; }
.end { fill: var(--text); }
</style>
