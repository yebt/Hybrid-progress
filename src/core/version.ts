type Version = [number, number, number]

const parse = (raw: string): Version | null => {
  const m = /^v?(\d+)\.(\d+)\.(\d+)/.exec(raw)
  return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null
}

/** Siguiente parche libre dentro del mayor.menor de `base`. */
export function nextVersion(base: string, tags: string[]): string {
  const [major, minor, patch] = parse(base)!
  const used = tags
    .filter((t) => /^v\d+\.\d+\.\d+$/.test(t))
    .map((t) => parse(t)!)
    .filter((v) => v[0] === major && v[1] === minor)
    .map((v) => v[2])
  return `${major}.${minor}.${used.length ? Math.max(patch, Math.max(...used) + 1) : patch}`
}

/** Número creciente que exige Android para aceptar una actualización. */
export function versionCode(version: string): number {
  const [major, minor, patch] = parse(version)!
  return major * 1_000_000 + minor * 1000 + patch
}

export const isNewer = (candidate: string, current: string) =>
  Boolean(parse(candidate) && parse(current)) && versionCode(candidate) > versionCode(current)
