<script setup lang="ts">
import { ArrowLeft } from '@lucide/vue'
import { computed, nextTick, ref, watch } from 'vue'
import AccountForm from '../components/AccountForm.vue'
import LaneStrip from '../components/LaneStrip.vue'
import PermissionList from '../components/PermissionList.vue'
import { buildSegments } from '../core/intervals'
import { DEFAULT_SETTINGS } from '../core/plan'
import { writeLocal } from '../data/local'
import { useStore } from '../data/store'
import { firebaseEnabled } from '../firebase-config'
import { isNative } from '../platform/workout'
import { router, SETUP_DONE } from '../router'

type Step = 'name' | 'account' | 'permissions'

const { user, settings, saveSettings } = useStore()
const steps: Step[] = ['name', ...(firebaseEnabled ? ['account' as const] : []), ...(isNative ? ['permissions' as const] : [])]
const step = ref<Step>('name')
const index = computed(() => steps.indexOf(step.value))
const name = ref(settings.value.name)
const existing = ref(false)
const heading = ref<HTMLElement>()
const list = ref<InstanceType<typeof PermissionList>>()
const asked = ref(false)
const asking = ref(false)

watch(() => settings.value.name, (n) => { name.value ||= n })
watch(step, async () => { await nextTick(); window.scrollTo(0, 0); heading.value?.focus() })
// Al crear la cuenta o entrar se sigue solo. Con sesión ya abierta, ese paso se salta.
watch(user, (u) => { if (u && step.value === 'account') next() })

function next() {
  let to = steps[index.value + 1]
  if (to === 'account' && user.value) to = steps[index.value + 2]
  if (to) { step.value = to; return }
  writeLocal(SETUP_DONE, true)
  void router.replace('/')
}
function back() {
  const to = steps[index.value - 1]
  step.value = to === 'account' && user.value ? 'name' : to ?? 'name'
}
function saveName() {
  if (name.value.trim()) saveSettings({ name: name.value.trim() })
  existing.value = false
  next()
}
function login() {
  existing.value = true
  step.value = 'account'
}
async function allow() {
  asking.value = true
  try {
    await list.value?.askAll()
  } finally {
    asking.value = false
    asked.value = true
  }
}
const allGranted = computed(() => list.value?.missing.length === 0)
</script>

<template>
  <main class="page setup">
    <header class="stack">
      <div class="row bar">
        <button v-if="index > 0" class="icon-btn" aria-label="Volver" @click="back"><ArrowLeft :size="26" /></button>
        <p v-if="steps.length > 1" class="muted small">Paso {{ index + 1 }} de {{ steps.length }}</p>
      </div>
      <h1 ref="heading" tabindex="-1">
        <template v-if="step === 'name'">¿Cómo te llamas?</template>
        <template v-else-if="step === 'account'">{{ existing ? 'Entra a tu cuenta' : 'Guarda tu progreso' }}</template>
        <template v-else>Permisos para medir</template>
      </h1>
    </header>

    <form v-if="step === 'name'" class="group" @submit.prevent="saveName">
      <LaneStrip :segments="buildSegments(DEFAULT_SETTINGS.plans[0]!)" />
      <p>Hybrid Progress lleva tus intervalos con avisos sonoros, tus pesos y tu avance semana a semana.</p>
      <div class="field">
        <label for="name">Nombre (opcional)</label>
        <input id="name" v-model="name" class="input" autocomplete="given-name" autocapitalize="words" maxlength="40" />
      </div>
      <button class="btn primary wide">Continuar</button>
      <button v-if="firebaseEnabled && !user" type="button" class="btn text" @click="login">Ya tengo cuenta</button>
    </form>

    <section v-else-if="step === 'account'" class="group">
      <p>Con una cuenta recuperas todo si cambias de teléfono o desinstalas la app. Sin ella, tus datos quedan solo aquí.</p>
      <AccountForm :key="String(existing)" :create="!existing" bare />
      <button class="btn text" @click="next">Seguir sin cuenta</button>
    </section>

    <section v-else class="group">
      <p>Android te preguntará por cada uno. Puedes entrenar sin ellos y cambiarlos después en Ajustes.</p>
      <PermissionList ref="list" />
      <button v-if="!asked && !allGranted" class="btn primary wide" :aria-busy="asking" @click="allow">Continuar</button>
      <button v-else class="btn primary wide" @click="next">Empezar</button>
    </section>
  </main>
</template>

<style scoped>
.setup { gap: var(--group); }
.bar { min-height: 48px; }
.icon-btn { margin-inline-start: -12px; }
h1:focus { outline: none; }
</style>
