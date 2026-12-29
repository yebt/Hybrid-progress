export type Phase = 'warm' | 'easy' | 'fast' | 'walk' | 'cool'

export interface Block {
  kind: Phase
  sec: number
}

export interface IntervalPlan {
  id: string
  name: string
  warm: number
  blocks: Block[]
  reps: number
  cool: number
  gps: boolean
}

export interface Segment extends Block {
  /** Vuelta a la que pertenece (desde 1); ausente en calentamiento y enfriamiento. */
  rep?: number
}

/** Tramo de reloj en el que un segmento estuvo activo. Una pausa cierra la ventana. */
export interface Window {
  seg: number
  from: number
  to: number | null
}

export interface TimerState {
  id: string
  plan: IntervalPlan
  segments: Segment[]
  windows: Window[]
  goAt: number
  paused: boolean
  finishedAt: number | null
  week?: number
}

export interface Point {
  t: number
  lat: number
  lng: number
  acc: number
}

export interface SegmentResult extends Segment {
  actual: number
  distance: number
  steps?: number
  done: boolean
  route?: string
}

export type Unit = 'reps' | 's' | 'm'

export interface Exercise {
  id: string
  name: string
  sets: number
  min: number
  max: number
  unit: Unit
  rest: number
  /** Incremento de carga en kg; 0 si el ejercicio no lleva peso. */
  step: number
  tip?: string
}

export interface SetLog {
  kg: number | null
  reps: number
  done: boolean
}

export interface ExerciseLog {
  id: string
  name: string
  unit: Unit
  min: number
  max: number
  sets: SetLog[]
}

export interface Session {
  id: string
  kind: 'intervals' | 'strength'
  planId: string
  name: string
  startedAt: number
  endedAt: number
  activeSec: number
  distance?: number
  distanceSource?: 'gps' | 'manual'
  steps?: number
  week?: number
  segments?: SegmentResult[]
  exercises?: ExerciseLog[]
  feel?: number
  notes?: string
}

export interface Checkin {
  id: string
  at: number
  weight?: number | null
  waist?: number | null
  sleep?: number | null
  energy?: number | null
  fatigue?: number | null
  pain?: string
}

export type ToneLevel = 'low' | 'medium' | 'high'

export interface Settings {
  name: string
  runWeek: number
  sound: boolean
  /** Volumen de los tonos respecto a la voz. */
  toneLevel: ToneLevel
  voice: boolean
  vibrate: boolean
  plans: IntervalPlan[]
}
