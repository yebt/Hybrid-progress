import type { Exercise, IntervalPlan, Settings, Unit } from './types'

export interface Day {
  id: string
  weekday: number
  day: string
  name: string
  focus: string
  kind: 'strength' | 'intervals' | 'rest'
  exercises?: Exercise[]
  rounds?: boolean
}

const MAIN = 150
const ACCESSORY = 75

const ex = (
  id: string, name: string, sets: number, min: number, max: number,
  rest: number, step: number, unit: Unit = 'reps', tip?: string,
): Exercise => ({ id, name, sets, min, max, rest, step, unit, tip })

export const WEEK: Day[] = [
  {
    id: 'push', weekday: 1, day: 'Lunes', name: 'Push', focus: 'Pecho, hombros y tríceps', kind: 'strength',
    exercises: [
      ex('press-inclinado', 'Press inclinado', 3, 8, 10, MAIN, 2.5),
      ex('press-plano', 'Press plano', 3, 8, 10, MAIN, 2.5),
      ex('cruce-poleas', 'Cruce de poleas', 3, 12, 15, ACCESSORY, 2.5),
      ex('press-militar', 'Press militar', 3, 8, 10, MAIN, 2.5),
      ex('elevaciones-laterales', 'Elevaciones laterales', 3, 12, 15, ACCESSORY, 1),
      ex('triceps-polea', 'Extensión de tríceps en polea', 3, 10, 12, ACCESSORY, 2.5),
      ex('triceps-cabeza', 'Extensión de tríceps sobre cabeza', 2, 12, 12, ACCESSORY, 2.5),
    ],
  },
  { id: 'z2', weekday: 2, day: 'Martes', name: 'Cardio zona 2', focus: 'Bicicleta o elíptica, base aeróbica', kind: 'intervals' },
  {
    id: 'legs', weekday: 3, day: 'Miércoles', name: 'Legs', focus: 'Tren inferior', kind: 'strength',
    exercises: [
      ex('ext-cuadriceps', 'Extensión de cuádriceps', 2, 12, 12, ACCESSORY, 2.5),
      ex('hack-squat', 'Hack squat', 3, 8, 10, MAIN, 5),
      ex('prensa', 'Prensa', 3, 10, 12, MAIN, 5),
      ex('curl-femoral', 'Curl femoral sentado', 3, 10, 12, ACCESSORY, 2.5),
      ex('split-squat', 'Split squat', 2, 10, 10, ACCESSORY, 2, 'reps', 'Repeticiones por pierna.'),
      ex('hip-thrust', 'Hip thrust', 2, 10, 12, MAIN, 5),
      ex('pantorrillas', 'Pantorrillas', 3, 15, 15, ACCESSORY, 5),
    ],
  },
  {
    id: 'funcional', weekday: 4, day: 'Jueves', name: 'Funcional', focus: 'Acondicionamiento ligero, por rondas', kind: 'strength', rounds: true,
    exercises: [
      ex('farmer-carry', 'Farmer carry', 2, 20, 20, 0, 2, 'm', 'Camina erguido, abdomen firme y sin balancearte.'),
      ex('sentadilla-balon', 'Sentadilla con balón medicinal', 2, 12, 12, 0, 1, 'reps', 'Carga ligera y bajada controlada. Sin balón, hazla con peso corporal.'),
      ex('remo-ergometro', 'Remo ergómetro', 2, 200, 200, 0, 0, 'm', 'Ritmo constante, sin sprintar. Sin remo, 1 minuto de bicicleta suave.'),
      ex('plancha', 'Plancha', 2, 30, 30, 105, 0, 's', 'Mantén el tronco alineado.'),
    ],
  },
  {
    id: 'pull', weekday: 5, day: 'Viernes', name: 'Pull', focus: 'Espalda, bíceps y deltoide posterior', kind: 'strength',
    exercises: [
      ex('jalon-pecho', 'Jalón al pecho', 3, 10, 12, MAIN, 2.5),
      ex('remo-v', 'Remo con agarre V', 3, 8, 10, MAIN, 2.5),
      ex('remo-gironda', 'Remo Gironda', 2, 10, 12, MAIN, 2.5),
      ex('pullover-polea', 'Pullover en polea', 2, 12, 15, ACCESSORY, 2.5),
      ex('curl-barra', 'Curl de bíceps con barra', 3, 10, 12, ACCESSORY, 2.5),
      ex('curl-martillo', 'Curl martillo', 2, 10, 12, ACCESSORY, 1),
      ex('pajaros', 'Pájaros para deltoide posterior', 3, 15, 15, ACCESSORY, 1),
    ],
  },
  { id: 'run', weekday: 6, day: 'Sábado', name: 'Carrera por intervalos', focus: 'Progresión de 8 semanas', kind: 'intervals' },
  { id: 'rest', weekday: 0, day: 'Domingo', name: 'Descanso', focus: 'Recuperación completa', kind: 'rest' },
]

const MIN = 60

/** [minutos de trote, minutos de caminata, repeticiones, objetivo] */
const RUN_WEEKS: [number, number, number, string][] = [
  [2, 2, 6, 'Acostumbrarte al impacto y al esfuerzo.'],
  [2, 2, 7, 'Aumentar suavemente el tiempo total.'],
  [3, 2, 5, 'Alargar los bloques de trote.'],
  [3, 2, 6, 'Consolidar la tolerancia.'],
  [5, 2, 4, 'Mejorar la continuidad.'],
  [8, 2, 3, 'Acercarte a correr de forma continua.'],
  [12, 2, 2, 'Aumentar la resistencia.'],
  [20, 0, 1, 'Consolidar la carrera continua, si estás preparado.'],
]

export const LAST_WEEK = RUN_WEEKS.length
export const runGoal = (week: number) => RUN_WEEKS[week - 1]![3]

export function runPlan(week: number): IntervalPlan {
  const [jog, walk, reps] = RUN_WEEKS[week - 1]!
  return {
    id: 'run', name: `Carrera, semana ${week}`, warm: 5 * MIN, reps, cool: 5 * MIN, gps: true,
    blocks: [
      { kind: 'easy', sec: jog * MIN },
      ...(walk ? [{ kind: 'walk' as const, sec: walk * MIN }] : []),
    ],
  }
}

export const ZONE2: IntervalPlan = {
  id: 'z2', name: 'Cardio zona 2', warm: 5 * MIN, blocks: [{ kind: 'easy', sec: 25 * MIN }], reps: 1, cool: 5 * MIN, gps: false,
}

export const DEFAULT_SETTINGS: Settings = {
  name: '',
  runWeek: 1,
  sound: true,
  toneLevel: 'medium',
  voice: true,
  vibrate: true,
  plans: [
    {
      id: 'suave-rapido', name: 'Suave y rápido', warm: 2 * MIN, reps: 8, cool: 0, gps: true,
      blocks: [{ kind: 'easy', sec: 2 * MIN }, { kind: 'fast', sec: MIN }],
    },
  ],
}

export function findPlan(id: string, settings: Settings): IntervalPlan | undefined {
  if (id === 'run') return runPlan(settings.runWeek)
  if (id === 'z2') return ZONE2
  return settings.plans.find((p) => p.id === id)
}
