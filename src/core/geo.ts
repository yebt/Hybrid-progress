import type { Point, Window } from './types'

const MAX_ACCURACY = 30
const MAX_SPEED = 12
const MIN_STEP = 4
const rad = Math.PI / 180

export function haversine(a: Point, b: Point): number {
  const dLat = (b.lat - a.lat) * rad
  const dLng = (b.lng - a.lng) * rad
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2
  return 12742000 * Math.asin(Math.sqrt(h))
}

/** Descarta lecturas imprecisas, saltos imposibles y el temblor del GPS al estar quieto. */
export function cleanTrack(points: Point[]): Point[] {
  const out: Point[] = []
  for (const p of points) {
    if (p.acc > MAX_ACCURACY) continue
    const last = out.at(-1)
    if (!last) { out.push(p); continue }
    const dt = (p.t - last.t) / 1000
    const d = haversine(last, p)
    if (dt <= 0 || d < MIN_STEP || d / dt > MAX_SPEED) continue
    out.push(p)
  }
  return out
}

/** Reparte cada tramo del recorrido entre los segmentos según el tiempo que cae en cada uno. */
export function distanceBySegment(track: Point[], windows: Window[], now: number): Record<number, number> {
  const out: Record<number, number> = {}
  const gaps = windows.slice(1).map((w, i) => [windows[i]!.to ?? now, w.from] as const).filter(([from, to]) => to > from)
  for (let i = 1; i < track.length; i++) {
    const a = track[i - 1]!
    const b = track[i]!
    // Un tramo que cruza una pausa puede incluir un traslado que no es entrenamiento.
    if (gaps.some(([from, to]) => a.t < to && b.t > from)) continue
    const d = haversine(a, b)
    for (const w of windows) {
      const overlap = Math.min(b.t, w.to ?? now) - Math.max(a.t, w.from)
      if (overlap > 0) out[w.seg] = (out[w.seg] ?? 0) + (d * overlap) / (b.t - a.t)
    }
  }
  return out
}

export function routeBySegment(track: Point[], windows: Window[], now: number): Record<number, string> {
  const bySeg: Record<number, Point[]> = {}
  for (const w of windows) {
    const inside = track.filter((p) => p.t >= w.from && p.t <= (w.to ?? now))
    if (inside.length) (bySeg[w.seg] ??= []).push(...inside)
  }
  return Object.fromEntries(Object.entries(bySeg).map(([k, v]) => [k, encode(v)]))
}

/** Formato "encoded polyline" de Google, precisión 5. */
export function encode(points: { lat: number; lng: number }[]): string {
  let out = ''
  let prev = [0, 0]
  for (const p of points) {
    const cur = [Math.round(p.lat * 1e5), Math.round(p.lng * 1e5)]
    for (let i = 0; i < 2; i++) {
      const d = cur[i]! - prev[i]!
      let v = d < 0 ? ~(d << 1) : d << 1
      while (v >= 0x20) { out += String.fromCharCode((0x20 | (v & 0x1f)) + 63); v >>= 5 }
      out += String.fromCharCode(v + 63)
    }
    prev = cur
  }
  return out
}

export function decode(str: string): [number, number][] {
  const out: [number, number][] = []
  let i = 0
  const acc = [0, 0]
  while (i < str.length) {
    for (let k = 0; k < 2; k++) {
      let shift = 0
      let v = 0
      let b: number
      do { b = str.charCodeAt(i++) - 63; v |= (b & 0x1f) << shift; shift += 5 } while (b >= 0x20)
      acc[k]! += v & 1 ? ~(v >> 1) : v >> 1
    }
    out.push([acc[0]! / 1e5, acc[1]! / 1e5])
  }
  return out
}
