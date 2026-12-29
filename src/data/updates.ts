import { isNewer } from '../core/version'

export const APP_VERSION = __APP_VERSION__

const REPO = 'yebt/hybrid-progress'
export const LATEST_APK = `https://github.com/${REPO}/releases/latest/download/hybrid-progress.apk`

/** Versión publicada más reciente que la instalada, o null si ya está al día. */
export async function findUpdate(): Promise<string | null> {
  const res = await fetch(`https://api.github.com/repos/${REPO}/releases/latest`, { signal: AbortSignal.timeout(8000) })
  if (res.status === 404) return null
  if (!res.ok) throw new Error(`GitHub respondió ${res.status}`)
  const { tag_name: tag } = await res.json() as { tag_name: string }
  return isNewer(tag, APP_VERSION) ? tag.replace(/^v/, '') : null
}
