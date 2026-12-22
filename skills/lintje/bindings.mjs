import { dirname, resolve } from 'node:path'
import { flow, patches } from './flow.mjs'

/** Resolve only literal selectors. An id shared by different tags is ambiguous across pages. */
export function tagIds(sources, tagsIn) {
  const ids = new Map()
  for (const { text } of sources) {
    for (const { name, attributes } of tagsIn(text)) {
      const id = attributes.find((a) => a.name === 'id')?.value
      if (id) ids.set(id, ids.has(id) && ids.get(id) !== name ? null : name)
    }
  }
  return ids
}

export function checkEvent(element, name, index, report) {
  if (!element.events?.some((event) => event.name === name))
    report(
      index,
      'hint',
      name,
      `<${element.tagName}> stuurt dit event niet zelf. Luister je naar een kind?`,
    )
}

// Keep offsets for diagnostics. A nested expression is one value, never evaluated.
function entries(text, start) {
  const end = text[start] === '[' ? ']' : '}'
  const parts = []
  const token = /\s+|\/\/[^\n]*|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`|[\w$]+|\S/gy
  token.lastIndex = start + 1
  const stack = []
  let part = []
  for (let m = token.exec(text); m; m = token.exec(text)) {
    const word = m[0]
    if (/^\s|^\/\//.test(word)) continue
    if (!stack.length && (word === ',' || word === end)) {
      if (part.length) parts.push(part)
      if (word === end) return parts
      part = []
    } else if (['{', '[', '('].includes(word)) {
      if (!stack.length) part.push({ word, index: m.index })
      stack.push(word)
    } else if (['}', ']', ')'].includes(word)) {
      if (stack.pop() !== { '}': '{', ']': '[', ')': '(' }[word]) return
    } else if (!stack.length) {
      if (word === '/' || word === "'" || word === '"' || word === '`') return
      part.push({ word, index: m.index })
    }
  }
}

