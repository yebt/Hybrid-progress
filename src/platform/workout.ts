import { Capacitor, registerPlugin, type PermissionState } from '@capacitor/core'
import type { Cue } from '../core/cues'
import type { Point } from '../core/types'

export type Permission = 'location' | 'steps' | 'notifications'
export type Permissions = Record<Permission, PermissionState>
export type NativeCue = Omit<Cue, 'at'> & { inMs: number }

/**
 * Lo que debe seguir vivo con la pantalla apagada: avisos sonoros y GPS.
 * En Android lo ejecuta un servicio en primer plano; en web, el navegador.
 */
export interface WorkoutPlugin {
  /** `autoStopMs`: cuánto sobrevive el servicio tras el último aviso si nadie lo detiene. */
  start(o: { gps: boolean; steps: boolean; title: string; autoStopMs: number; resetPoints: boolean }): Promise<void>
  /** Reemplaza todos los avisos pendientes. */
  setCues(o: { cues: NativeCue[] }): Promise<void>
  stop(o: { delayMs: number }): Promise<void>
  /** Puntos GPS e instantes de cada paso posteriores a los indicados. */
  points(o: { since: number; stepsSince: number }): Promise<{ points: Point[]; steps: number[] }>
  status(): Promise<{ running: boolean; gpsOn: boolean; batteryFree: boolean }>
  openSettings(o: { page: 'app' | 'gps' }): Promise<void>
  keepAwake(o: { on: boolean }): Promise<void>
  checkPermissions(): Promise<Permissions>
  requestPermissions(o: { permissions: Permission[] }): Promise<Permissions>
}

export const Workout = registerPlugin<WorkoutPlugin>('Workout', {
  web: () => import('./web').then((m) => new m.WorkoutWeb()),
})

export const isNative = Capacitor.isNativePlatform()

export const scheduleCues = (cues: Cue[]) => {
  const now = Date.now()
  return Workout.setCues({ cues: cues.map(({ at, ...c }) => ({ ...c, inMs: Math.max(0, at - now) })) })
}
