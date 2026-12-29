<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import ConfirmDialog from '../components/ConfirmDialog.vue'
import LaneStrip from '../components/LaneStrip.vue'
import PageHead from '../components/PageHead.vue'
import RouteMap from '../components/RouteMap.vue'
import { clock, dateLong, distance, num, pace, parseNum, PHASE, UNIT } from '../core/format'
import { LAST_WEEK } from '../core/plan'
import { cadence, stride } from '../core/steps'
import { volume } from '../core/strength'
import type { SegmentResult, Session } from '../core/types'
import { useStore } from '../data/store'

const route = useRoute()
const router = useRouter()
const { sessions, settings, saveSession, saveSettings, removeSession, loading } = useStore()

const session = computed(() => sessions.value.find((s) => s.id === route.params.id))
const isNew = route.query.nuevo === '1'
const patch = (p: Partial<Session>) => saveSession({ ...session.value!, ...p })

const allDone = computed(() => session.value?.segments?.every((s) => s.done))
const phaseSec = (kinds: string[]) => session.value?.segments?.filter((s) => kinds.includes(s.kind)).reduce((n, s) => n + s.actual, 0) ?? 0
const showDistances = computed(() => session.value?.distanceSource === 'gps')

const stepInfo = (s: SegmentResult) => {
  const c = cadence(s.steps ?? 0, s.actual)
  const z = stride(s.distance, s.steps ?? 0)
  return [c && `${c} pasos/min`, z && `${num(z)} m`].filter(Boolean).join(', ')
}

const askWeek = computed(() => isNew && session.value?.planId === 'run' && session.value.week === settings.value.runWeek && session.value.week < LAST_WEEK)
const weekAnswer = ref('')
function advanceWeek() {
  const next = settings.value.runWeek + 1
  saveSettings({ runWeek: next })
  weekAnswer.value = `Listo: el próximo sábado te toca la semana ${next}.`
}

const kmError = ref('')
function saveKm(e: Event) {
  const raw = (e.target as HTMLInputElement).value
  const n = parseNum(raw)
  if (raw.trim() && (n === null || n > 500)) { kmError.value = 'Escribe los kilómetros con números, por ejemplo 3,2.'; return }
  kmError.value = ''
  const { distance: _d, distanceSource: _s, ...rest } = session.value!
  saveSession(n ? { ...rest, distance: Math.round(n * 1000), distanceSource: 'manual' } : rest)
}

const FEEL = ['Muy fácil', 'Fácil', 'Bien', 'Dura', 'Al límite']
const dialog = ref<InstanceType<typeof ConfirmDialog>>()
function remove() {
  removeSession(session.value!.id)
  void router.replace('/progreso?ver=historial')
}
</script>