function stringValue(value) {
  const word = value?.word
  if (word && /^['"\x60]/.test(word) && !/\\|\$\{/.test(word)) return word.slice(1, -1)
}

function fieldsOf(types, type, seen = new Set()) {
  if (!type || seen.has(type)) return []
  seen.add(type)
  return [
    ...(type.extends ?? []).flatMap((name) => fieldsOf(types, types[name], seen)),
    ...(type.fields ?? []),
  ]
}

function checkObject(text, start, types, typeName, path, report, depth = 0, patch = false) {
  const type = types[typeName]
  if (!type || depth > 12 || !['interface', 'union'].includes(type.kind)) return 'onbekend datatype'
  const parts = entries(text, start)
  if (!parts) return 'object niet leesbaar'
  const fields = new Map()
  let dynamic = patch
  for (const part of parts) {
    const [key, colon, value] = part
    const name = key.word.replace(/^['"]|['"]$/g, '')
    if (!/^[\w$-]+$/.test(name) || (colon && colon.word !== ':')) dynamic = true
    else fields.set(name, { index: key.index, value: part.length === 3 ? value : undefined })
  }
  let expected = fieldsOf(types, type)
  if (type.kind === 'union') {
    const key = fields.get(type.discriminant)
    const value = stringValue(key?.value)
    const variant = type.variants.find((v) => v.value === value)
    if (!variant) {
      if (value !== undefined || (!key && !dynamic))
        report(
          key?.index ?? start,
          'fout',
          path + '.' + type.discriminant,
          `kies uit ${type.variants.map((v) => v.value).join(', ')}`,
        )
      return value !== undefined || (!key && !dynamic) ? 'checked' : 'partial'
    }
    expected = [{ name: type.discriminant }, ...variant.fields]
  }
  const schema = new Map(expected.map((field) => [field.name, field]))
  for (const [name, { index, value }] of fields) {
    const field = schema.get(name)
    if (!field) report(index, 'fout', path + '.' + name, `bestaat niet in ${typeName}`)
    else if (value?.word === '[' && field.type?.endsWith('[]')) {
      const itemType = field.type.slice(0, -2)
      if (types[itemType])
        for (const [i, part] of (entries(text, value.index) ?? []).entries()) {
          if (part.length === 1 && part[0].word === '{')
            checkObject(
              text,
              part[0].index,
              types,
              itemType,
              path + '.' + name + '[' + i + ']',
              report,
              depth + 1,
            )
        }
    } else if (value?.word === '{')
      checkObject(text, value.index, types, field.type, path + '.' + name, report, depth + 1)
    else if (
      ['ChartData.description', 'DataTableData.caption'].includes(typeName + '.' + name) &&
      (stringValue(value)?.trim() === '' || ['null', 'undefined'].includes(value?.word))
    )
      report(index, 'fout', path + '.' + name, 'geef een leesbare beschrijving')
  }
  if (!dynamic)
    for (const field of schema.values()) {
      if (!field.optional && !fields.has(field.name))
        report(start, 'fout', path + '.' + field.name, `verplicht in ${typeName}`)
    }
  if (dynamic && !fields.size) return 'alle velden dynamisch'
  return dynamic ? 'partial' : 'checked'
}

// No module is loaded or executed. Only files explicitly passed to the checker participate.
export function analyse(sources, ids) {
  const modules = new Map()
  for (const { file, text, relations } of sources) {
    if (!/\.[cm]?[jt]sx?$/.test(file)) continue
    modules.set(resolve(file), { ...flow(text, ids), file, text, relations })
  }
  for (const module of modules.values()) {
    for (const { name, source, binding } of module.imports) {
      if (!source?.startsWith('.')) continue
      const target = modules.get(resolve(dirname(module.file), source))
      const fn = target?.exports.get(name)
      if (!fn) continue
      if (target.word(fn.result) === '{') binding.external = { target, start: fn.result }
      fn.incoming ??= []
      for (const args of binding.calls)
        for (const [n, arg] of args.entries()) {
          fn.incoming[n] ??= new Set()
          fn.incoming[n].add(module.tag(arg))
        }
    }
  }
  return modules
}

function statements(code, offset, context, module) {
  const { elements, events, types, report, record, modules, reportAt } = context
  const { tokens, word, literal, receiver, objects, items } = module
  for (const [i, t] of tokens.entries()) {
    if (t.word !== '.') continue
    const event = word(i + 1) === 'addEventListener' && word(i + 2) === '(' && literal(i + 3)
    const assignment = word(i + 1) === 'data' && word(i + 2) === '='
    if (!assignment && !event) continue
    const element = elements.get(receiver(i - 1))
    const index = offset + t.index
    if (event) {
      if (element && events.has(event)) checkEvent(element, event, index, report)
      continue
    }
    if (!element) {
      const relation = module.relations?.get(t.index)
      let checked = false
      if (relation)
        for (const target of modules.values()) {
          for (const { name, at } of patches(target, ...relation)) {
            const tag = elements.get(name)
            if (!tag) continue
            const status = checkData(
              tag,
              target.text,
              at,
              types,
              (pos, ...args) => reportAt(target.file, pos, ...args),
              true,
            )
            if (status === 'partial') checked = true
          }
        }
      record(index, checked ? 'partial' : 'tag onbekend')
      continue
    }
    const statuses = []
    for (const start of new Set(objects(i + 3))) {
      if (start === undefined) {
        statuses.push('dynamische waarde')
        continue
      }
      if (typeof start === 'object') {
        const { target, start: position } = start
        statuses.push(
          checkData(element, target.text, target.tokens[position].index, types, (at, ...args) =>
            reportAt(target.file, at, ...args),
          ),
        )
        continue
      }
      const audit = (at, ...args) => report(offset + at, ...args)
      const status = checkData(element, code, tokens[start].index, types, audit)
      statuses.push(status)
      for (const part of items(start)) {
        if (word(part) !== '...') continue
        for (const extra of new Set(objects(part + 1))) {
          if (typeof extra === 'number' && extra !== start)
            statuses.push(checkData(element, code, tokens[extra].index, types, audit, true))
        }
      }
    }
    const status =
      statuses.length && statuses.every((s) => s === 'checked')
        ? 'checked'
        : statuses.some((s) => s === 'checked' || s === 'partial')
          ? 'partial'
          : (statuses[0] ?? 'dynamische waarde')
    record(index, status, element)
  }
}

export function checkBindings(file, text, context) {
  const module = context.modules.get(resolve(file))
  if (module) statements(text, 0, context, module)
  else
    for (const m of text.matchAll(/(<script\b[^>]*>)([\s\S]*?)<\/script>/gi)) {
      if (!m[1].includes('application/json'))
        statements(m[2], m.index + m[1].length, context, flow(m[2], context.ids))
    }
}

export function checkData(element, text, start, types, report, patch = false) {
  const data = element.members.find((field) => field.name === 'data')
  const path = element.tagName + '.data'
  if (!data) {
    report(start, 'fout', path, 'deze tag heeft geen data-property')
    return 'checked'
  }
  return checkObject(
    text,
    start,
    types,
    data.type?.text?.replace(/ \| null$/, ''),
    path,
    report,
    0,
    patch,
  )
}
