import { describe, expect, test } from 'bun:test'
import { applySettings, buildCues, TONES } from '../src/core/cues'
import { cleanTrack, decode, distanceBySegment, encode } from '../src/core/geo'
import { advance, buildSegments, createTimer, currentSeg, finish, pause, resume, segElapsed, skip, toSession, totalSec } from '../src/core/intervals'
import { DEFAULT_SETTINGS, runPlan } from '../src/core/plan'
import { cadence, stepsBySegment, stride } from '../src/core/steps'
import { advise, planSets } from '../src/core/strength'
import { isNewer, nextVersion, versionCode } from '../src/core/version'
import type { Exercise, Point } from '../src/core/types'

const plan = DEFAULT_SETTINGS.plans[0]!
const T = 1_000_000
const S = 1000
/** Corredor hacia el norte a velocidad constante, una lectura por segundo. */
const track = (from: number, sec: number, mps: number, lat0 = 4.6): Point[] =>
  Array.from({ length: sec + 1 }, (_, i) => ({ t: from + i * S, lat: lat0 + (i * mps) / 111194.93, lng: -74, acc: 5 }))

describe('temporizador', () => {
  test('2 min de calentamiento y 8 vueltas de 2 suave + 1 rápido', () => {
    const segs = buildSegments(plan)
    expect(segs.length).toBe(17)
    expect(totalSec(segs)).toBe(26 * 60)
  })

  test('recupera los cambios exactos tras estar suspendido', () => {
    const s = createTimer('a', plan, T)
    advance(s, T + 330 * S)
    expect(currentSeg(s)).toBe(3)
    expect(s.windows.map((w) => w.from - T)).toEqual([0, 120 * S, 240 * S, 300 * S])
  })

  test('la pausa no consume tiempo del segmento', () => {
    const s = createTimer('a', plan, T)
    pause(s, T + 50 * S)
    advance(s, T + 5000 * S)
    expect(currentSeg(s)).toBe(0)
    resume(s, T + 100 * S)
    expect(segElapsed(s, 0, T + 110 * S)).toBe(60 * S)
    advance(s, T + 170 * S)
    expect(currentSeg(s)).toBe(1)
  })

  test('saltar y terminar marcan los segmentos como incompletos', () => {
    const s = createTimer('a', plan, T)
    skip(s, T + 30 * S)
    advance(s, T + 150 * S)
    finish(s, T + 160 * S)
    const r = toSession(s, [])
    expect(r.segments!.map((x) => [x.actual, x.done])).toEqual([[30, false], [120, true], [10, false]])
    expect(r.distance).toBeUndefined()
  })

  test('saltar estando en pausa conserva el tiempo previo y continúa', () => {
    const s = createTimer('a', plan, T)
    pause(s, T + 30 * S)
    skip(s, T + 90 * S)
    expect(segElapsed(s, 0, T + 100 * S)).toBe(30 * S)
    expect(segElapsed(s, 1, T + 100 * S)).toBe(10 * S)
  })

  test('termina en el instante exacto', () => {
    const s = createTimer('a', plan, T)
    advance(s, T + 99999 * S)
    expect(s.finishedAt).toBe(T + 26 * 60 * S)
    expect(toSession(s, []).segments!.every((x) => x.done)).toBe(true)
  })
})

describe('avisos', () => {
  test('3, 2, 1 y salida', () => {
    const s = createTimer('a', plan, T + 3500)
    const cues = buildCues(s, T)
    expect(cues.slice(0, 4).map((c) => [c.at - T, c.text])).toEqual([
      [500, '3'], [1500, '2'], [2500, '1'], [3500, '¡Vamos! Calentamiento, 2 minutos.'],
    ])
    expect(cues.filter((c) => c.title === 'Rápido').length).toBe(8)
    expect(cues.at(-1)!.at).toBe(T + 3500 + 26 * 60 * S)
    expect(cues.find((c) => c.title === 'Rápido')!.text).toBe('Rápido, 1 minuto. Vuelta 1 de 8.')
  })
  test('tras reanudar se recalculan; en pausa no suena nada', () => {
    const s = createTimer('a', plan, T)
    pause(s, T + 60 * S)
    expect(buildCues(s, T + 60 * S)).toEqual([])
    resume(s, T + 100 * S)
    expect(buildCues(s, T + 100 * S).find((c) => c.title === 'Suave')!.at).toBe(T + 160 * S)
  })
})

