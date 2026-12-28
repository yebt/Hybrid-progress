<script setup lang="ts">
import { computed } from 'vue'
import { clock } from '../core/format'
import { timer } from '../data/timer'

defineProps<{ raised?: boolean }>()
const { rest, now } = timer
const left = computed(() => Math.max(0, ((rest.value?.until ?? 0) - now.value) / 1000))
const share = computed(() => (rest.value ? left.value / rest.value.total : 0))
</script>

<template>
  <section v-if="rest" class="rest" :class="{ raised }" aria-label="Descanso">
    <div class="bar" :style="{ transform: `scaleX(${share})` }" />
    <div class="grow">
      <strong class="num" role="timer">{{ clock(Math.ceil(left)) }}</strong>
      <span>{{ rest.next }}</span>
    </div>
    <button @click="timer.extendRest(30)">+30 s</button>
    <button @click="timer.endRest()">Saltar</button>
  </section>
</template>

<style scoped>
.rest {
  position: fixed; inset: auto 0 0; z-index: 2; overflow: hidden;
  display: flex; align-items: center; gap: 8px;
  padding: 14px var(--gutter) calc(var(--bottom) + 12px);
  background: var(--primary); color: #fff;
}
.raised { bottom: calc(var(--bottom) + var(--tabs)); padding-bottom: 12px; }
.bar { position: absolute; inset: 0 0 auto; height: 5px; background: #8fc0f0; transform-origin: left; }
.grow { flex: 1; min-width: 0; display: grid; }
strong { font: 700 2.25rem/1 var(--display); }
span { font-size: 0.875rem; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
button { min-height: 48px; padding-inline: 14px; font: 600 1.125rem/1 var(--display); border-radius: var(--radius); box-shadow: inset 0 0 0 1.5px rgb(255 255 255 / 0.6); }
button:active { background: rgb(255 255 255 / 0.15); }
:focus-visible { outline-color: #fff; }
</style>
