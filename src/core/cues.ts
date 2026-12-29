import type { Phase, Segment, Settings, TimerState, ToneLevel } from './types'
import { currentSeg, segRemaining } from './intervals'
import { PHASE, spokenDuration } from './format'

/** Secuencia de [frecuencia Hz, duración ms]; frecuencia 0 es silencio. */
export type Tones = [number, number][]

export interface Cue {
  at: number
  tones: Tones
  /** Amplitud de los tonos, de 0 a 1. */
  gain?: number
  text?: string
  vibrate?: number[]
  /** Título y fin de la fase que empieza, para la notificación. */
  title?: string
  lengthMs?: number
}

export const TONES = {
  tick: [[880, 110]],
  easy: [[784, 220], [0, 70], [784, 220], [0, 70], [587, 480]],
  fast: [[1175, 130], [0, 50], [1175, 130], [0, 50], [1175, 130], [0, 50], [1568, 520]],
  walk: [[659, 260], [0, 80], [494, 260], [0, 80], [392, 520]],
  end: [[784, 180], [0, 30], [988, 180], [0, 30], [1175, 180], [0, 30], [1568, 700]],
} satisfies Record<string, Tones>

const PHASE_TONES: Record<Phase, Tones> = {
  warm: TONES.easy, easy: TONES.easy, fast: TONES.fast, walk: TONES.walk, cool: TONES.walk,
}

const VIBRATE: Record<Phase, number[]> = {
  warm: [0, 400], easy: [0, 400, 150, 400], fast: [0, 150, 80, 150, 80, 150, 80, 500], walk: [0, 700], cool: [0, 700],
}

function announce(seg: Segment, reps: number): string {
  const rep = seg.rep && reps > 1 ? ` Vuelta ${seg.rep} de ${reps}.` : ''
  return `${PHASE[seg.kind]}, ${spokenDuration(seg.sec)}.${rep}`
}

/** Todos los avisos pendientes desde `now` hasta el final del entrenamiento. */
export function buildCues(s: TimerState, now: number): Cue[] {
  if (s.paused || s.finishedAt) return []
  const cues: Cue[] = []
  const ticks = (at: number, spoken = false) => {
    for (const n of [3, 2, 1]) cues.push({ at: at - n * 1000, tones: TONES.tick, ...(spoken ? { text: String(n) } : {}) })
  }
  const phase = (seg: Segment, at: number, prefix = '') => cues.push({
    at, tones: PHASE_TONES[seg.kind], vibrate: VIBRATE[seg.kind],
    text: prefix + announce(seg, s.plan.reps), title: PHASE[seg.kind], lengthMs: seg.sec * 1000,
  })

  if (now < s.goAt) {
    ticks(s.goAt, true)
    phase(s.segments[0]!, s.goAt, '¡Vamos! ')
  } else {
    // Al reanudar o saltar no suena nada, pero la notificación recupera su cuenta.
    cues.push({ at: now, tones: [], title: PHASE[s.segments[currentSeg(s)]!.kind], lengthMs: segRemaining(s, now) })
  }
  let at = now + segRemaining(s, now)
  for (let i = currentSeg(s) + 1; i < s.segments.length; i++) {
    ticks(at)
    phase(s.segments[i]!, at)
    at += s.segments[i]!.sec * 1000
  }
  ticks(at)
  cues.push({ at, tones: TONES.end, vibrate: [0, 300, 100, 300, 100, 800], text: 'Entrenamiento completado.', title: 'Entrenamiento completado' })
  return cues.filter((c) => c.at >= now)
}

export function restCues(until: number, next: string): Cue[] {
  return [
    ...[3, 2, 1].map((n) => ({ at: until - n * 1000, tones: TONES.tick as Tones })),
    { at: until, tones: TONES.fast, vibrate: VIBRATE.fast, text: `Descanso terminado. ${next}`, title: 'Descanso terminado' },
  ]
}

/** Medio queda cerca del nivel de la voz ya reforzada. */
const GAIN: Record<ToneLevel, number> = { low: 0.2, medium: 0.35, high: 0.65 }

export function applySettings(cues: Cue[], s: Pick<Settings, 'sound' | 'toneLevel' | 'voice' | 'vibrate'>): Cue[] {
  return cues.map((c) => ({
    ...c,
    gain: GAIN[s.toneLevel],
    tones: s.sound ? c.tones : [],
    text: s.voice ? c.text : undefined,
    vibrate: s.vibrate ? c.vibrate : undefined,
  }))
}
