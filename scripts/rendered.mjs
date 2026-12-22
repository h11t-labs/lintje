import { buildDataTypes, buildManifest, declarationsByTag } from './manifest.mjs'
import { checkData } from '../skills/lintje/data.mjs'

let elements, types

/** Vitest runs from source, even on a checkout without a dist-elements directory. */
export function checkRendered(rows, events = []) {
  elements ??= declarationsByTag(buildManifest('src'))
  types ??= buildDataTypes('src').types
  const problems = new Set()
  for (const [name, value] of rows) {
    const tag = elements.get(name)
    if (!tag) continue
    const status = checkData(tag, value, types, (field, why) => problems.add(field + ' ' + why))
    if (status !== 'checked') problems.add(name + '.data ' + status)
  }
  for (const [name, event] of events) {
    const tag = elements.get(name)
    if (tag && !tag.events.some((e) => e.name === event))
      problems.add(name + ' stuurt een onbekend event ' + event)
  }
  return [...problems]
}
