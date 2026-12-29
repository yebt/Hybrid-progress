import { computed, ref, watch } from 'vue'
import { applySettings, buildCues, restCues, type Cue } from '../core/cues'
import { cleanTrack, distanceBySegment } from '../core/geo'
import * as I from '../core/intervals'
import { stepsBySegment } from '../core/steps'
import type { IntervalPlan, Point, TimerState } from '../core/types'
import { scheduleCues, Workout } from '../platform/workout'
import { router } from '../router'
import { localRef, readLocal, writeLocal } from './local'
import { useStore } from './store'

const POINTS = 'hp.points'
const STEPS = 'hp.steps'
const HEARTBEAT = 'hp.heartbeat'
const GRACE_MS = 10 * 60_000

const state = localRef<TimerState | null>('hp.timer', null)
const points = ref<Point[]>(readLocal(POINTS, []))
const steps = ref<number[]>(readLocal(STEPS, []))
const now = ref(Date.now())
const rest = ref<{ until: number; total: number; next: string } | null>(null)
let ticker: number | undefined
let lastBeat = 0

const track = computed(() => cleanTrack(points.value))
const distances = computed<Record<number, number>>(() =>
  state.value ? distanceBySegment(track.value, state.value.windows, now.value) : {})

const stepCounts = computed<Record<number, number>>(() =>
  state.value ? stepsBySegment(steps.value, state.value.windows, now.value) : {})

const settings = () => useStore().settings.value
const schedule = (cues: Cue[]) => scheduleCues(applySettings(cues, settings()))
const syncCues = () => state.value && schedule(buildCues(state.value, Date.now()))

async function pullPoints() {
  if (!state.value) return
  const fresh = await Workout.points({ since: points.value.at(-1)?.t ?? 0, stepsSince: steps.value.at(-1) ?? 0 })
  if (fresh.points.length) points.value = [...points.value, ...fresh.points]
  if (fresh.steps.length) steps.value = [...steps.value, ...fresh.steps]
}

function beat() {
  lastBeat = Date.now()
  writeLocal(HEARTBEAT, lastBeat)
  writeLocal(POINTS, points.value)
  writeLocal(STEPS, steps.value)
}

function tick() {
  now.value = Date.now()
  if (rest.value && now.value >= rest.value.until) rest.value = null
  const s = state.value
  if (s) {
    I.advance(s, now.value)
    if (s.finishedAt) void complete(6000)
    else if (now.value - lastBeat > 5000) { void pullPoints(); beat() }
    else if (Math.floor(now.value / 1000) !== Math.floor((now.value - 250) / 1000)) void pullPoints()
  }
  if (!state.value && !rest.value) { clearInterval(ticker); ticker = undefined }
}

const run = () => { ticker ??= window.setInterval(tick, 250); tick() }

let completing = false
async function complete(stopDelay: number) {
  if (completing || !state.value) return
  completing = true
  try {
    await pullPoints().catch(() => {})
    const session = I.toSession(state.value, points.value, steps.value)
    useStore().saveSession(session)
    clear(stopDelay)
    await router.replace({ name: 'session', params: { id: session.id }, query: { nuevo: '1' } })
  } finally {
    completing = false
  }
}

function clear(stopDelay = 0) {
  state.value = null
  points.value = []
  steps.value = []
  writeLocal(POINTS, null)
  writeLocal(STEPS, null)
  writeLocal(HEARTBEAT, null)
  void Workout.stop({ delayMs: stopDelay })
  void Workout.keepAwake({ on: false })
}

export const timer = {
  state, points, now, distances, stepCounts, rest,

  async begin(plan: IntervalPlan, week?: number) {
    rest.value = null
    points.value = []
    steps.value = []
    // Los tonos usan el audio desbloqueado por este mismo toque.
    await Workout.start({ gps: plan.gps, steps: true, title: plan.name, autoStopMs: GRACE_MS, resetPoints: true })
    void Workout.keepAwake({ on: true })
    state.value = I.createTimer(crypto.randomUUID(), JSON.parse(JSON.stringify(plan)), Date.now() + 3600, week)
    beat()
    await syncCues()
    run()
  },
  pause() {
    if (!state.value) return
    I.pause(state.value, Date.now())
    beat()
    void Workout.setCues({ cues: [] })
  },
  async resume() {
    if (!state.value) return
    await Workout.start({ gps: state.value.plan.gps, steps: true, title: state.value.plan.name, autoStopMs: GRACE_MS, resetPoints: false })
    void Workout.keepAwake({ on: true })
    I.resume(state.value, Date.now())
    await syncCues()
    run()
  },
  skip() {
    if (!state.value) return
    I.skip(state.value, Date.now())
    if (state.value.finishedAt) void complete(0)
    else void syncCues()
  },
  finish() {
    if (!state.value) return
    I.finish(state.value, Date.now())
    void complete(0)
  },
  discard: () => clear(),

  /** Tras reabrir la app: sigue si el servicio vive; si murió, queda en pausa en el último instante conocido. */
  async restore() {
    if (!state.value) return
    const { running } = await Workout.status()
    if (!running) I.pause(state.value, Math.max(readLocal(HEARTBEAT, 0), state.value.goAt))
    else void Workout.keepAwake({ on: true })
    run()
    if (state.value && !state.value.finishedAt) await router.replace({ name: 'timer' })
  },

  async startRest(sec: number, next: string) {
    if (state.value) return
    rest.value = { until: Date.now() + sec * 1000, total: sec, next }
    await Workout.start({ gps: false, steps: false, title: 'Descanso', autoStopMs: 6000, resetPoints: false })
    await syncRest()
    run()
  },
  extendRest(sec: number) {
    if (!rest.value) return
    rest.value = { ...rest.value, until: rest.value.until + sec * 1000, total: rest.value.total + sec }
    void syncRest()
  },
  endRest() {
    if (!rest.value) return
    rest.value = null
    void Workout.stop({ delayMs: 0 })
  },
}

async function syncRest() {
  if (!rest.value) return
  const at = Date.now()
  await schedule([
    { at, tones: [], title: 'Descanso', lengthMs: rest.value.until - at },
    ...restCues(rest.value.until, rest.value.next).filter((c) => c.at > at),
  ])
}

// Al volver a la app se pone al día de inmediato, sin esperar al reloj ralentizado del WebView.
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && ticker) { tick(); void pullPoints() }
})

watch(() => state.value?.finishedAt, (done) => { if (done) run() })
