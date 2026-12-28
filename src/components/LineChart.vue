<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { dateShort, num } from '../core/format'

const props = defineProps<{ title: string; points: { t: number; v: number }[]; unit: string; zero?: boolean }>()

const H = 190
const PAD = { l: 38, r: 16, t: 26, b: 26 }
const box = ref<HTMLElement>()
const width = ref(335)
const active = ref<number | null>(null)
let ro: ResizeObserver | undefined
onMounted(() => {
  ro = new ResizeObserver(([e]) => { width.value = e!.contentRect.width })
  ro.observe(box.value!)
})
onBeforeUnmount(() => ro?.disconnect())

const scale = computed(() => {
  const vs = props.points.map((p) => p.v)
  let lo = props.zero ? 0 : Math.min(...vs)
  let hi = Math.max(...vs)
  if (hi === lo) { hi += 1; if (!props.zero) lo = Math.max(0, lo - 1) }
  const rough = (hi - lo) / 3
  const mag = 10 ** Math.floor(Math.log10(rough))
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= rough)!
  lo = Math.floor(lo / step) * step
  hi = Math.ceil(hi / step) * step
  const ticks: number[] = []
  for (let v = lo; v <= hi + step / 1e6; v += step) ticks.push(v)
  return { lo, hi, ticks }
})
const y = (v: number) => PAD.t + (1 - (v - scale.value.lo) / (scale.value.hi - scale.value.lo)) * (H - PAD.t - PAD.b)
const xy = computed(() => {
  const t0 = props.points[0]!.t
  const span = props.points.at(-1)!.t - t0 || 1
  const w = width.value - PAD.l - PAD.r
  return props.points.map((p) => ({ ...p, x: PAD.l + (props.points.length === 1 ? w / 2 : ((p.t - t0) / span) * w), y: y(p.v) }))
})
const path = computed(() => xy.value.map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(''))
const shown = computed(() => xy.value[active.value ?? xy.value.length - 1]!)

function point(e: PointerEvent) {
  const x = e.clientX - box.value!.getBoundingClientRect().left
  let best = 0
  xy.value.forEach((p, i) => { if (Math.abs(p.x - x) < Math.abs(xy.value[best]!.x - x)) best = i })
  active.value = best
}
function key(e: KeyboardEvent) {
  const d = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0
  if (!d) return
  e.preventDefault()
  active.value = Math.min(xy.value.length - 1, Math.max(0, (active.value ?? xy.value.length - 1) + d))
}
</script>

<template>
  <figure class="stack">
    <figcaption class="row between">
      <h3>{{ title }}</h3>
      <span class="readout" aria-live="polite"><strong>{{ num(shown.v) }} {{ unit }}</strong> <span class="muted small">{{ dateShort(shown.t) }}</span></span>
    </figcaption>
    <div
      ref="box" class="plot" tabindex="0" role="img" :aria-label="`${title}: ${points.length} registros. Último: ${num(points.at(-1)!.v)} ${unit}.`"
      @pointerdown="point" @pointermove="point" @pointerleave="active = null" @keydown="key" @blur="active = null"
    >
      <svg :width="width" :height="H" aria-hidden="true">
        <g v-for="t in scale.ticks" :key="t">
          <line :x1="PAD.l" :x2="width - PAD.r" :y1="y(t)" :y2="y(t)" stroke="var(--border)" />
          <text :x="PAD.l - 8" :y="y(t) + 4" text-anchor="end">{{ num(t) }}</text>
        </g>
        <line v-if="active !== null" :x1="shown.x" :x2="shown.x" :y1="PAD.t" :y2="H - PAD.b" stroke="var(--text-2)" />
        <path :d="path" fill="none" stroke="var(--phase-easy)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" />
        <circle v-for="(p, i) in xy" v-show="xy.length < 16 || i === xy.length - 1" :key="p.t" :cx="p.x" :cy="p.y" r="4" fill="var(--phase-easy)" stroke="var(--bg)" stroke-width="2" />
        <circle :cx="shown.x" :cy="shown.y" r="6" fill="var(--phase-easy)" stroke="var(--bg)" stroke-width="2" />
        <text :x="xy[0]!.x" :y="H - 6" :text-anchor="xy.length > 1 ? 'start' : 'middle'">{{ dateShort(xy[0]!.t) }}</text>
        <text v-if="xy.length > 1" :x="width - PAD.r" :y="H - 6" text-anchor="end">{{ dateShort(xy.at(-1)!.t) }}</text>
      </svg>
    </div>
    <details>
      <summary>Ver datos en tabla</summary>
      <table class="table">
        <thead><tr><th>Fecha</th><th>{{ unit }}</th></tr></thead>
        <tbody><tr v-for="p in [...points].reverse()" :key="p.t"><td>{{ dateShort(p.t) }}</td><td>{{ num(p.v) }}</td></tr></tbody>
      </table>
    </details>
  </figure>
</template>

<style scoped>
.plot { touch-action: pan-y; height: 190px; overflow: hidden; }
svg { display: block; }
text { font: 400 12px var(--body); fill: var(--text-2); font-variant-numeric: tabular-nums; }
.readout { text-align: end; white-space: nowrap; }
summary { min-height: 44px; display: flex; align-items: center; text-decoration: underline; text-underline-offset: 4px; font-size: 0.9375rem; cursor: pointer; }
</style>
