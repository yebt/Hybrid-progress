<script setup lang="ts">
import { BatteryCharging, Bell, Check, Footprints, MapPin } from '@lucide/vue'
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { Workout, type Permission, type Permissions } from '../platform/workout'

defineProps<{ battery?: boolean }>()

const ITEMS = [
  { id: 'location', icon: MapPin, title: 'Ubicación precisa', why: 'Mide la distancia y el ritmo de cada tramo. Solo se usa mientras entrenas; elige “Mientras se usa la app”.' },
  { id: 'steps', icon: Footprints, title: 'Actividad física', why: 'Lee el sensor de pasos para calcular tu cadencia y tu zancada.' },
  { id: 'notifications', icon: Bell, title: 'Notificaciones', why: 'Muestra el tramo actual y su cuenta con la pantalla bloqueada.' },
] as const

const perms = ref<Permissions>()
const batteryFree = ref(true)
const missing = computed(() => ITEMS.map((i) => i.id).filter((id) => perms.value && perms.value[id] !== 'granted'))

async function refresh() {
  perms.value = await Workout.checkPermissions()
  batteryFree.value = (await Workout.status()).batteryFree
}
async function ask(list: Permission[]) {
  if (list.length) perms.value = await Workout.requestPermissions({ permissions: list })
}
/** Si Android ya no vuelve a preguntar, la única vía son los ajustes de la app. */
const fix = (id: Permission) => (perms.value?.[id] === 'denied' ? Workout.openSettings({ page: 'app' }) : ask([id]))

const onVisible = () => { if (document.visibilityState === 'visible') void refresh() }
onMounted(() => { void refresh(); document.addEventListener('visibilitychange', onVisible) })
onBeforeUnmount(() => document.removeEventListener('visibilitychange', onVisible))
defineExpose({ missing, askAll: () => ask(missing.value) })
</script>

<template>
  <ul class="list">
    <li v-for="i in ITEMS" :key="i.id" class="item">
      <component :is="i.icon" :size="24" aria-hidden="true" />
      <div>
        <strong>{{ i.title }}</strong>
        <p class="muted small">{{ i.why }}</p>
        <p v-if="perms?.[i.id] === 'granted'" class="ok small"><Check :size="16" aria-hidden="true" /> Permitido</p>
        <button v-else-if="perms && perms[i.id] !== 'prompt'" class="btn text" @click="fix(i.id)">{{ perms[i.id] === 'denied' ? 'Activar en los ajustes' : 'Permitir' }}<span class="sr"> {{ i.title }}</span></button>
        <button v-else-if="perms && battery" class="btn text" @click="ask([i.id])">Permitir<span class="sr"> {{ i.title }}</span></button>
      </div>
    </li>
    <li v-if="battery" class="item">
      <BatteryCharging :size="24" aria-hidden="true" />
      <div>
        <strong>Batería sin restricciones</strong>
        <p class="muted small">Evita que el teléfono corte los avisos y el GPS con la pantalla apagada.</p>
        <p v-if="batteryFree" class="ok small"><Check :size="16" aria-hidden="true" /> Activada</p>
        <button v-else class="btn text" @click="Workout.openSettings({ page: 'app' })">Cambiar en los ajustes</button>
      </div>
    </li>
  </ul>
</template>

<style scoped>
.item { display: grid; grid-template-columns: 24px minmax(0, 1fr); gap: 14px; padding-block: 14px; }
.ok { display: flex; align-items: center; gap: 4px; color: var(--phase-easy); font-weight: 600; margin-top: 4px; }
</style>
