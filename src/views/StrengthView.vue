<script setup lang="ts">
import { Check, Minus, Plus } from '@lucide/vue'
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import ConfirmDialog from '../components/ConfirmDialog.vue'
import PageHead from '../components/PageHead.vue'
import Stepper from '../components/Stepper.vue'
import { dateLong, num, range, UNIT } from '../core/format'
import { WEEK } from '../core/plan'
import { advise, lastLog, planSets } from '../core/strength'
import type { Exercise, ExerciseLog, SetLog } from '../core/types'
import { readLocal, writeLocal } from '../data/local'
import { useStore } from '../data/store'
import { timer } from '../data/timer'

interface Draft { startedAt: number | null; logs: ExerciseLog[] }

const id = String(useRoute().params.id)
const router = useRouter()
const { sessions, settings, loading, saveSession } = useStore()
const day = WEEK.find((d) => d.id === id && d.kind === 'strength')
if (!day) void router.replace('/')
const exercises = day?.exercises ?? []
const key = `hp.draft.${id}`
const setWord = day?.rounds ? 'Ronda' : 'Serie'

const last = computed(() => new Map(exercises.map((e) => [e.id, lastLog(sessions.value, e.id)])))
const fresh = (): Draft => ({
  startedAt: null,
  logs: exercises.map((e) => ({ id: e.id, name: e.name, unit: e.unit, min: e.min, max: e.max, sets: planSets(e, last.value.get(e.id)) })),
})

const saved = readLocal<Draft | null>(key, null)
const draft = ref<Draft>(saved ?? fresh())
// Los pesos anteriores pueden llegar de la nube después de abrir la pantalla.
watch(last, () => { if (!draft.value.startedAt) draft.value = fresh() })
watch(draft, (d) => { if (d.startedAt) writeLocal(key, d) }, { deep: true })

/** Próxima serie sin hacer. En las sesiones por rondas se recorre ronda por ronda. */
function nextUp(): [number, number] | null {
  const all = draft.value.logs.flatMap((l, e) => l.sets.map((s, i) => ({ e, i, s }))).filter((x) => !x.s.done)
  if (day?.rounds) all.sort((a, b) => a.i - b.i || a.e - b.e)
  return all[0] ? [all[0].e, all[0].i] : null
}
const active = ref<[number, number]>(nextUp() ?? [0, 0])

const doneCount = computed(() => draft.value.logs.reduce((n, l) => n + l.sets.filter((s) => s.done).length, 0))
const total = computed(() => draft.value.logs.reduce((n, l) => n + l.sets.length, 0))
const target = (e: Exercise) => `${e.sets} × ${range(e.min, e.max)} ${UNIT[e.unit]}`
const setText = (s: SetLog, e: Exercise) => `${s.kg ? `${num(s.kg)} kg × ` : ''}${s.reps}${s.kg && e.unit === 'reps' ? '' : ` ${UNIT[e.unit]}`}`

function pickExercise(e: number) {
  const i = draft.value.logs[e]!.sets.findIndex((s) => !s.done)
  active.value = [e, Math.max(0, i)]
}
function complete(e: number, i: number) {
  const log = draft.value.logs[e]!
  const set = log.sets[i]!
  draft.value.startedAt ??= Date.now()
  set.done = true
  // El peso que acabas de usar pasa a las series que faltan.
  for (const s of log.sets.slice(i + 1)) if (!s.done) s.kg = set.kg
  const next = nextUp()
  if (!next) { timer.endRest(); return }
  active.value = next
  const rest = exercises[e]!.rest
  if (rest) void timer.startRest(rest, `Sigue: ${exercises[next[0]]!.name}`)
}
function addSet(e: number) {
  const sets = draft.value.logs[e]!.sets
  const prev = sets.at(-1)!
  sets.push({ kg: prev.kg, reps: prev.reps, done: false })
  active.value = [e, sets.length - 1]
}
function removeSet(e: number) {
  const sets = draft.value.logs[e]!.sets
  sets.pop()
  if (active.value[0] === e) active.value = [e, Math.min(active.value[1], sets.length - 1)]
}
function finish() {
  const now = Date.now()
  const startedAt = draft.value.startedAt ?? now
  const session = {
    id: crypto.randomUUID(), kind: 'strength' as const, planId: id, name: day!.name, startedAt, endedAt: now,
    activeSec: Math.round((now - startedAt) / 1000),
    exercises: draft.value.logs.map((l) => ({ ...l, sets: l.sets.filter((s) => s.done) })).filter((l) => l.sets.length),
  }
  saveSession(session)
  writeLocal(key, null)
  timer.endRest()
  void router.replace({ name: 'session', params: { id: session.id }, query: { nuevo: '1' } })
}
const dialog = ref<InstanceType<typeof ConfirmDialog>>()
function discard() {
  writeLocal(key, null)
  timer.endRest()
  draft.value = fresh()
  active.value = [0, 0]
}
</script>

