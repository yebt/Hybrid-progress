<script setup lang="ts">
import { Check, ChevronRight } from '@lucide/vue'
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import LaneStrip from '../components/LaneStrip.vue'
import { clock, dateLong, range, UNIT, weekStart } from '../core/format'
import { buildSegments, totalSec } from '../core/intervals'
import { findPlan, WEEK, type Day } from '../core/plan'
import { useStore } from '../data/store'

const { sessions, settings, loading } = useStore()
const today = WEEK.find((d) => d.weekday === new Date().getDay())!
const link = (d: Day) => (d.kind === 'strength' ? `/fuerza/${d.id}` : `/intervalos/${d.id}`)

const doneThisWeek = computed(() => {
  const from = weekStart(Date.now())
  return new Map(sessions.value.filter((s) => s.startedAt >= from).map((s) => [s.planId, s.id]))
})
const plan = computed(() => (today.kind === 'intervals' ? findPlan(today.id, settings.value) : undefined))
const segments = computed(() => (plan.value ? buildSegments(plan.value) : []))
</script>

<template>
  <main class="page tabbed">
    <section class="group">
      <header class="stack head">
        <p class="muted date">{{ settings.name ? `Hola, ${settings.name}. Hoy es ` : '' }}{{ dateLong(Date.now()) }}</p>
        <h1>{{ today.name }}</h1>
        <p>{{ today.id === 'run' ? `Semana ${settings.runWeek} de 8` : today.focus }}</p>
      </header>

      <div v-if="loading" class="muted" role="status">Cargando tu progreso…</div>
      <template v-else-if="today.kind === 'intervals'">
        <LaneStrip :segments="segments" />
        <p class="muted">{{ clock(totalSec(segments)) }} en total</p>
      </template>
      <ul v-else-if="today.kind === 'strength'" class="exercises">
        <li v-for="e in today.exercises" :key="e.id">
          <span>{{ e.name }}</span>
          <span class="muted num">{{ e.sets }} × {{ range(e.min, e.max) }}{{ e.unit === 'reps' ? '' : ` ${UNIT[e.unit]}` }}</span>
        </li>
      </ul>
      <p v-else>Hoy no hay sesión. Si quieres registrar cómo va la semana, anota tu peso y recuperación.</p>

      <template v-if="!loading">
        <div v-if="doneThisWeek.has(today.id)" class="stack">
          <p class="row"><Check :size="22" aria-hidden="true" /> Ya la hiciste esta semana</p>
          <RouterLink class="btn primary" :to="`/sesion/${doneThisWeek.get(today.id)}`">Ver resultado</RouterLink>
          <RouterLink class="btn text" :to="link(today)">Hacerla de nuevo</RouterLink>
        </div>
        <RouterLink v-else-if="today.kind === 'rest'" class="btn primary" to="/progreso?ver=cuerpo">Anotar la semana</RouterLink>
        <RouterLink v-else class="btn primary" :to="link(today)">{{ today.kind === 'strength' ? 'Abrir sesión' : 'Preparar sesión' }}</RouterLink>
      </template>
    </section>

    <section class="stack">
      <h2>Esta semana</h2>
      <ol class="list">
        <li v-for="d in WEEK" :key="d.id">
          <component :is="d.kind === 'rest' ? 'div' : RouterLink" class="list-link" :to="d.kind === 'rest' ? undefined : link(d)" :aria-current="d === today ? 'date' : undefined">
            <span class="day" :class="{ today: d === today }">{{ d.day.slice(0, 3) }}</span>
            <span class="grow"><strong>{{ d.name }}</strong><span class="muted small">{{ d.focus }}</span></span>
            <span v-if="doneThisWeek.has(d.id)" class="done"><Check :size="20" aria-hidden="true" /><span class="sr">Hecha</span></span>
            <ChevronRight v-else-if="d.kind !== 'rest'" :size="20" class="muted" aria-hidden="true" />
          </component>
        </li>
      </ol>
    </section>
  </main>
</template>

<style scoped>
.head { gap: 4px; }
.date::first-letter { text-transform: uppercase; }
.exercises li { display: flex; justify-content: space-between; gap: 16px; padding-block: 6px; }
.exercises span:last-child { white-space: nowrap; }
.day { width: 44px; padding-block: 6px; text-align: center; font: 600 1.125rem/1 var(--display); color: var(--text-2); }
.day.today { background: var(--primary); color: #fff; border-radius: var(--radius-s); }
.done { color: var(--phase-easy); display: grid; }
</style>
