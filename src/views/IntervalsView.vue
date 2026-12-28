<script setup lang="ts">
import { Plus } from '@lucide/vue'
import { computed } from 'vue'
import LaneStrip from '../components/LaneStrip.vue'
import { clock } from '../core/format'
import { buildSegments, totalSec } from '../core/intervals'
import { runPlan, ZONE2 } from '../core/plan'
import { useStore } from '../data/store'

const { settings } = useStore()
const own = computed(() => settings.value.plans.map((p) => ({ p, segs: buildSegments(p) })))
const official = computed(() => [runPlan(settings.value.runWeek), ZONE2].map((p) => ({ p, segs: buildSegments(p) })))
</script>

<template>
  <main class="page tabbed">
    <h1>Intervalos</h1>
    <section class="stack">
      <h2>Tus rutinas</h2>
      <p v-if="!own.length" class="muted">Aún no tienes rutinas. Crea una con tus propios tiempos de suave, rápido y caminata.</p>
      <ul class="list">
        <li v-for="{ p, segs } in own" :key="p.id">
          <RouterLink class="item" :to="`/intervalos/${p.id}`">
            <span class="row between"><strong>{{ p.name }}</strong><span class="num muted">{{ clock(totalSec(segs)) }}</span></span>
            <LaneStrip :segments="segs" />
          </RouterLink>
        </li>
      </ul>
      <RouterLink class="btn outline" to="/intervalos/nuevo/editar"><Plus :size="20" aria-hidden="true" /> Crear rutina</RouterLink>
    </section>
    <section class="stack">
      <h2>Del plan</h2>
      <ul class="list">
        <li v-for="{ p, segs } in official" :key="p.id">
          <RouterLink class="item" :to="`/intervalos/${p.id}`">
            <span class="row between"><strong>{{ p.name }}</strong><span class="num muted">{{ clock(totalSec(segs)) }}</span></span>
            <LaneStrip :segments="segs" />
          </RouterLink>
        </li>
      </ul>
    </section>
  </main>
</template>

<style scoped>
.item { display: grid; gap: 8px; padding-block: 16px; text-decoration: none; }
.item:active { background: var(--sunken); }
strong { font: 600 1.25rem/1.2 var(--display); }
</style>
