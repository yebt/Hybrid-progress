<script setup lang="ts">
import { TONES } from '../core/cues'
import AccountForm from '../components/AccountForm.vue'
import { applySettings } from '../core/cues'
import { useStore } from '../data/store'
import { timer } from '../data/timer'
import { firebaseEnabled } from '../firebase-config'
import { scheduleCues, Workout } from '../platform/workout'

const { settings, saveSettings, sessions } = useStore()
const { state, rest } = timer

const TOGGLES = [
  ['sound', 'Tonos', 'Alarma distinta para suave, rápido y caminata, con conteo 3, 2, 1.'],
  ['voice', 'Voz', 'Dice qué tramo empieza, cuánto dura y en qué vuelta vas.'],
  ['vibrate', 'Vibración', 'Útil con el teléfono en el brazo o el bolsillo.'],
] as const

async function test() {
  await Workout.start({ gps: false, title: 'Prueba de sonido', autoStopMs: 6000, resetPoints: false })
  const at = Date.now() + 700
  await scheduleCues(applySettings([
    ...[0, 1, 2].map((i) => ({ at: at + i * 1000, tones: TONES.tick, text: String(3 - i) })),
    { at: at + 3000, tones: TONES.fast, text: 'Rápido, 1 minuto.', vibrate: [0, 150, 80, 500] },
  ], settings.value))
}
</script>

<template>
  <main class="page tabbed">
    <h1>Ajustes</h1>

    <section class="stack">
      <h2>Tus datos</h2>
      <AccountForm v-if="firebaseEnabled" />
      <p v-else class="note">Tus {{ sessions.length }} entrenamientos están guardados solo en este teléfono. Si desinstalas la app, se pierden. Para tener copia en la nube falta conectar Firebase.</p>
    </section>

    <section class="stack">
      <h2>Avisos</h2>
      <label v-for="[k, label, help] in TOGGLES" :key="k" class="row toggle">
        <input type="checkbox" :checked="settings[k]" @change="saveSettings({ [k]: ($event.target as HTMLInputElement).checked })" />
        <span><strong>{{ label }}</strong><br /><span class="muted small">{{ help }}</span></span>
      </label>
      <button v-if="!state && !rest" class="btn outline" @click="test">Probar avisos</button>
      <p class="muted small">Suenan con el volumen multimedia y bajan tu música mientras hablan.</p>
    </section>
  </main>
</template>

<style scoped>
.toggle { align-items: flex-start; min-height: 48px; padding-block: 6px; }
.toggle input { width: 24px; height: 24px; flex: none; margin-top: 2px; }
</style>
