/**
 * Calcula la versión de la compilación: mayor.menor sale de package.json y el parche, del último tag.
 * Imprime líneas `CLAVE=valor` para $GITHUB_ENV.
 */
import { $ } from 'bun'
import pkg from '../package.json'
import { nextVersion, versionCode } from '../src/core/version'

const tags = (await $`git tag --list`.text()).split('\n')
const next = nextVersion(pkg.version, tags)
const release = process.argv.includes('--release')
const sha = (await $`git rev-parse --short HEAD`.text()).trim()

console.log(`APP_VERSION=${release ? next : `${next}-dev.${sha}`}`)
console.log(`VERSION_CODE=${versionCode(next)}`)
