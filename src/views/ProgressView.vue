<script setup lang="ts">
import { ChevronRight } from '@lucide/vue'
import { computed, reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import ConfirmDialog from '../components/ConfirmDialog.vue'
import LineChart from '../components/LineChart.vue'
import Stepper from '../components/Stepper.vue'
import { clock, dateDay, distance, num, weekStart } from '../core/format'
import { WEEK } from '../core/plan'
import { cadence, stride } from '../core/steps'
import { topKg } from '../core/strength'
import { useStore } from '../data/store'

const route = useRoute()
const router = useRouter()
const { sessions, checkins, saveCheckin, removeCheckin, removeSession, loading } = useStore()

const TABS = [['carrera', 'Carrera'], ['fuerza', 'Fuerza'], ['cuerpo', 'Cuerpo'], ['historial', 'Historial']] as const
const tab = computed(() => TABS.find(([k]) => k === route.query.ver)?.[0] ?? 'carrera')
const go = (ver: string) => router.replace({ query: { ver } })

const oldest = computed(() => [...sessions.value].reverse())
const runs = computed(() => oldest.value.filter((s) => s.kind === 'intervals' && s.planId !== 'z2'))
const jogMin = computed(() => runs.value.map((s) => ({
  t: s.startedAt, v: Math.round(s.segments!.filter((x) => x.kind === 'easy' || x.kind === 'fast').reduce((n, x) => n + x.actual, 0) / 6) / 10,
})))
const kms = computed(() => runs.value.filter((s) => s.distance).map((s) => ({ t: s.startedAt, v: Math.round(s.distance! / 10) / 100 })))
/** Cadencia y zancada solo de lo trotado: caminar las bajaría sin decir nada del progreso. */
const jogging = computed(() => runs.value.map((s) => {
  const jog = s.segments!.filter((x) => (x.kind === 'easy' || x.kind === 'fast') && x.steps)
  const sum = (f: (x: (typeof jog)[number]) => number) => jog.reduce((n, x) => n + f(x), 0)
  const steps = sum((x) => x.steps!)
  return { t: s.startedAt, cadence: cadence(steps, sum((x) => x.actual)), stride: stride(sum((x) => x.distance), steps) }
}))
const series = (k: 'cadence' | 'stride') => jogging.value.flatMap((x) => (x[k] ? [{ t: x.t, v: x[k] }] : []))
const weekSum = computed(() => {
  const list = sessions.value.filter((s) => s.startedAt >= weekStart(Date.now()))
  return { n: list.length, m: list.reduce((n, s) => n + (s.distance ?? 0), 0), sec: list.reduce((n, s) => n + s.activeSec, 0) }
})

const lifts = WEEK.flatMap((d) => d.exercises ?? []).filter((e) => e.step)
const trained = computed(() => lifts.filter((e) => oldest.value.some((s) => s.exercises?.some((x) => x.id === e.id && topKg(x) > 0))))
const chosen = ref('')
const liftId = computed(() => chosen.value || trained.value[0]?.id)
const lift = computed(() => oldest.value.flatMap((s) => {
  const log = s.exercises?.find((e) => e.id === liftId.value)
  return log && topKg(log) > 0 ? [{ t: s.startedAt, v: topKg(log) }] : []
}))

const weights = computed(() => [...checkins.value].reverse().filter((c) => c.weight).map((c) => ({ t: c.at, v: c.weight! })))
const form = reactive({
  weight: checkins.value[0]?.weight ?? null as number | null,
  waist: checkins.value[0]?.waist ?? null as number | null,
  sleep: null as number | null, energy: null as number | null, fatigue: null as number | null, pain: '',
})
const status = ref('')
function submit() {
  if (![form.weight, form.waist, form.sleep, form.energy, form.fatigue].some(Boolean) && !form.pain.trim()) {
    status.value = 'Anota al menos un dato antes de guardar.'
    return
  }
  saveCheckin({ id: crypto.randomUUID(), at: Date.now(), ...form, pain: form.pain.trim() })
  Object.assign(form, { sleep: null, energy: null, fatigue: null, pain: '' })
  status.value = 'Registro guardado.'
}
const undo = ref<(typeof checkins.value)[number]>()
function drop(c: (typeof checkins.value)[number]) { undo.value = c; removeCheckin(c.id) }
const selecting = ref(false)
const picked = ref<string[]>([])
const dialog = ref<InstanceType<typeof ConfirmDialog>>()
const deleted = ref('')
const count = (n: number) => (n === 1 ? '1 entrenamiento' : `${n} entrenamientos`)
const everything = computed(() => picked.value.length === sessions.value.length)
function select(on: boolean) {
  selecting.value = on
  picked.value = []
  deleted.value = ''
}
function removePicked() {
  const n = picked.value.length
  picked.value.forEach(removeSession)
  select(false)
  deleted.value = n === 1 ? 'Entrenamiento eliminado.' : `${count(n)} eliminados.`
}

const summary = (c: (typeof checkins.value)[number]) => [
  c.weight && `${num(c.weight)} kg`, c.waist && `cintura ${num(c.waist)} cm`, c.sleep && `${num(c.sleep)} h de sueño`,
  c.energy && `energía ${c.energy}/5`, c.fatigue && `fatiga ${c.fatigue}/5`, c.pain,
].filter(Boolean).join(', ')
</script>

<template>
  <main class="page tabbed">
    <header class="group">
      <h1>Progreso</h1>
      <div class="choices" role="group" aria-label="Sección">
        <button v-for="[k, label] in TABS" :key="k" :aria-pressed="tab === k" @click="go(k)">{{ label }}</button>
      </div>
    </header>

    <p v-if="loading" role="status" class="muted">Cargando tus registros…</p>

    <template v-else-if="tab === 'carrera'">
      <dl class="figures">
        <div><dt>Sesiones esta semana</dt><dd>{{ weekSum.n }}</dd></div>
        <div><dt>Distancia</dt><dd>{{ distance(weekSum.m) }}</dd></div>
        <div><dt>Tiempo activo</dt><dd>{{ clock(weekSum.sec) }}</dd></div>
      </dl>
      <LineChart v-if="jogMin.length" title="Minutos trotando por sesión" :points="jogMin" unit="min" zero />
      <LineChart v-if="kms.length" title="Distancia por sesión" :points="kms" unit="km" zero />
      <LineChart v-if="series('cadence').length" title="Cadencia al trotar" :points="series('cadence')" unit="pasos/min" />
      <LineChart v-if="series('stride').length" title="Zancada al trotar" :points="series('stride')" unit="m" />
      <div v-if="!jogMin.length" class="stack">
        <h2>Aquí verás crecer tus carreras</h2>
        <p class="muted">Con cada sesión de intervalos se suman los minutos trotados y la distancia.</p>
        <RouterLink class="btn primary" to="/intervalos">Elegir intervalos</RouterLink>
      </div>
    </template>

    <template v-else-if="tab === 'fuerza'">
      <template v-if="trained.length">
        <div class="field">
          <label for="lift">Ejercicio</label>
          <select id="lift" class="input" :value="liftId" @change="chosen = ($event.target as HTMLSelectElement).value">
            <option v-for="e in trained" :key="e.id" :value="e.id">{{ e.name }}</option>
          </select>
        </div>
        <LineChart v-if="lift.length" title="Peso máximo por sesión" :points="lift" unit="kg" />
      </template>
      <div v-else class="stack">
        <h2>Aún no hay pesos registrados</h2>
        <p class="muted">Al terminar una sesión de fuerza verás aquí el peso máximo de cada ejercicio.</p>
        <RouterLink class="btn primary" to="/fuerza/push">Abrir Push</RouterLink>
      </div>
    </template>

    <template v-else-if="tab === 'cuerpo'">
      <LineChart v-if="weights.length" title="Peso corporal" :points="weights" unit="kg" />
      <form class="group" @submit.prevent="submit">
        <div class="stack"><h2>Registro semanal</h2><p class="muted">Una vez por semana y en condiciones parecidas. Llena solo lo que quieras.</p></div>
        <div class="two">
          <Stepper v-model="form.weight" label="Peso (kg)" :step="0.5" />
          <Stepper v-model="form.waist" label="Cintura (cm)" :step="0.5" />
          <Stepper v-model="form.sleep" label="Sueño por noche (h)" :step="0.5" :max="24" />
        </div>
        <div v-for="[k, label, low, high] in ([['energy', 'Energía', 'baja', 'alta'], ['fatigue', 'Fatiga', 'baja', 'alta']] as const)" :key="k" class="stack">
          <span :id="k" class="legend">{{ label }}, de 1 ({{ low }}) a 5 ({{ high }})</span>
          <div class="choices" role="group" :aria-labelledby="k"><button v-for="n in 5" :key="n" type="button" :aria-pressed="form[k] === n" @click="form[k] = n">{{ n }}</button></div>
        </div>
        <div class="field"><label for="pain">Molestias (opcional)</label><input id="pain" v-model="form.pain" class="input" autocomplete="off" /></div>
        <button class="btn primary">Guardar registro</button>
        <p role="status">{{ status }}</p>
      </form>
      <section v-if="checkins.length || undo" class="stack">
        <h2>Registros anteriores</h2>
        <p v-if="undo" role="status" class="note row between">Registro eliminado <button class="btn text" @click="saveCheckin(undo); undo = undefined">Deshacer</button></p>
        <ul class="list">
          <li v-for="c in checkins" :key="c.id" class="row between checkin">
            <span><strong>{{ dateDay(c.at) }}</strong><br />{{ summary(c) }}</span>
            <button class="btn text" :aria-label="`Eliminar registro del ${dateDay(c.at)}`" @click="drop(c)">Eliminar</button>
          </li>
        </ul>
      </section>
    </template>

    <template v-else>
      <p v-if="deleted" role="status">{{ deleted }}</p>
      <div v-if="sessions.length" class="stack">
        <div class="row between">
          <button v-if="selecting" class="btn text" @click="picked = everything ? [] : sessions.map((s) => s.id)">{{ everything ? 'Quitar selección' : 'Seleccionar todos' }}</button>
          <button class="btn text" @click="select(!selecting)">{{ selecting ? 'Cancelar' : 'Seleccionar para eliminar' }}</button>
        </div>
        <ul class="list">
          <li v-for="s in sessions" :key="s.id">
            <label v-if="selecting" class="list-link">
              <input v-model="picked" type="checkbox" :value="s.id" />
              <span class="grow"><strong>{{ s.name }}</strong><span class="muted small">{{ dateDay(s.startedAt) }}</span></span>
              <span class="num end">{{ s.distance ? distance(s.distance) : clock(s.activeSec) }}</span>
            </label>
            <RouterLink v-else class="list-link" :to="`/sesion/${s.id}`">
              <span class="grow"><strong>{{ s.name }}</strong><span class="muted small">{{ dateDay(s.startedAt) }}</span></span>
              <span class="num end">{{ s.distance ? distance(s.distance) : clock(s.activeSec) }}</span>
              <ChevronRight :size="20" class="muted" aria-hidden="true" />
            </RouterLink>
          </li>
        </ul>
        <button v-if="selecting && picked.length" class="btn danger wide remove" @click="dialog?.open()">Eliminar {{ count(picked.length) }}</button>
        <ConfirmDialog ref="dialog" :title="`¿Eliminar ${count(picked.length)}?`" text="Se borra del historial, de tus gráficas y de la nube. No se puede recuperar." :action="`Eliminar ${count(picked.length)}`" cancel="Conservar" @confirm="removePicked" />
      </div>
      <div v-else class="stack">
        <h2>Tu historial empieza con la primera sesión</h2>
        <RouterLink class="btn primary" to="/">Ver la sesión de hoy</RouterLink>
      </div>
    </template>
  </main>
</template>

<style scoped>
.list-link input { width: 24px; height: 24px; flex: none; }
.remove { position: sticky; bottom: calc(var(--bottom) + var(--tabs) + 12px); }
.two { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 16px 12px; }
.checkin { padding-block: 12px; }
.checkin .btn { flex: none; }
</style>