<template>
  <main v-if="day" class="page strength">
    <PageHead :title="day.name">
      <p class="muted">{{ day.focus }}</p>
      <p v-if="saved?.startedAt && doneCount" class="muted small">Sesión sin terminar, iniciada el {{ dateLong(saved.startedAt) }}.</p>
    </PageHead>

    <p v-if="settings.runWeek === 4 && !day.rounds" class="note">Semana 4: si notas fatiga acumulada, quita alrededor de un tercio de las series y no entrenes cerca del fallo.</p>
    <p v-if="loading" class="muted" role="status">Buscando tus pesos anteriores…</p>

    <ol class="list">
      <li v-for="(log, e) in draft.logs" :key="log.id">
        <h2 class="title">
          <button class="list-link" :aria-expanded="active[0] === e" @click="pickExercise(e)">
            <span class="grow">
              <strong>{{ log.name }}</strong>
              <span class="muted small">{{ target(exercises[e]!) }}</span>
            </span>
            <span class="num count" :class="{ full: log.sets.every((s) => s.done) }">
              <Check v-if="log.sets.every((s) => s.done)" :size="20" aria-hidden="true" />{{ log.sets.filter((s) => s.done).length }}/{{ log.sets.length }}
            </span>
          </button>
        </h2>

        <div v-if="active[0] === e" class="group open">
          <p class="small">{{ exercises[e]!.tip }} {{ advise(exercises[e]!, last.get(log.id)).text }}</p>
          <p v-if="last.get(log.id)" class="small muted">Última vez: {{ last.get(log.id)!.sets.filter((s) => s.done).map((s) => setText(s, exercises[e]!)).join(', ') }}</p>

          <div class="sets" role="group" :aria-label="`${setWord}s de ${log.name}`">
            <button v-for="(s, i) in log.sets" :key="i" class="set" :class="{ done: s.done }" :aria-pressed="active[1] === i" @click="active = [e, i]">
              <span class="row"><Check v-if="s.done" :size="16" aria-hidden="true" />{{ setWord }} {{ i + 1 }}</span>
              <strong class="num">{{ setText(s, exercises[e]!) }}</strong>
              <span v-if="s.done" class="sr">Hecha</span>
            </button>
          </div>

          <div class="edit">
            <Stepper v-if="exercises[e]!.step" :key="`kg${active}`" v-model="log.sets[active[1]]!.kg" label="Peso (kg)" :step="exercises[e]!.step" />
            <Stepper :key="`r${active}`" :model-value="log.sets[active[1]]!.reps" :label="log.unit === 'reps' ? 'Repeticiones' : log.unit === 's' ? 'Segundos' : 'Metros'" :step="log.unit === 'reps' ? 1 : 5" @update:model-value="log.sets[active[1]]!.reps = $event ?? 0" />
          </div>

          <button v-if="!log.sets[active[1]]!.done" class="btn primary wide" @click="complete(e, active[1])"><Check :size="22" aria-hidden="true" /> {{ setWord }} {{ active[1] + 1 }} hecha</button>
          <button v-else class="btn outline wide" @click="log.sets[active[1]]!.done = false">Desmarcar {{ setWord.toLowerCase() }} {{ active[1] + 1 }}</button>

          <div class="row between">
            <button class="btn text" @click="addSet(e)"><Plus :size="18" aria-hidden="true" /> Agregar {{ setWord.toLowerCase() }}</button>
            <button v-if="log.sets.length > 1 && !log.sets.at(-1)!.done" class="btn text" @click="removeSet(e)"><Minus :size="18" aria-hidden="true" /> Quitar la última</button>
          </div>
        </div>
      </li>
    </ol>

    <section class="stack">
      <p class="num" role="status">{{ doneCount }} de {{ total }} {{ setWord.toLowerCase() }}s hechas</p>
      <button v-if="doneCount" class="btn wide" :class="doneCount === total ? 'primary' : 'outline'" @click="finish">Terminar y guardar</button>
      <button v-if="doneCount" class="btn text warn" @click="dialog?.open()">Descartar sesión</button>
    </section>
    <ConfirmDialog ref="dialog" title="¿Descartar esta sesión?" :text="`Se borran las ${doneCount} ${setWord.toLowerCase()}s que marcaste.`" action="Descartar sesión" cancel="Seguir entrenando" @confirm="discard" />
  </main>
</template>

<style scoped>
.strength { padding-bottom: calc(var(--bottom) + 128px); }
.title { font: inherit; }
.count { display: flex; gap: 4px; align-items: center; color: var(--text-2); }
.count.full { color: var(--phase-easy); font-weight: 600; }
.open { padding-bottom: var(--group); }
.open > p + p { margin-top: -16px; }
.sets { display: grid; grid-template-columns: repeat(auto-fill, minmax(104px, 1fr)); gap: 8px; }
.set { display: grid; gap: 2px; padding: 8px 10px; min-height: 56px; text-align: start; font-size: 0.875rem; background: var(--sunken); border-radius: var(--radius-s); }
.set .row { gap: 4px; }
.set strong { font: 600 1.0625rem/1.2 var(--display); }
.set.done { background: #d6e8dc; }
.set[aria-pressed='true'] { box-shadow: inset 0 0 0 2px var(--text); }
.edit { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 12px; }
</style>
