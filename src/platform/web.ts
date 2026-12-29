import { WebPlugin, type PermissionState } from '@capacitor/core'
import type { Tones } from '../core/cues'
import type { Point } from '../core/types'
import type { NativeCue, Permissions, WorkoutPlugin } from './workout'

export class WorkoutWeb extends WebPlugin implements WorkoutPlugin {
  private audio?: AudioContext
  private timers: number[] = []
  private track: Point[] = []
  private watch?: number
  private lock?: WakeLockSentinel
  private awake = false

  constructor() {
    super()
    // El navegador suelta el bloqueo de pantalla al ocultar la pestaña.
    document.addEventListener('visibilitychange', () => {
      if (this.awake && document.visibilityState === 'visible') void this.acquire()
    })
  }

  async start({ gps, resetPoints }: { gps: boolean; resetPoints: boolean }) {
    this.audio ??= new AudioContext()
    void this.audio.resume()
    if (resetPoints) this.track = []
    if (gps && this.watch === undefined && 'geolocation' in navigator) {
      this.watch = navigator.geolocation.watchPosition(
        ({ coords, timestamp }) => this.track.push({ t: timestamp, lat: coords.latitude, lng: coords.longitude, acc: coords.accuracy }),
        () => {},
        { enableHighAccuracy: true, maximumAge: 0 },
      )
    }
  }

  async setCues({ cues }: { cues: NativeCue[] }) {
    this.timers.forEach(clearTimeout)
    this.timers = cues.map((c) => window.setTimeout(() => this.play(c), c.inMs))
  }

  async stop({ delayMs }: { delayMs: number }) {
    // Con espera, el aviso final todavía puede estar por sonar.
    if (!delayMs) await this.setCues({ cues: [] })
    if (this.watch !== undefined) navigator.geolocation.clearWatch(this.watch)
    this.watch = undefined
  }

  async points({ since }: { since: number }) {
    return { points: this.track.filter((p) => p.t > since), steps: [] }
  }

  async status() {
    return { running: false, gpsOn: true, batteryFree: true }
  }

  async openSettings() {}

  async keepAwake({ on }: { on: boolean }) {
    this.awake = on
    if (on) await this.acquire()
    else { await this.lock?.release(); this.lock = undefined }
  }

  async checkPermissions() {
    const p = await navigator.permissions?.query({ name: 'geolocation' }).catch(() => null)
    return this.permissions((p?.state ?? 'prompt') as PermissionState)
  }

  requestPermissions() {
    return new Promise<Permissions>((resolve) => {
      if (!('geolocation' in navigator)) return resolve(this.permissions('denied'))
      navigator.geolocation.getCurrentPosition(
        () => resolve(this.permissions('granted')),
        (e) => resolve(this.permissions(e.code === e.PERMISSION_DENIED ? 'denied' : 'granted')),
        { timeout: 8000 },
      )
    })
  }

  /** El navegador no da acceso al contador de pasos. */
  private permissions(location: PermissionState): Permissions {
    return { location, steps: 'denied', notifications: 'granted' }
  }

  private async acquire() {
    this.lock = await navigator.wakeLock?.request('screen').catch(() => undefined)
  }

  private play(c: NativeCue) {
    if (c.vibrate) navigator.vibrate?.(c.vibrate)
    const ms = this.beep(c.tones, c.gain ?? 0.35) + 120
    if (c.text && 'speechSynthesis' in window) {
      const u = new SpeechSynthesisUtterance(c.text)
      u.lang = 'es-CO'
      window.setTimeout(() => { speechSynthesis.cancel(); speechSynthesis.speak(u) }, ms)
    }
  }

  private beep(tones: Tones, volume: number): number {
    const ctx = (this.audio ??= new AudioContext())
    let t = ctx.currentTime
    let total = 0
    for (const [freq, ms] of tones) {
      const end = t + ms / 1000
      if (freq) {
        const osc = ctx.createOscillator()
        const gain = ctx.createGain()
        // Los agudos se perciben más fuertes; se atenúan igual que en Android.
        const level = volume * Math.min(1, Math.sqrt(600 / freq))
        osc.type = 'triangle'
        osc.frequency.value = freq
        gain.gain.setValueAtTime(0, t)
        gain.gain.linearRampToValueAtTime(level, t + 0.008)
        gain.gain.setValueAtTime(level, Math.max(t + 0.008, end - 0.03))
        gain.gain.linearRampToValueAtTime(0, end)
        osc.connect(gain).connect(ctx.destination)
        osc.start(t)
        osc.stop(end)
      }
      t = end
      total += ms
    }
    return total
  }
}
