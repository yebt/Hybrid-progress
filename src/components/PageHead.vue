<script setup lang="ts">
import { ArrowLeft } from '@lucide/vue'
import { useRouter } from 'vue-router'

defineProps<{ title: string }>()
const router = useRouter()
const back = () => (window.history.state?.back ? router.back() : router.replace('/'))
</script>

<template>
  <header class="head">
    <button class="icon-btn" aria-label="Volver" @click="back"><ArrowLeft :size="26" /></button>
    <h1>{{ title }}</h1>
    <slot />
  </header>
</template>

<style scoped>
.icon-btn { margin-inline-start: -12px; }
.head { display: grid; gap: 4px; justify-items: start; }
</style>
