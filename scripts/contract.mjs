/** Compare both trees with the same reader. File moves and prose do not change the contract. */
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { parseSync } from 'rolldown/experimental'
import { buildManifest, buildDataTypes, declarationsByTag } from './manifest.mjs'
import { tokensOf } from './tokens.mjs'

const compact = (text) => text.replace(/\s+/g, ' ').trim()

// Keep the selector and media query: a change to the dark override matters independently.
function tokenValues(css) {
  const values = new Map(tokensOf(css).map(({ name }) => [name, []]))
  const scope = []
  for (const m of css
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .matchAll(/([^{};]+)\{|\}|(--[\w-]+)\s*:\s*([^;{}]+);/g)) {
    if (m[1]) scope.push(compact(m[1]))
    else if (m[2]) values.get(m[2])?.push([...scope, compact(m[3])].join(' '))
    else scope.pop()
  }
  return values
}

// The data reference also contains exports local to a feature or a test helper.
// Start at the package entries and follow the types their signatures mention.
function publicTypes(src, manifest, types) {
  const files = new Set()
  const names = new Set()
  function visit(path) {
    if (!existsSync(path) || files.has(path)) return
    files.add(path)
    const { program } = parseSync(path, readFileSync(path, 'utf8'))
    for (const node of program.body) {
      if (node.type === 'ExportNamedDeclaration') {
        for (const specifier of node.specifiers) names.add(specifier.local.name)
        if (node.declaration?.id) names.add(node.declaration.id.name)
      }
      if (node.type === 'ExportAllDeclaration' && node.source.value.startsWith('.')) {
        const target = resolve(dirname(path), node.source.value)
        visit(existsSync(target + '.ts') ? target + '.ts' : join(target, 'index.ts'))
      }
    }
  }
  for (const entry of ['index', 'core', 'dev']) visit(resolve(src, 'bundle', entry + '.ts'))
  for (const module of manifest.modules) {
    if (module.declarations.some((d) => d.customElement)) visit(resolve(dirname(src), module.path))
  }
  const include = (text) => {
    for (const word of text?.match(/[a-zA-Z_$][\w$]*/g) ?? [])
      if (Object.hasOwn(types, word)) names.add(word)
  }
  for (const tag of declarationsByTag(manifest).values()) {
    for (const member of [...tag.members, ...tag.events, ...tag.methods]) {
      include(member.type?.text)
      include(member.parameters)
      include(member.return?.text)
    }
  }
  const selected = {}
  for (const name of names) {
    if (!Object.hasOwn(types, name)) continue
    const type = types[name]
    selected[name] = type
    include(type.text)
    type.extends?.forEach(include)
    for (const variant of type.variants ?? [type])
      for (const field of variant.fields ?? []) include(field.type)
  }
  return selected
}

export function contract(src) {
  const manifest = buildManifest(src)
  return surface(
    declarationsByTag(manifest),
    publicTypes(src, manifest, buildDataTypes(src).types),
    tokenValues(readFileSync(join(src, 'tokens/tokens.css'), 'utf8')),
  )
}

export function surface(tags, types, tokens) {
  const rows = new Map()
  for (const [tag, element] of tags) {
    rows.set('tag ' + tag, element.name)
    for (const [key, label] of Object.entries({
      members: 'property',
      attributes: 'attribuut',
      events: 'event',
      slots: 'slot',
      methods: 'lid',
    })) {
      for (const member of element[key] ?? []) {
        if (member.privacy) continue
        const signature = [
          member.kind,
          member.type?.text,
          member.parameters,
          member.return?.text,
          member.default !== undefined && 'standaard ' + member.default,
          member.attribute && 'attribuut ' + member.attribute,
          member.fieldName && 'property ' + member.fieldName,
          member.reflects && 'reflecteert',
          member.readonly && 'alleen lezen',
        ]
          .filter(Boolean)
          .join(' · ')
        rows.set(`${label} ${tag}.${member.name || '(standaard)'}`, signature)
      }
    }
  }
  for (const [name, type] of Object.entries(types)) {
    const parent = 'type ' + name
    rows.set(
      parent,
      compact(
        [type.kind, type.text, type.discriminant, ...(type.extends ?? [])]
          .filter(Boolean)
          .join(' '),
      ),
    )
    for (const variant of type.variants ?? [type]) {
      const key = variant.value === undefined ? parent : parent + '[' + variant.value + ']'
      if (key !== parent) rows.set(key, 'variant')
      for (const field of variant.fields ?? [])
        rows.set(
          key + '.' + field.name,
          (field.optional ? 'optioneel ' : 'verplicht ') + compact(field.type),
        )
    }
  }
  for (const [name, values] of tokens) rows.set('token ' + name, values.join(' | '))
  return rows
}

export function compare(before, after) {
  const groups = { Verwijderd: [], Gewijzigd: [], Toegevoegd: [] }
  for (const key of [...new Set([...before.keys(), ...after.keys()])].sort()) {
    if (!after.has(key)) groups.Verwijderd.push(key)
    else if (!before.has(key)) groups.Toegevoegd.push(key + ' ' + after.get(key))
    else if (before.get(key) !== after.get(key))
      groups.Gewijzigd.push(key + ' ' + before.get(key) + ' → ' + after.get(key))
  }
  return Object.entries(groups)
    .map(([name, items]) =>
      [name + ' (' + items.length + ')', ...items.map((item) => '  ' + item)].join('\n'),
    )
    .join('\n\n')
}
