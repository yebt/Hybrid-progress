<script setup lang="ts">
import { Play } from '@lucide/vue'
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import LaneStrip from '../components/LaneStrip.vue'
import PageHead from '../components/PageHead.vue'
import Stepper from '../components/Stepper.vue'
import { clock, PHASE } from '../core/format'
import { buildSegments, totalSec } from '../core/intervals'
import { findPlan, LAST_WEEK, runGoal } from '../core/plan'
import { useStore } from '../data/store'
import { timer } from '../data/timer'
import { isNative, Workout } from '../platform/workout'

const id = String(useRoute().params.id)
const router = useRouter()
const { settings, saveSettings, loading } = useStore()

const plan = computed(() => findPlan(id, settings.value))
const segments = computed(() => (plan.value ? buildSegments(plan.value) : []))
const isRun = id === 'run'
const custom = computed(() => settings.value.plans.some((p) => p.id === id))
const week = computed({ get: () => settings.value.runWeek, set: (v) => saveSettings({ runWeek: v ?? 1 }) })

const gpsChoice = ref<boolean>()
const gps = computed({ get: () => gpsChoice.value ?? plan.value?.gps ?? false, set: (v) => { gpsChoice.value = v } })
const denied = ref(false)
const starting = ref(false)

async function start() {
  if (!plan.value || starting.value) return
  starting.value = true
  try {
    if (gps.value) {
      let { location } = await Workout.checkPermissions()
      if (location !== 'granted') ({ location } = await Workout.requestPermissions())
      if (location !== 'granted') { denied.value = true; gps.value = false; return }
    }
    await timer.begin({ ...plan.value, gps: gps.value }, isRun ? settings.value.runWeek : undefined)
    await router.replace('/entrenando')
  } finally {
    starting.value = false
  }
}
</script>

<template>
  <main class="page">
    <PageHead :title="plan?.name ?? (loading ? 'Cargando…' : 'No encontramos esta rutina')">
      <p v-if="isRun" class="muted">{{ runGoal(settings.runWeek) }}</p>
      <p v-if="id === 'z2'" class="muted">Debes poder hablar en frases completas. Si te falta el aire, baja la resistencia o la velocidad.</p>
    </PageHead>

    <template v-if="plan">
      <section class="group">
        <LaneStrip :segments="segments" />
        <dl class="figures">
          <div><dt>Duración</dt><dd>{{ clock(totalSec(segments)) }}</dd></div>
          <div v-if="plan.reps > 1"><dt>Vueltas</dt><dd>{{ plan.reps }}</dd></div>
        </dl>
        <ul class="list">
          <li v-if="plan.warm" class="row between line" data-phase="warm"><span><i class="swatch" />{{ PHASE.warm }}</span><span class="num">{{ clock(plan.warm) }}</span></li>
          <li v-for="(b, i) in plan.blocks" :key="i" class="row between line" :data-phase="b.kind"><span><i class="swatch" />{{ PHASE[b.kind] }}</span><span class="num">{{ clock(b.sec) }}{{ plan.reps > 1 ? ` × ${plan.reps}` : '' }}</span></li>
          <li v-if="plan.cool" class="row between line" data-phase="cool"><span><i class="swatch" />{{ PHASE.cool }}</span><span class="num">{{ clock(plan.cool) }}</span></li>
        </ul>
        <RouterLink v-if="custom" class="btn outline" :to="`/intervalos/${id}/editar`">Editar tiempos</RouterLink>
      </section>

      <Stepper v-if="isRun" v-model="week" label="Semana del plan (1 a 8)" :min="1" :max="LAST_WEEK" />

      <section class="stack">
        <label class="row switch">
          <input v-model="gps" type="checkbox" @change="denied = false" />
          <span><strong>Medir distancia con GPS</strong><br /><span class="muted small">Para correr al aire libre. En cinta, bici o elíptica anotas la distancia al terminar.</span></span>
        </label>
        <p v-if="denied" class="error" role="alert">No hay permiso de ubicación precisa. Actívalo en los ajustes {{ isNative ? 'de Android para esta app' : 'del navegador' }}, o empieza sin GPS y anota la distancia al final.</p>
        <p v-if="!isNative" class="note small">En el navegador, los avisos y el GPS se detienen con la pantalla apagada. En la app de Android siguen funcionando.</p>
      </section>

      <button class="btn primary wide go" :aria-busy="starting" @click="start"><Play :size="22" fill="currentColor" aria-hidden="true" /> Empezar</button>
    </template>
    <RouterLink v-else-if="!loading" class="btn primary" to="/intervalos">Ver rutinas</RouterLink>
  </main>
</template>

<style scoped>
.line { min-height: 48px; }
.switch { align-items: flex-start; min-height: 48px; }
.switch input { width: 24px; height: 24px; flex: none; margin-top: 2px; }
.go { position: sticky; bottom: calc(var(--bottom) + 16px); min-height: 64px; font-size: 1.5rem; }
</style>