<template>
  <main v-if="session" class="page">
    <PageHead :title="isNew ? 'Entrenamiento guardado' : session.name">
      <p class="muted">{{ isNew ? `${session.name}, ` : '' }}{{ dateLong(session.startedAt) }}</p>
    </PageHead>

    <template v-if="session.kind === 'intervals'">
      <section class="group">
        <dl class="figures">
          <div v-if="session.distance"><dt>Distancia</dt><dd>{{ distance(session.distance) }}</dd></div>
          <div><dt>Tiempo activo</dt><dd>{{ clock(session.activeSec) }}</dd></div>
          <div v-if="session.distance && pace(session.distance, session.activeSec)"><dt>Ritmo medio</dt><dd>{{ pace(session.distance, session.activeSec) }}</dd></div>
          <div v-if="session.steps"><dt>Pasos</dt><dd>{{ num(session.steps) }}</dd></div>
          <div v-if="session.steps && session.distance && stride(session.distance, session.steps)"><dt>Zancada media</dt><dd>{{ num(stride(session.distance, session.steps)!) }} m</dd></div>
          <div><dt>Trotando</dt><dd>{{ clock(phaseSec(['easy', 'fast'])) }}</dd></div>
          <div><dt>Caminando</dt><dd>{{ clock(phaseSec(['walk', 'warm', 'cool'])) }}</dd></div>
        </dl>
        <LaneStrip :segments="session.segments!" />
      </section>

      <section v-if="askWeek" class="note stack">
        <template v-if="!weekAnswer">
          <h2>¿Completaste la semana {{ session.week }} con comodidad?</h2>
          <p>{{ allDone ? 'Hiciste todos los tramos.' : 'Quedaron tramos incompletos; el plan sugiere repetir antes de avanzar.' }}</p>
          <button class="btn outline" @click="advanceWeek">Pasar a la semana {{ session.week! + 1 }}</button>
          <button class="btn outline" @click="weekAnswer = `El próximo sábado repites la semana ${session.week}.`">Repetir la semana {{ session.week }}</button>
        </template>
        <p v-else role="status">{{ weekAnswer }}</p>
      </section>

      <RouteMap v-if="showDistances" :segments="session.segments!" />

      <section class="stack">
        <h2>Tramo por tramo</h2>
        <table class="table">
          <thead><tr><th>Tramo</th><th>Tiempo</th><template v-if="showDistances"><th>Distancia</th><th>Ritmo</th></template></tr></thead>
          <tbody>
            <tr v-for="(s, i) in session.segments" :key="i" :data-phase="s.kind">
              <td><i class="swatch" />{{ PHASE[s.kind] }}{{ s.rep ? ` ${s.rep}` : '' }}<span v-if="!s.done" class="muted small part">Incompleto, de {{ clock(s.sec) }}</span><span v-if="stepInfo(s)" class="muted small part">{{ stepInfo(s) }}</span></td>
              <td>{{ clock(s.actual) }}</td>
              <template v-if="showDistances"><td>{{ distance(s.distance) }}</td><td>{{ pace(s.distance, s.actual)?.replace(' /km', '') ?? '–' }}</td></template>
            </tr>
          </tbody>
        </table>
        <p v-if="showDistances" class="muted small">Ritmo en minutos por kilómetro.<template v-if="session.steps"> La zancada es el largo medio de cada paso.</template></p>
      </section>

      <div v-if="!showDistances" class="field">
        <label for="km">Distancia total en km (opcional)</label>
        <input id="km" class="input" type="text" inputmode="decimal" autocomplete="off" :value="session.distance ? num(session.distance / 1000) : ''" :aria-invalid="Boolean(kmError)" aria-describedby="km-error" @change="saveKm" />
        <p v-if="kmError" id="km-error" class="error">{{ kmError }}</p>
      </div>
    </template>

    <template v-else>
      <dl class="figures">
        <div><dt>Duración</dt><dd>{{ clock(session.activeSec) }}</dd></div>
        <div v-if="volume(session.exercises!)"><dt>Carga movida</dt><dd>{{ num(volume(session.exercises!)) }} kg</dd></div>
      </dl>
      <section class="stack">
        <h2>Ejercicios</h2>
        <ul class="list">
          <li v-for="e in session.exercises" :key="e.id" class="exercise">
            <h3>{{ e.name }}</h3>
            <p class="num">{{ e.sets.map((s) => `${s.kg ? `${num(s.kg)} kg × ` : ''}${s.reps}${e.unit === 'reps' ? '' : ` ${UNIT[e.unit]}`}`).join(', ') }}</p>
          </li>
        </ul>
      </section>
    </template>

    <section class="group">
      <div class="stack">
        <span id="feel" class="legend">¿Cómo te sentiste?</span>
        <div class="choices" role="group" aria-labelledby="feel">
          <button v-for="(f, i) in FEEL" :key="f" :aria-pressed="session.feel === i + 1" @click="patch({ feel: i + 1 })">{{ f }}</button>
        </div>
      </div>
      <div class="field">
        <label for="notes">Notas (opcional)</label>
        <textarea id="notes" class="input" rows="3" :value="session.notes" placeholder="Técnica, molestias, clima" @change="patch({ notes: ($event.target as HTMLTextAreaElement).value })" />
      </div>
    </section>

    <div class="stack">
      <RouterLink v-if="isNew" class="btn primary" to="/">Listo</RouterLink>
      <button class="btn text warn" @click="dialog?.open()">Eliminar entrenamiento</button>
    </div>
    <ConfirmDialog ref="dialog" title="¿Eliminar este entrenamiento?" text="Se borra del historial y de tus gráficas. No se puede recuperar." action="Eliminar entrenamiento" cancel="Conservar" @confirm="remove" />
  </main>
  <main v-else class="page">
    <PageHead :title="loading ? 'Cargando…' : 'No encontramos este entrenamiento'" />
    <RouterLink v-if="!loading" class="btn primary" to="/progreso">Ver progreso</RouterLink>
  </main>
</template>

<style scoped>
.part { display: block; }
.exercise { padding-block: 12px; }
.choices button { font-size: 1rem; }
textarea { resize: vertical; }
</style>
