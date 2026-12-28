<script setup lang="ts">
import { Plus, Trash2 } from '@lucide/vue'
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import ConfirmDialog from '../components/ConfirmDialog.vue'
import LaneStrip from '../components/LaneStrip.vue'
import PageHead from '../components/PageHead.vue'
import Stepper from '../components/Stepper.vue'
import { clock, PHASE } from '../core/format'
import { buildSegments, totalSec } from '../core/intervals'
import type { IntervalPlan, Phase } from '../core/types'
import { useStore } from '../data/store'

const id = String(useRoute().params.id)
const router = useRouter()
const { settings, saveSettings } = useStore()
const existing = settings.value.plans.find((p) => p.id === id)

const plan = ref<IntervalPlan>(existing
  ? JSON.parse(JSON.stringify(existing))
  : { id: crypto.randomUUID(), name: '', warm: 300, blocks: [{ kind: 'easy', sec: 120 }, { kind: 'fast', sec: 60 }], reps: 6, cool: 300, gps: true })
const segments = computed(() => buildSegments(plan.value))
const kinds: Phase[] = ['easy', 'fast', 'walk']
const nameError = ref('')
const nameInput = ref<HTMLInputElement>()
const dialog = ref<InstanceType<typeof ConfirmDialog>>()

function save() {
  plan.value.name = plan.value.name.trim()
  if (!plan.value.name) {
    nameError.value = 'Escribe un nombre para reconocer la rutina.'
    nameInput.value?.focus()
    return
  }
  const plans = settings.value.plans
  saveSettings({ plans: existing ? plans.map((p) => (p.id === id ? plan.value : p)) : [...plans, plan.value] })
  if (existing) router.back()
  else void router.replace(`/intervalos/${plan.value.id}`)
}
function remove() {
  saveSettings({ plans: settings.value.plans.filter((p) => p.id !== id) })
  void router.replace('/intervalos')
}
</script>

<template>
  <main class="page">
    <PageHead :title="existing ? 'Editar rutina' : 'Nueva rutina'" />
    <form class="group" novalidate @submit.prevent="save">
      <div class="field">
        <label for="name">Nombre</label>
        <input id="name" ref="nameInput" v-model="plan.name" class="input" autocomplete="off" maxlength="40" :aria-invalid="Boolean(nameError)" aria-describedby="name-error" @input="nameError = ''" />
        <p v-if="nameError" id="name-error" class="error">{{ nameError }}</p>
      </div>

      <Stepper v-model="plan.warm" label="Calentamiento" time />

      <fieldset class="group">
        <legend><h2>Se repite {{ plan.reps }} {{ plan.reps === 1 ? 'vez' : 'veces' }}</h2></legend>
        <Stepper v-model="plan.reps" label="Vueltas" :min="1" :max="50" />
        <div v-for="(b, i) in plan.blocks" :key="i" class="stack block" :data-phase="b.kind">
          <div class="row">
            <div class="choices grow" role="group" :aria-label="`Ritmo del tramo ${i + 1}`">
              <button v-for="k in kinds" :key="k" type="button" :aria-pressed="b.kind === k" @click="b.kind = k">{{ PHASE[k] }}</button>
            </div>
            <button v-if="plan.blocks.length > 1" type="button" class="icon-btn" :aria-label="`Quitar tramo ${i + 1}`" @click="plan.blocks.splice(i, 1)"><Trash2 :size="22" /></button>
          </div>
          <Stepper v-model="b.sec" :label="`Tramo ${i + 1}`" time :min="15" />
        </div>
        <button v-if="plan.blocks.length < 8" type="button" class="btn outline" @click="plan.blocks.push({ kind: 'easy', sec: 60 })"><Plus :size="20" aria-hidden="true" /> Agregar tramo</button>
      </fieldset>

      <Stepper v-model="plan.cool" label="Enfriamiento" time />

      <div class="stack">
        <LaneStrip :segments="segments" />
        <p class="muted">{{ clock(totalSec(segments)) }} en total</p>
      </div>
      <button class="btn primary wide">Guardar rutina</button>
    </form>
    <button v-if="existing" class="btn text warn" @click="dialog?.open()">Eliminar rutina</button>
    <ConfirmDialog ref="dialog" :title="`¿Eliminar “${existing?.name}”?`" text="Los entrenamientos que ya hiciste con ella se conservan." action="Eliminar rutina" cancel="Conservar" @confirm="remove" />
  </main>
</template>

<style scoped>
fieldset { border: 0; padding: 0; min-width: 0; }
legend { padding: 0 0 var(--related); }
.grow { flex: 1; }
.block { padding-block-start: 16px; border-top: 6px solid var(--c); }
</style>
