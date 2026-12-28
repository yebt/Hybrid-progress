import type { Exercise, ExerciseLog, Session, SetLog } from './types'
import { num, range, UNIT } from './format'

export type Advice = { kind: 'up' | 'hold' | 'first'; text: string }

export function lastLog(sessions: Session[], id: string): ExerciseLog | undefined {
  for (const s of sessions) {
    const log = s.exercises?.find((e) => e.id === id && e.sets.some((x) => x.done))
    if (log) return log
  }
}

/** Regla del plan: subir solo si todas las series llegaron al máximo; mantener en otro caso. */
export function advise(ex: Exercise, last?: ExerciseLog): Advice {
  if (!last) {
    return { kind: 'first', text: ex.step ? 'Primera vez: elige un peso que te deje unas 2 repeticiones en reserva.' : 'Primera vez con este ejercicio.' }
  }
  const done = last.sets.filter((s) => s.done)
  const loaded = done.some((s) => s.kg)
  if (done.some((s) => s.reps < ex.min)) {
    return { kind: 'hold', text: `La última vez no llegaste a ${ex.min} ${UNIT[ex.unit]}. ${loaded ? 'Mantén o baja el peso.' : 'Repite el objetivo.'}` }
  }
  if (ex.step && loaded && done.length >= ex.sets && done.every((s) => s.reps >= ex.max)) {
    return { kind: 'up', text: `Completaste todas las series a ${ex.max}. Sube ${num(ex.step)} kg si te quedaban 1 o 2 en reserva.` }
  }
  return { kind: 'hold', text: loaded ? `Mantén el peso y busca ${ex.max} en todas las series.` : `Objetivo: ${range(ex.min, ex.max)} ${UNIT[ex.unit]}.` }
}

export function planSets(ex: Exercise, last?: ExerciseLog): SetLog[] {
  const up = advise(ex, last).kind === 'up'
  const done = last?.sets.filter((s) => s.done) ?? []
  return Array.from({ length: ex.sets }, (_, i) => {
    const prev = done[i] ?? done.at(-1)
    return {
      kg: ex.step ? (prev?.kg != null ? prev.kg + (up ? ex.step : 0) : null) : null,
      reps: up ? ex.min : prev?.reps ?? ex.max,
      done: false,
    }
  })
}

export const topKg = (log: ExerciseLog) => Math.max(0, ...log.sets.filter((s) => s.done).map((s) => s.kg ?? 0))
export const volume = (logs: ExerciseLog[]) =>
  logs.filter((l) => l.unit === 'reps').flatMap((l) => l.sets).reduce((n, s) => n + (s.done ? (s.kg ?? 0) * s.reps : 0), 0)
