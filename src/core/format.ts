import type { Phase, Unit } from './types'

export const PHASE: Record<Phase, string> = {
  warm: 'Calentamiento', easy: 'Suave', fast: 'Rápido', walk: 'Caminata', cool: 'Enfriamiento',
}

const nf = (digits: number) => new Intl.NumberFormat('es-CO', { maximumFractionDigits: digits })
const n0 = nf(0)
const n2 = nf(2)

export const num = (n: number) => n2.format(n)
export const km = (m: number) => n2.format(m / 1000)
export const distance = (m: number) => (m < 1000 ? `${n0.format(m)} m` : `${km(m)} km`)

export function clock(sec: number): string {
  const s = Math.max(0, Math.round(sec))
  const h = Math.floor(s / 3600)
  const mm = Math.floor((s % 3600) / 60)
  const ss = String(s % 60).padStart(2, '0')
  return h ? `${h}:${String(mm).padStart(2, '0')}:${ss}` : `${mm}:${ss}`
}

export function pace(m: number, sec: number): string | null {
  if (m < 20 || sec <= 0) return null
  const p = sec / (m / 1000)
  return p > 3600 ? null : `${clock(p)} /km`
}

export function spokenDuration(sec: number): string {
  const m = Math.floor(sec / 60)
  const s = sec % 60
  const parts: string[] = []
  if (m) parts.push(m === 1 ? '1 minuto' : `${m} minutos`)
  if (s) parts.push(`${s} segundos`)
  return parts.join(' y ')
}

export const UNIT: Record<Unit, string> = { reps: 'reps', s: 'seg', m: 'm' }
export const range = (min: number, max: number) => (min === max ? `${min}` : `${min}–${max}`)

const day = new Intl.DateTimeFormat('es-CO', { weekday: 'short', day: 'numeric', month: 'short' })
const long = new Intl.DateTimeFormat('es-CO', { weekday: 'long', day: 'numeric', month: 'long' })
const short = new Intl.DateTimeFormat('es-CO', { day: 'numeric', month: 'short' })
export const dateShort = (t: number) => short.format(t)
export const dateDay = (t: number) => day.format(t)
export const dateLong = (t: number) => long.format(t)

/** Lunes 00:00 de la semana de `t`. */
export function weekStart(t: number): number {
  const d = new Date(t)
  d.setHours(0, 0, 0, 0)
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7))
  return d.getTime()
}

/** Acepta "72,5" y "72.5". Devuelve null si no es un número válido. */
export function parseNum(raw: string): number | null {
  const n = Number(raw.trim().replace(',', '.'))
  return raw.trim() && Number.isFinite(n) && n >= 0 ? n : null
}
