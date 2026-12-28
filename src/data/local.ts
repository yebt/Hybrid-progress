import { ref, watch, type Ref } from 'vue'

export function readLocal<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    return raw === null ? fallback : JSON.parse(raw)
  } catch {
    return fallback
  }
}

export function writeLocal(key: string, value: unknown) {
  if (value === null || value === undefined) localStorage.removeItem(key)
  else localStorage.setItem(key, JSON.stringify(value))
}

/** Ref que se guarda en localStorage con cada cambio. */
export function localRef<T>(key: string, fallback: T): Ref<T> {
  const r = ref(readLocal(key, fallback)) as Ref<T>
  watch(r, (v) => writeLocal(key, v), { deep: true, flush: 'sync' })
  return r
}