describe('distancia', () => {
  test('se reparte por intervalo', () => {
    const s = createTimer('a', plan, T)
    advance(s, T + 300 * S)
    const pts = [...track(T, 240, 2), ...track(T + 240 * S, 60, 4, 4.6 + 480 / 111194.93).slice(1)]
    const d = distanceBySegment(cleanTrack(pts), s.windows, T + 300 * S)
    expect(d[0]!).toBeCloseTo(240, 0)
    expect(d[1]!).toBeCloseTo(240, 0)
    expect(d[2]!).toBeCloseTo(240, 0)
  })
  test('ignora el movimiento durante la pausa', () => {
    const s = createTimer('a', plan, T)
    pause(s, T + 60 * S)
    resume(s, T + 90 * S)
    const d = distanceBySegment(cleanTrack(track(T, 100, 2)), s.windows, T + 100 * S)
    // El último paso menor a MIN_STEP puede quedar fuera.
    expect(Math.abs(d[0]! - 140)).toBeLessThan(4)
  })
  test('no suma un traslado hecho en pausa', () => {
    const s = createTimer('a', plan, T)
    pause(s, T + 60 * S)
    resume(s, T + 100 * S)
    const pts = [...track(T, 60, 2), ...track(T + 101 * S, 9, 2, 4.603)]
    const d = distanceBySegment(cleanTrack(pts), s.windows, T + 110 * S)
    expect(d[0]!).toBeLessThan(142)
    expect(d[0]!).toBeGreaterThan(130)
  })
  test('filtra saltos, baja precisión y temblor', () => {
    const p = { lat: 4.6, lng: -74, acc: 5 }
    expect(cleanTrack([
      { ...p, t: 0 }, { ...p, t: S, lat: 4.60001 }, { ...p, t: 2 * S, lat: 4.7 }, { ...p, t: 9 * S, lat: 4.6001, acc: 80 },
    ]).length).toBe(1)
  })
  test('polyline ida y vuelta', () => {
    const pts = [{ lat: 4.60971, lng: -74.08175 }, { lat: 4.61, lng: -74.082 }, { lat: -1.5, lng: 10.25 }]
    expect(encode([{ lat: 38.5, lng: -120.2 }, { lat: 40.7, lng: -120.95 }])).toBe('_p~iF~ps|U_ulLnnqC')
    expect(decode(encode(pts))).toEqual(pts.map((q) => [q.lat, q.lng]))
  })
})

test('la semana 8 es un solo bloque continuo', () => {
  expect(buildSegments(runPlan(8)).map((s) => s.sec)).toEqual([300, 1200, 300])
})

describe('progresión de fuerza', () => {
  const ex: Exercise = { id: 'x', name: 'X', sets: 3, min: 8, max: 10, unit: 'reps', rest: 60, step: 2.5 }
  const log = (reps: number[], kg: number | null = 40) => ({ id: 'x', name: 'X', unit: 'reps' as const, min: 8, max: 10, sets: reps.map((r) => ({ kg, reps: r, done: true })) })
  test('sube solo con todas las series al máximo', () => {
    expect(advise(ex, log([10, 10, 10])).kind).toBe('up')
    expect(planSets(ex, log([10, 10, 10]))[0]).toEqual({ kg: 42.5, reps: 8, done: false })
    expect(advise(ex, log([10, 10])).kind).toBe('hold')
    expect(planSets(ex, log([10, 9, 9]))[1]).toEqual({ kg: 40, reps: 9, done: false })
  })
  test('no sugiere subir por debajo del mínimo', () => {
    expect(advise(ex, log([10, 10, 7])).text).toContain('Mantén o baja')
  })
})

describe('versiones', () => {
  test('el parche sigue al último tag del mismo mayor.menor', () => {
    expect(nextVersion('0.1.0', [''])).toBe('0.1.0')
    expect(nextVersion('0.1.0', ['v0.1.0', 'v0.1.9', 'v0.1.10', 'v0.2.4', 'otro'])).toBe('0.1.11')
    expect(nextVersion('0.2.0', ['v0.1.10'])).toBe('0.2.0')
  })
  test('compara por número y no por texto', () => {
    expect(isNewer('v0.1.10', '0.1.9')).toBe(true)
    expect(isNewer('v0.1.9', '0.1.9')).toBe(false)
    expect(isNewer('v0.1.9', '0.1.10-dev.abc')).toBe(false)
    expect(versionCode('1.0.0')).toBeGreaterThan(versionCode('0.99.999'))
  })
})

describe('pasos', () => {
  test('se cuentan por tramo y no en pausa', () => {
    const s = createTimer('a', plan, T)
    pause(s, T + 60 * S)
    resume(s, T + 90 * S)
    advance(s, T + 180 * S)
    const steps = Array.from({ length: 360 }, (_, i) => T + i * 500)
    expect(stepsBySegment(steps, s.windows, T + 180 * S)).toEqual({ 0: 240, 1: 60 })
    expect(toSession(s, [], steps).steps).toBe(300)
  })
  test('cadencia y zancada', () => {
    expect(cadence(160, 60)).toBe(160)
    expect(cadence(4, 3)).toBeNull()
    expect(stride(150, 160)).toBe(0.94)
    expect(stride(500, 30)).toBeNull()
  })
})

test('el volumen elegido llega a cada aviso', () => {
  const cues = [{ at: 1, tones: TONES.tick }]
  const at = (toneLevel: 'low' | 'high') => applySettings(cues, { ...DEFAULT_SETTINGS, toneLevel })[0]!.gain!
  expect(at('low')).toBeLessThan(at('high'))
})
