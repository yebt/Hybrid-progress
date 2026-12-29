<script setup lang="ts">
import { ref } from 'vue'
import { TONES } from '../core/cues'
import AccountForm from '../components/AccountForm.vue'
import PermissionList from '../components/PermissionList.vue'
import { applySettings } from '../core/cues'
import { useStore } from '../data/store'
import { timer } from '../data/timer'
import { APP_VERSION, findUpdate, LATEST_APK } from '../data/updates'
import { firebaseEnabled } from '../firebase-config'
import { isNative, scheduleCues, Workout } from '../platform/workout'

const { settings, saveSettings } = useStore()
const { state, rest } = timer

const TOGGLES = [
  ['sound', 'Tonos', 'Alarma distinta para suave, rápido y caminata, con conteo 3, 2, 1.'],
  ['voice', 'Voz', 'Dice qué tramo empieza, cuánto dura y en qué vuelta vas.'],
  ['vibrate', 'Vibración', 'Útil con el teléfono en el brazo o el bolsillo.'],
] as const

const LEVELS = [['low', 'Bajo'], ['medium', 'Medio'], ['high', 'Alto']] as const

const update = ref<string | null>(null)
const updateStatus = ref('')
async function check() {
  updateStatus.value = 'Buscando versiones nuevas…'
  try {
    update.value = await findUpdate()
    updateStatus.value = update.value ? `Hay una versión nueva: ${update.value}.` : 'Tienes la última versión.'
  } catch {
    updateStatus.value = 'No se pudo comprobar si hay una versión nueva. Revisa tu conexión.'
  }
}
void check()

async function test() {
  await Workout.start({ gps: false, steps: false, title: 'Prueba de sonido', autoStopMs: 6000, resetPoints: false })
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
      <div class="field">
        <label for="name">Nombre</label>
        <input id="name" class="input" autocomplete="given-name" maxlength="40" :value="settings.name" @change="saveSettings({ name: ($event.target as HTMLInputElement).value.trim() })" />
      </div>
      <AccountForm v-if="firebaseEnabled" />
      <p v-else class="note">Tus entrenamientos están guardados solo en este teléfono. Si desinstalas la app, se pierden. Para tener copia en la nube falta conectar Firebase.</p>
    </section>

    <section v-if="isNative" class="stack">
      <h2>Permisos</h2>
      <PermissionList battery />
    </section>

    <section class="stack">
      <h2>Avisos</h2>
      <label v-for="[k, label, help] in TOGGLES" :key="k" class="row toggle">
        <input type="checkbox" :checked="settings[k]" @change="saveSettings({ [k]: ($event.target as HTMLInputElement).checked })" />
        <span><strong>{{ label }}</strong><br /><span class="muted small">{{ help }}</span></span>
      </label>
      <div v-if="settings.sound" class="stack level">
        <span id="level" class="legend">Volumen de los tonos frente a la voz</span>
        <div class="choices" role="group" aria-labelledby="level">
          <button v-for="[k, label] in LEVELS" :key="k" :aria-pressed="settings.toneLevel === k" @click="saveSettings({ toneLevel: k })">{{ label }}</button>
        </div>
      </div>
      <button v-if="!state && !rest" class="btn outline" @click="test">Probar avisos</button>
      <p class="muted small">Suenan con el volumen multimedia y bajan tu música mientras hablan.</p>
    </section>

    <section class="stack">
      <h2>Versión</h2>
      <p>Hybrid Progress <strong class="num">{{ APP_VERSION }}</strong></p>
      <p class="muted" role="status">{{ updateStatus }}</p>
      <template v-if="update">
        <a class="btn primary" :href="LATEST_APK" target="_blank" rel="noopener">Descargar {{ update }}</a>
        <p class="muted small">Ábrela al terminar la descarga: se instala encima y conserva tus datos.</p>
      </template>
      <button v-else class="btn outline" @click="check">Buscar actualización</button>
    </section>
  </main>
</template>

<style scoped>
.level { gap: 6px; }
.toggle { align-items: flex-start; min-height: 48px; padding-block: 6px; }
.toggle input { width: 24px; height: 24px; flex: none; margin-top: 2px; }
</style>
