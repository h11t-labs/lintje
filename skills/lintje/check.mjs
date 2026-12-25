/**
 * Starts the check of the installed version of Lintje, which stands beside its `tokens.json`. The
 * check carries a parser, too large for a skill, and has to know the same tags as the reference.
 *
 *   node check.mjs <tokens.json> [--coverage] [--context=bestand] <bestand…>
 */
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const [reference, ...args] = process.argv.slice(2)
const usage = 'node check.mjs <tokens.json> [--coverage] [--context=bestand] <bestand…>'
if (process.argv.includes('--help')) {
  console.log(usage)
  process.exit(0)
}
if (!reference || !args.length) {
  console.error(usage)
  process.exit(2)
}
const check = resolve(join(dirname(reference), 'skills/lintje/check.mjs'))
if (!existsSync(check)) {
  console.error(
    `Geen controle gevonden: ${check} ontbreekt. Wijs tokens.json aan in dist-elements/.`,
  )
  process.exit(2)
}
// Up to 0.29.0 the check takes every argument for a file.
if (!readFileSync(check, 'utf8').includes('--coverage')) {
  const files = args.filter((arg) => arg !== '--coverage' && !arg.startsWith('--context='))
  if (files.length < args.length)
    console.error('Deze versie van Lintje kent --coverage en --context niet; ze zijn weggelaten.')
  process.argv = [...process.argv.slice(0, 3), ...files]
}
await import(pathToFileURL(check).href)
