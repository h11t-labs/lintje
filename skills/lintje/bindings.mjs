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

function literal(value) {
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

function checkObject(text, start, types, typeName, path, report, depth = 0) {
  const type = types[typeName]
  if (!type || depth > 12 || !['interface', 'union'].includes(type.kind)) return
  const parts = entries(text, start)
  if (!parts) return
  const fields = new Map()
  let dynamic = false
  for (const part of parts) {
    const [key, colon, value] = part
    const name = key.word.replace(/^['"]|['"]$/g, '')
    if (!/^[\w$-]+$/.test(name) || (colon && colon.word !== ':')) dynamic = true
    else fields.set(name, { index: key.index, value: part.length === 3 ? value : undefined })
  }
  let expected = fieldsOf(types, type)
  if (type.kind === 'union') {
    const key = fields.get(type.discriminant)
    const value = literal(key?.value)
    const variant = type.variants.find((v) => v.value === value)
    if (!variant) {
      if (value !== undefined || (!key && !dynamic))
        report(
          key?.index ?? start,
          'fout',
          path + '.' + type.discriminant,
          `kies uit ${type.variants.map((v) => v.value).join(', ')}`,
        )
      return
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
      (literal(value)?.trim() === '' || ['null', 'undefined'].includes(value?.word))
    )
      report(index, 'fout', path + '.' + name, 'geef een leesbare beschrijving')
  }
  if (!dynamic)
    for (const field of schema.values()) {
      if (!field.optional && !fields.has(field.name))
        report(start, 'fout', path + '.' + field.name, `verplicht in ${typeName}`)
    }
}

export function checkBindings(text, ids, elements, events, types, report) {
  const selector = String.raw`document\.(getElementById|querySelector|createElement)\(\s*['"](#?[\w-]+)['"]\s*\)`
  const resolve = (method, target) =>
    method === 'getElementById'
      ? ids.get(target)
      : target.startsWith('#')
        ? ids.get(target.slice(1))
        : target
  const bindings = new Map()
  for (const m of text.matchAll(
    new RegExp(String.raw`\b(?:const|let|var)\s+([\w$]+)\s*=\s*${selector}`, 'g'),
  )) {
    const tag = resolve(m[2], m[3])
    bindings.set(m[1], bindings.has(m[1]) ? null : tag)
  }
  const use = new RegExp(
    String.raw`(?:${selector}|(?<![.\w$])([\w$]+))\s*!?\s*\.\s*(?:addEventListener\(\s*['"\x60](lintje-[\w-]+)['"\x60]|data\s*=\s*\{)`,
    'g',
  )
  for (const m of text.matchAll(use)) {
    const element = elements.get(m[3] ? bindings.get(m[3]) : resolve(m[1], m[2]))
    if (!element) continue
    if (m[4]) {
      if (events.has(m[4])) checkEvent(element, m[4], m.index, report)
      continue
    }
    checkData(element, text, m.index + m[0].length - 1, types, report)
  }
}

export function checkData(element, text, start, types, report) {
  const data = element.members.find((field) => field.name === 'data')
  const path = element.tagName + '.data'
  if (!data) report(start, 'fout', path, 'deze tag heeft geen data-property')
  else checkObject(text, start, types, data.type?.text?.replace(/ \| null$/, ''), path, report)
}
