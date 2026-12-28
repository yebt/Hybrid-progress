<script setup lang="ts">
import { Minus, Plus } from '@lucide/vue'
import { ref, useId, watch } from 'vue'
import { clock, num, parseNum } from '../core/format'

const props = withDefaults(defineProps<{ label: string; step?: number; min?: number; max?: number; time?: boolean; unit?: string }>(), { step: 1, min: 0, max: 9999 })
const model = defineModel<number | null>({ required: true })
const id = useId()
const raw = ref('')
watch(model, (v) => { if (parseNum(raw.value) !== v) raw.value = v === null ? '' : num(v).replace('.', '') }, { immediate: true })

const clamp = (n: number) => Math.min(props.max, Math.max(props.min, Math.round(n * 100) / 100))

/** El paso crece con la duración: 15 s, 30 s y 1 min. */
function timeStep(v: number, dir: number) {
  const at = dir > 0 ? v : v - 1
  return at < 120 ? 15 : at < 600 ? 30 : 60
}
function bump(dir: 1 | -1) {
  const v = model.value ?? 0
  model.value = clamp(v + dir * (props.time ? timeStep(v, dir) : props.step))
}
function type(e: Event) {
  raw.value = (e.target as HTMLInputElement).value
  const n = parseNum(raw.value)
  if (n !== null) model.value = clamp(n)
  else if (!raw.value.trim()) model.value = null
}
function settle() {
  if (model.value === null && props.min > 0) model.value = props.min
  raw.value = model.value === null ? '' : num(model.value).replace('.', '')
}
</script>

<template>
  <div class="field" role="group" :aria-labelledby="id">
    <span :id="id">{{ label }}</span>
    <div class="stepper">
      <button type="button" :aria-label="`Menos: ${label}`" @click="bump(-1)"><Minus :size="22" /></button>
      <output v-if="time" class="num">{{ clock(model ?? 0) }}</output>
      <input
        v-else type="text" inputmode="decimal" autocomplete="off" placeholder="0" :value="raw" :aria-label="unit ? `${label} (${unit})` : label"
        @input="type" @blur="settle" @focus="($event.target as HTMLInputElement).select()"
      />
      <button type="button" :aria-label="`Más: ${label}`" @click="bump(1)"><Plus :size="22" /></button>
    </div>
  </div>
</template>

<style scoped>
.stepper { display: flex; background: var(--surface); border: 1.5px solid var(--control); border-radius: var(--radius); }
.stepper:focus-within { border-color: var(--text); }
button { width: 48px; height: 52px; flex: none; display: grid; place-items: center; }
button:active { background: var(--sunken); }
input, output { flex: 1; min-width: 0; width: 0; border: 0; background: none; text-align: center; font: 700 1.625rem/52px var(--display); outline: none; }
</style>
