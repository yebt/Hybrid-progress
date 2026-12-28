<script setup lang="ts">
import { ref } from 'vue'

defineProps<{ title: string; text: string; action: string; cancel: string }>()
const emit = defineEmits<{ confirm: [] }>()
const el = ref<HTMLDialogElement>()
defineExpose({ open: () => el.value?.showModal() })
</script>

<template>
  <dialog ref="el" role="alertdialog" aria-labelledby="dlg-title" aria-describedby="dlg-text">
    <h2 id="dlg-title">{{ title }}</h2>
    <p id="dlg-text">{{ text }}</p>
    <div class="stack">
      <button class="btn outline wide" autofocus @click="el?.close()">{{ cancel }}</button>
      <button class="btn danger wide" @click="el?.close(); emit('confirm')">{{ action }}</button>
    </div>
  </dialog>
</template>

<style scoped>
dialog {
  margin: auto auto calc(var(--bottom) + 16px); width: calc(100% - 32px); max-width: 420px;
  padding: 24px; border: 0; border-radius: var(--radius); background: var(--surface); color: var(--text);
}
dialog[open] { display: grid; gap: 16px; }
dialog::backdrop { background: rgb(12 24 17 / 0.55); }
@media (min-width: 640px) { dialog { margin: auto; } }
</style>
