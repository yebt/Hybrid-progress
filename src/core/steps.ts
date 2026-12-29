import type { Window } from './types'

/** Pasos dados mientras cada tramo estaba activo. */
export function stepsBySegment(steps: number[], windows: Window[], now: number): Record<number, number> {
  const out: Record<number, number> = {}
  for (const w of windows) {
    const n = steps.filter((t) => t >= w.from && t < (w.to ?? now)).length
    if (n) out[w.seg] = (out[w.seg] ?? 0) + n
  }
  return out
}

/** Pasos por minuto. Necesita unos segundos de muestra para ser estable. */
export const cadence = (steps: number, sec: number): number | null =>
  steps >= 10 && sec >= 10 ? Math.round((steps / sec) * 60) : null

/** Longitud media de cada paso en metros, como la muestran los relojes deportivos. */
export function stride(meters: number, steps: number): number | null {
  if (steps < 20 || meters < 20) return null
  const m = meters / steps
  return m > 0.2 && m < 2.5 ? Math.round(m * 100) / 100 : null
}
