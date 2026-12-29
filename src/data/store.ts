import { collection, deleteDoc, doc, getDoc, setDoc, writeBatch, type DocumentReference } from 'firebase/firestore'
import { computed, effectScope, ref, toRaw, watch, type Ref } from 'vue'
import { useCollection, useCurrentUser, useDocument, useIsCurrentUserLoaded } from 'vuefire'
import { DEFAULT_SETTINGS } from '../core/plan'
import type { Checkin, Session, Settings } from '../core/types'
import { firebaseEnabled } from '../firebase-config'
import { db } from './firebase'
import { localRef } from './local'

type Name = 'sessions' | 'checkins'

function createStore() {
  const local = {
    sessions: localRef<Session[]>('hp.sessions', []),
    checkins: localRef<Checkin[]>('hp.checkins', []),
    settings: localRef<Partial<Settings>>('hp.settings', {}),
  }
  const user = firebaseEnabled ? useCurrentUser() : ref(null)
  const authReady = firebaseEnabled ? useIsCurrentUserLoaded() : ref(true)
  const error = ref('')

  const colRef = (name: Name) => collection(db!, 'users', user.value!.uid, name)
  const settingsRef = () => doc(db!, 'users', user.value!.uid, 'config', 'settings')

  // VueFire exige una app de Firebase incluso para consultas nulas.
  const none = <T>(value: T) => ({ data: ref(value) as Ref<T>, pending: ref(false), error: ref<Error>() })
  const remote = {
    sessions: firebaseEnabled ? useCollection<Session>(() => (user.value ? colRef('sessions') : null)) : none<Session[]>([]),
    checkins: firebaseEnabled ? useCollection<Checkin>(() => (user.value ? colRef('checkins') : null)) : none<Checkin[]>([]),
    settings: firebaseEnabled ? useDocument<Partial<Settings>>(() => (user.value ? settingsRef() : null)) : none<Partial<Settings> | null>(null),
  }

  const pick = <T>(cloud: Ref<T[]>, own: Ref<T[]>) => computed(() => (user.value ? cloud.value : own.value))
  const allSessions = pick(remote.sessions.data as Ref<Session[]>, local.sessions)
  const allCheckins = pick(remote.checkins.data as Ref<Checkin[]>, local.checkins)

  const sessions = computed(() => [...allSessions.value].sort((a, b) => b.startedAt - a.startedAt))
  const checkins = computed(() => [...allCheckins.value].sort((a, b) => b.at - a.at))
  const settings = computed<Settings>(() => ({
    ...DEFAULT_SETTINGS,
    ...(user.value ? remote.settings.data.value ?? {} : local.settings.value),
  }))
  const loading = computed(() =>
    !authReady.value || Boolean(user.value && (remote.sessions.pending.value || remote.settings.pending.value)))

  watch([remote.sessions.error, remote.checkins.error, remote.settings.error], (errors) => {
    if (user.value && errors.some(Boolean)) error.value = 'No se pudieron leer tus datos de la nube. Revisa que las reglas de Firestore estén publicadas.'
  })

  // La promesa solo se resuelve al llegar al servidor; sin conexión queda en cola.
  const queued = (p: Promise<unknown>) => {
    p.then(() => { error.value = '' }, (e) => {
      console.error(e)
      error.value = 'La nube rechazó el último guardado. Revisa las reglas de Firestore y tu sesión.'
    })
  }

  function save<T extends { id: string }>(name: Name, own: Ref<T[]>, item: T) {
    const plain = JSON.parse(JSON.stringify(item)) as T
    if (user.value) queued(setDoc(doc(colRef(name), item.id), plain))
    else own.value = [...own.value.filter((x) => x.id !== item.id), plain]
  }

  function remove<T extends { id: string }>(name: Name, own: Ref<T[]>, id: string) {
    if (user.value) queued(deleteDoc(doc(colRef(name), id)))
    else own.value = own.value.filter((x) => x.id !== id)
  }

  function saveSettings(patch: Partial<Settings>) {
    const plain = JSON.parse(JSON.stringify(patch)) as Partial<Settings>
    if (user.value) queued(setDoc(settingsRef(), plain, { merge: true }))
    else local.settings.value = { ...local.settings.value, ...plain }
  }

  /** Al entrar por primera vez, lo registrado sin cuenta pasa a la nube y se borra del teléfono al confirmarse. */
  async function migrate() {
    const own = { sessions: toRaw(local.sessions.value), checkins: toRaw(local.checkins.value), settings: toRaw(local.settings.value) }
    const hasSettings = Object.keys(own.settings).length > 0
    if (!own.sessions.length && !own.checkins.length && !hasSettings) return
    try {
      const writes: [DocumentReference, object][] = [
        ...own.sessions.map((s): [DocumentReference, object] => [doc(colRef('sessions'), s.id), s]),
        ...own.checkins.map((c): [DocumentReference, object] => [doc(colRef('checkins'), c.id), c]),
      ]
      // En la nube manda lo que ya existe; lo local solo completa lo que falte.
      if (hasSettings) writes.push([settingsRef(), { ...own.settings, ...(await getDoc(settingsRef())).data() }])
      for (let i = 0; i < writes.length; i += 400) {
        const batch = writeBatch(db!)
        for (const [ref, data] of writes.slice(i, i + 400)) batch.set(ref, data)
        await batch.commit()
      }
      local.sessions.value = []
      local.checkins.value = []
      local.settings.value = {}
    } catch (e) {
      console.error(e)
      error.value = 'Lo registrado sin cuenta sigue en este teléfono: no se pudo subir. Se reintentará al abrir la app.'
    }
  }
  watch(user, (u) => { if (u) void migrate() }, { immediate: true })

  return {
    user, authReady, loading, error, sessions, checkins, settings,
    saveSession: (s: Session) => save('sessions', local.sessions, s),
    removeSession: (id: string) => remove('sessions', local.sessions, id),
    saveCheckin: (c: Checkin) => save('checkins', local.checkins, c),
    removeCheckin: (id: string) => remove('checkins', local.checkins, id),
    saveSettings,
  }
}

let store: ReturnType<typeof createStore> | undefined
export const useStore = () => (store ??= effectScope(true).run(createStore)!)
