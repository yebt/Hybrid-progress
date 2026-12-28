import type { FirebaseOptions } from 'firebase/app'

/**
 * Configuración web de Firebase. No es secreta: el acceso lo controlan firestore.rules.
 * Con `apiKey` vacío la app guarda todo solo en el teléfono.
 */
export const firebaseConfig: FirebaseOptions = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY ?? '',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN ?? '',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID ?? '',
  appId: import.meta.env.VITE_FIREBASE_APP_ID ?? '',
}

export const firebaseEnabled = Boolean(firebaseConfig.apiKey)
