<script setup lang="ts">
import { App as Native } from '@capacitor/app'
import { CalendarDays, ChartLine, Settings2, Timer } from '@lucide/vue'
import { useRoute, useRouter } from 'vue-router'
import RestBar from './components/RestBar.vue'
import { useStore } from './data/store'
import { timer } from './data/timer'
import { isNative } from './platform/workout'

const store = useStore()
const route = useRoute()
const router = useRouter()
const { state, rest } = timer

const tabs = [
  { to: '/', label: 'Hoy', icon: CalendarDays },
  { to: '/intervalos', label: 'Intervalos', icon: Timer },
  { to: '/progreso', label: 'Progreso', icon: ChartLine },
  { to: '/ajustes', label: 'Ajustes', icon: Settings2 },
]

void router.isReady().then(() => timer.restore())

if (isNative) {
  void Native.addListener('backButton', ({ canGoBack }) => {
    // Durante un entrenamiento, Atrás solo minimiza: el servicio sigue corriendo.
    if (route.name === 'timer' || route.name === 'home' || route.name === 'setup' || !canGoBack) void Native.minimizeApp()
    else router.back()
  })
}
</script>

<template>
  <p v-if="store.error.value && route.name !== 'timer'" class="alert" role="alert">
    {{ store.error.value }}
    <button @click="store.error.value = ''">Cerrar</button>
  </p>

  <RouterView v-slot="{ Component }">
    <component :is="Component" :key="route.path" />
  </RouterView>

  <RouterLink v-if="state && route.name !== 'timer'" to="/entrenando" class="running" :class="{ raised: route.meta.tab }">
    Entrenamiento en curso <span>Volver</span>
  </RouterLink>
  <RestBar v-else-if="rest" :raised="Boolean(route.meta.tab)" />

  <nav v-if="route.meta.tab" class="tabs" aria-label="Principal">
    <RouterLink v-for="t in tabs" :key="t.to" :to="t.to">
      <component :is="t.icon" :size="24" aria-hidden="true" />
      {{ t.label }}
    </RouterLink>
  </nav>
</template>

<style scoped>
.alert {
  position: sticky; top: 0; z-index: 3;
  padding: calc(var(--top) + 12px) var(--gutter) 12px;
  background: var(--danger); color: #fff; max-width: none;
}
.alert button { min-height: 44px; text-decoration: underline; font-weight: 600; margin-inline-start: 8px; }
.tabs {
  position: fixed; inset: auto 0 0; z-index: 2;
  display: flex; justify-content: center;
  padding-bottom: var(--bottom);
  background: var(--surface); border-top: 1px solid var(--border);
}
.tabs a {
  flex: 1; max-width: 160px; height: var(--tabs);
  display: grid; place-content: center; justify-items: center; gap: 2px;
  text-decoration: none; font-size: 0.8125rem; color: var(--text-2);
}
.tabs a.router-link-exact-active { color: var(--text); font-weight: 600; box-shadow: inset 0 3px 0 var(--primary); }
.running {
  position: fixed; inset: auto 0 0; z-index: 2;
  display: flex; justify-content: space-between; align-items: center;
  min-height: 56px; padding: 12px var(--gutter) calc(var(--bottom) + 12px);
  background: var(--primary); color: #fff; font: 600 1.25rem/1 var(--display); text-decoration: none;
}
.running span { text-decoration: underline; text-underline-offset: 4px; }
.running.raised { bottom: calc(var(--bottom) + var(--tabs)); padding-bottom: 12px; }
</style>
