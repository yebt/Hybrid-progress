import { initializeApp } from 'firebase/app'
import { browserLocalPersistence, connectAuthEmulator, getAuth, indexedDBLocalPersistence } from 'firebase/auth'
import { connectFirestoreEmulator, initializeFirestore, persistentLocalCache } from 'firebase/firestore'
import type { App } from 'vue'
import { VueFire, VueFireAuthWithDependencies } from 'vuefire'
import { firebaseConfig, firebaseEnabled } from '../firebase-config'

const app = firebaseEnabled ? initializeApp(firebaseConfig) : null

// La caché persistente conserva lecturas y escrituras pendientes sin conexión.
export const db = app
  ? initializeFirestore(app, { localCache: persistentLocalCache(), ignoreUndefinedProperties: true })
  : null

export function installFirebase(vue: App) {
  if (!app || !db) return
  vue.use(VueFire, {
    firebaseApp: app,
    modules: [VueFireAuthWithDependencies({ dependencies: { persistence: [indexedDBLocalPersistence, browserLocalPersistence] } })],
  })
  if (import.meta.env.VITE_EMULATOR) {
    connectAuthEmulator(getAuth(app), 'http://127.0.0.1:9099', { disableWarnings: true })
    connectFirestoreEmulator(db, '127.0.0.1', 8080)
  }
}

export const auth = () => getAuth(app!)
