<script setup lang="ts">
import { FirebaseError } from 'firebase/app'
import { createUserWithEmailAndPassword, sendPasswordResetEmail, signInWithEmailAndPassword, signOut } from 'firebase/auth'
import { ref } from 'vue'
import { auth } from '../data/firebase'
import { useStore } from '../data/store'

const { user, authReady, sessions } = useStore()
const props = defineProps<{ create?: boolean; bare?: boolean }>()
const creating = ref(props.create)
const email = ref('')
const password = ref('')
const show = ref(false)
const busy = ref(false)
const error = ref('')
const info = ref('')

const MISMATCH = 'El correo o la contraseña no coinciden. Revísalos o crea una cuenta nueva.'
const MESSAGES: Record<string, string> = {
  'auth/invalid-credential': MISMATCH,
  'auth/wrong-password': MISMATCH,
  'auth/user-not-found': MISMATCH,
  'auth/invalid-email': 'Ese correo no parece completo. Ejemplo: nombre@correo.com.',
  'auth/email-already-in-use': 'No se pudo crear la cuenta con ese correo. Si ya es tuyo, entra con tu contraseña.',
  'auth/weak-password': 'Esa contraseña es muy corta. Usa al menos 8 caracteres.',
  'auth/network-request-failed': 'No hay conexión. Tus datos siguen en el teléfono; intenta de nuevo con internet.',
  'auth/too-many-requests': 'Hubo demasiados intentos. Espera unos minutos antes de probar otra vez.',
  'auth/operation-not-allowed': 'Falta activar “Correo electrónico/contraseña” en Firebase, sección Authentication.',
  'auth/configuration-not-found': 'Falta activar Authentication en el proyecto de Firebase.',
}

async function attempt(fn: () => Promise<unknown>) {
  if (busy.value) return
  busy.value = true
  error.value = info.value = ''
  try {
    await fn()
  } catch (e) {
    console.error(e)
    const code = e instanceof FirebaseError ? e.code : ''
    error.value = MESSAGES[code] ?? `No se pudo completar (${code || 'error desconocido'}). Intenta de nuevo.`
  } finally {
    busy.value = false
  }
}

const submit = () => {
  if (!email.value.trim() || !password.value) { info.value = ''; error.value = 'Escribe tu correo y tu contraseña.'; return }
  if (creating.value && password.value.length < 8) { error.value = MESSAGES['auth/weak-password']!; return }
  void attempt(() => (creating.value ? createUserWithEmailAndPassword : signInWithEmailAndPassword)(auth(), email.value.trim(), password.value))
}
const reset = () => {
  if (!email.value.trim()) { error.value = 'Escribe tu correo arriba y te enviamos el enlace.'; return }
  void attempt(async () => {
    await sendPasswordResetEmail(auth(), email.value.trim())
    info.value = 'Si ese correo tiene cuenta, recibirás un enlace para cambiar la contraseña.'
  })
}
</script>

<template>
  <p v-if="!authReady" class="muted" role="status">Comprobando tu sesión…</p>
  <div v-else-if="user" class="stack">
    <p>Sesión iniciada como <strong>{{ user.email }}</strong>. Lo que registres sin conexión se sube cuando vuelva internet.</p>
    <button class="btn outline" :aria-busy="busy" @click="attempt(() => signOut(auth()))">Cerrar sesión</button>
  </div>
  <form v-else class="group" novalidate @submit.prevent="submit">
    <p v-if="!bare || sessions.length"><template v-if="!bare">{{ creating ? 'Crea una cuenta' : 'Entra' }} para guardar tu progreso en la nube. </template><template v-if="sessions.length">{{ sessions.length === 1 ? 'El entrenamiento guardado en este teléfono se sube' : `Los ${sessions.length} entrenamientos de este teléfono se suben` }} al entrar.</template></p>
    <div class="field"><label for="email">Correo</label><input id="email" v-model="email" class="input" type="email" autocomplete="email" autocapitalize="off" spellcheck="false" /></div>
    <div class="field">
      <label for="password">Contraseña{{ creating ? ' (mínimo 8 caracteres)' : '' }}</label>
      <input id="password" v-model="password" class="input" :type="show ? 'text' : 'password'" :autocomplete="creating ? 'new-password' : 'current-password'" autocapitalize="off" spellcheck="false" />
      <label class="row show"><input v-model="show" type="checkbox" /> Mostrar contraseña</label>
    </div>
    <p v-if="error" class="error" role="alert">{{ error }}</p>
    <p v-if="info" role="status">{{ info }}</p>
    <button class="btn primary" :aria-busy="busy">{{ creating ? 'Crear cuenta' : 'Entrar' }}</button>
    <div class="row between">
      <button type="button" class="btn text" @click="creating = !creating; error = ''">{{ creating ? 'Ya tengo cuenta' : 'Crear cuenta' }}</button>
      <button v-if="!creating" type="button" class="btn text" @click="reset">Olvidé mi contraseña</button>
    </div>
  </form>
</template>

<style scoped>
.show { min-height: 44px; font-weight: 400; }
.show input { width: 22px; height: 22px; }
</style>
