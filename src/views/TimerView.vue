<script setup lang="ts">
import { SystemBars, SystemBarsStyle } from '@capacitor/core'
import { Pause, Play, SkipForward, Square } from '@lucide/vue'
import { computed, onBeforeUnmount } from 'vue'
import LaneStrip from '../components/LaneStrip.vue'
import { clock, distance, num, pace, PHASE } from '../core/format'
import { cadence, stride } from '../core/steps'
import { currentSeg, segElapsed, segRemaining } from '../core/intervals'
import { timer } from '../data/timer'
import { isNative } from '../platform/workout'
import { router } from '../router'

const { state, now, points, distances, stepCounts } = timer

const view = computed(() => {
  const s = state.value
  if (!s) return null
  const i = currentSeg(s)
  const seg = s.segments[i]!
  const elapsed = segElapsed(s, i, now.value) / 1000
  const remaining = segRemaining(s, now.value) / 1000
  const rest = s.segments.slice(i + 1).reduce((n, x) => n + x.sec, 0)
  const meters = distances.value[i] ?? 0
  return {
    seg, i,
    countdown: elapsed < 0 ? Math.min(3, Math.ceil(-elapsed)) : 0,
    clock: clock(Math.ceil(Math.min(remaining, seg.sec))),
    left: clock(Math.ceil(Math.min(remaining, seg.sec) + rest)),
    progress: Math.min(1, Math.max(0, elapsed / seg.sec)),
    next: s.segments[i + 1],
    meters,
    pace: pace(meters, elapsed),
    cadence: cadence(stepCounts.value[i] ?? 0, elapsed),
    stride: stride(meters, stepCounts.value[i] ?? 0),
    total: Object.values(distances.value).reduce((a, b) => a + b, 0),
  }
})

const gpsText = computed(() => {
  const last = points.value.at(-1)
  if (!last || now.value - last.t > 15000) return 'Buscando señal GPS…'
  return last.acc > 30 ? 'Señal GPS débil' : ''
})

function cancel() {
  timer.discard()
  void router.replace('/')
}

if (!state.value) void router.replace('/')
if (isNative) void SystemBars.setStyle({ style: SystemBarsStyle.Dark })
onBeforeUnmount(() => { if (isNative) void SystemBars.setStyle({ style: SystemBarsStyle.Light }) })
</script>

<template>
  <main v-if="state && view" class="timer" :data-phase="view.seg.kind">
    <header class="row between">
      <span v-if="view.seg.rep && state.plan.reps > 1">Vuelta {{ view.seg.rep }} de {{ state.plan.reps }}</span>
      <span v-else>{{ state.plan.name }}</span>
      <span class="num">Faltan {{ view.left }}</span>
    </header>

    <section class="center">
      <h1 aria-live="assertive">{{ view.countdown ? 'Prepárate' : state.paused ? `${PHASE[view.seg.kind]}, en pausa` : PHASE[view.seg.kind] }}</h1>
      <p class="clock" role="timer">
        <span v-if="view.countdown" class="count">{{ view.countdown }}</span>
        <template v-else><span v-for="(c, i) in view.clock" :key="i" :class="{ colon: c === ':' }">{{ c }}</span></template>
      </p>
      <p class="next">{{ view.countdown ? `Empieza con ${PHASE[view.seg.kind].toLowerCase()}, ${clock(view.seg.sec)}` : view.next ? `Sigue: ${PHASE[view.next.kind].toLowerCase()}, ${clock(view.next.sec)}` : 'Último tramo' }}</p>
    </section>

    <section class="group">
      <dl v-if="state.plan.gps || view.cadence" class="metrics">
        <template v-if="state.plan.gps">
          <div><dt>Este tramo</dt><dd>{{ distance(view.meters) }}</dd></div>
          <div><dt>Ritmo</dt><dd>{{ view.pace ?? '–' }}</dd></div>
          <div><dt>Total</dt><dd>{{ distance(view.total) }}</dd></div>
        </template>
        <div v-if="view.cadence"><dt>Pasos/min</dt><dd>{{ view.cadence }}</dd></div>
        <div v-if="view.stride"><dt>Zancada</dt><dd>{{ num(view.stride) }} m</dd></div>
      </dl>
      <p v-if="state.plan.gps" class="gps" role="status">{{ gpsText }}</p>
      <LaneStrip :segments="state.segments" :current="view.i" :progress="view.progress" on-color />
    </section>

    <footer>
      <button v-if="view.countdown" class="big" @click="cancel">Cancelar</button>
      <template v-else-if="state.paused">
        <button class="big solid" @click="timer.resume()"><Play :size="26" fill="currentColor" aria-hidden="true" /> Continuar</button>
        <button class="big" @click="timer.finish()"><Square :size="22" fill="currentColor" aria-hidden="true" /> Terminar</button>
      </template>
      <template v-else>
        <button class="big solid" @click="timer.pause()"><Pause :size="26" fill="currentColor" aria-hidden="true" /> Pausar</button>
        <button class="big" @click="timer.skip()"><SkipForward :size="24" fill="currentColor" aria-hidden="true" /> Saltar tramo</button>
      </template>
    </footer>
  </main>
</template>

<style scoped>
.timer {
  min-height: 100svh; padding: calc(var(--top) + 20px) var(--gutter) calc(var(--bottom) + 20px);
  display: grid; grid-template-rows: auto 1fr auto auto; grid-template-columns: minmax(0, 1fr); gap: 20px;
  background: var(--c); color: #fff; transition: background-color 200ms var(--ease);
}
.timer > * { width: 100%; max-width: 640px; margin-inline: auto; }
header { font: 600 1.25rem/1.2 var(--display); align-items: flex-start; }
.center { display: grid; align-content: center; justify-items: center; text-align: center; gap: 4px; }
h1 { font-size: clamp(2.5rem, 13vw, 4.5rem); }
.clock { max-width: none; display: flex; font: 700 clamp(6rem, 46vw, 17rem)/0.9 var(--display); }
.clock span { width: 0.46em; }
.clock .colon { width: 0.24em; }
.next { font-size: 1.25rem; }
.metrics { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
.metrics dt { font-size: 0.9375rem; }
.metrics dd { margin: 0; font: 700 1.75rem/1.1 var(--display); white-space: nowrap; }
.gps { min-height: 1.5em; margin-block: -12px; font-weight: 600; }
footer { display: grid; grid-auto-flow: column; grid-auto-columns: 1fr; gap: 12px; }
.big {
  min-height: 72px; padding: 8px; display: flex; align-items: center; justify-content: center; gap: 8px;
  font: 600 1.375rem/1.05 var(--display); border-radius: var(--radius); box-shadow: inset 0 0 0 2px #fff;
}
.big.solid { background: #fff; color: var(--text); }
.big:active { transform: scale(0.97); }
:focus-visible { outline-color: #fff; outline-offset: 4px; }
@media (max-height: 560px) { .clock { font-size: 7rem; } }
</style>
