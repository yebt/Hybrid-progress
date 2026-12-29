import type { IntervalPlan, Point, Segment, Session, TimerState } from './types'
import { stepsBySegment } from './steps'
import { cleanTrack, distanceBySegment, routeBySegment } from './geo'

export function buildSegments(plan: IntervalPlan): Segment[] {
  const out: Segment[] = []
  if (plan.warm > 0) out.push({ kind: 'warm', sec: plan.warm })
  for (let rep = 1; rep <= plan.reps; rep++) {
    for (const b of plan.blocks) if (b.sec > 0) out.push({ ...b, rep })
  }
  if (plan.cool > 0) out.push({ kind: 'cool', sec: plan.cool })
  return out
}

export const totalSec = (segments: Segment[]) => segments.reduce((n, s) => n + s.sec, 0)

export function createTimer(id: string, plan: IntervalPlan, goAt: number, week?: number): TimerState {
  return {
    id, plan, goAt, week,
    segments: buildSegments(plan),
    windows: [{ seg: 0, from: goAt, to: null }],
    paused: false,
    finishedAt: null,
  }
}

export const currentSeg = (s: TimerState) => s.windows.at(-1)!.seg

/** Milisegundos activos en un segmento. Negativo durante la cuenta regresiva inicial. */
export function segElapsed(s: TimerState, seg: number, now: number): number {
  let ms = 0
  for (const w of s.windows) if (w.seg === seg) ms += (w.to ?? now) - w.from
  return ms
}

export function segRemaining(s: TimerState, now: number): number {
  const seg = currentSeg(s)
  return s.segments[seg]!.sec * 1000 - segElapsed(s, seg, now)
}

/**
 * Lleva el estado hasta `now`, cruzando tantos cambios de segmento como hagan falta.
 * Cada cambio se fecha en su instante exacto, aunque el JS haya estado suspendido.
 * Devuelve true si hubo algún cambio.
 */
export function advance(s: TimerState, now: number): boolean {
  let changed = false
  while (!s.paused && !s.finishedAt) {
    const remaining = segRemaining(s, now)
    if (remaining > 0) break
    next(s, now + remaining)
    changed = true
  }
  return changed
}

function next(s: TimerState, at: number) {
  const seg = currentSeg(s)
  s.windows.at(-1)!.to ??= at
  if (seg + 1 < s.segments.length) s.windows.push({ seg: seg + 1, from: at, to: null })
  else s.finishedAt = at
}

export function pause(s: TimerState, now: number) {
  advance(s, now)
  if (s.paused || s.finishedAt) return
  s.windows.at(-1)!.to = Math.max(now, s.windows.at(-1)!.from)
  s.paused = true
}

export function resume(s: TimerState, now: number) {
  if (!s.paused || s.finishedAt) return
  s.windows.push({ seg: currentSeg(s), from: now, to: null })
  s.paused = false
}

export function skip(s: TimerState, now: number) {
  advance(s, now)
  if (s.finishedAt || now < s.goAt) return
  next(s, now)
  s.paused = false
}

export function finish(s: TimerState, now: number) {
  advance(s, now)
  if (s.finishedAt) return
  const last = s.windows.at(-1)!
  last.to ??= Math.max(now, last.from)
  s.finishedAt = last.to
  s.paused = false
}

export function toSession(s: TimerState, points: Point[], steps: number[] = []): Session {
  const end = s.finishedAt ?? Date.now()
  const track = cleanTrack(points)
  const dist = distanceBySegment(track, s.windows, end)
  const counted = stepsBySegment(steps, s.windows, end)
  const routes = routeBySegment(track, s.windows, end)
  const reached = currentSeg(s)
  const segments = s.segments.slice(0, reached + 1).map((seg, i) => {
    const actual = Math.round(segElapsed(s, i, end) / 1000)
    return { ...seg, actual, distance: Math.round(dist[i] ?? 0), done: actual >= seg.sec, ...(counted[i] ? { steps: counted[i] } : {}), ...(routes[i] ? { route: routes[i] } : {}) }
  })
  const totalSteps = Object.values(counted).reduce((a, b) => a + b, 0)
  const distance = Math.round(Object.values(dist).reduce((a, b) => a + b, 0))
  return {
    id: s.id, kind: 'intervals', planId: s.plan.id, name: s.plan.name,
    startedAt: s.goAt, endedAt: end,
    activeSec: segments.reduce((n, x) => n + x.actual, 0),
    segments,
    ...(distance > 0 ? { distance, distanceSource: 'gps' as const } : {}),
    ...(totalSteps ? { steps: totalSteps } : {}),
    ...(s.week ? { week: s.week } : {}),
  }
}
