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
  if (!type || depth > 12 || !['interface', 'union'].includes(type.kind)) return 'onbekend datatype'
  const parts = entries(text, start)
  if (!parts) return 'object niet leesbaar'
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
      (literal(value)?.trim() === '' || ['null', 'undefined'].includes(value?.word))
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

// Only recognise wrappers that pass their sole parameter straight to a DOM lookup.
const HELPER =
  /^(?:\(([\w$]+)\)|([\w$]+))\s*=>\s*(?:\{\s*return\s+)?(?:[\w$]+)\.(getElementById|querySelector)\(\s*([\w$]+)\s*\)\s*(?=;|\n|\}|$)/
const FUNCTION =
  /^function\s+([\w$]+)\s*\(\s*([\w$]+)\s*\)\s*\{\s*return\s+[\w$]+\.(getElementById|querySelector)\(\s*([\w$]+)\s*\)\s*;?\s*\}/

function lookup(method, target, ids) {
  if (!target) return
  if (method === 'getElementById') return ids.get(target)
  if (method === 'querySelector') return target.startsWith('#') ? ids.get(target.slice(1)) : target
  if (method === 'createElement') return target
}

function receiver(tokens, end, scope, ids) {
  if (tokens[end]?.word === '!') end--
  if (tokens[end]?.word !== ')')
    return tokens[end - 1]?.word === '.' ? undefined : scope[tokens[end]?.word]?.tag
  if (tokens[end - 2]?.word !== '(') return
  const name = tokens[end - 3]?.word
  const method = tokens[end - 4]?.word === '.' ? name : scope[name]?.helper
  return lookup(method, literal(tokens[end - 1]), ids)
}

// Scan statements without treating documentation strings, markup and comments as assignments.
function statements(code, offset, ids, elements, events, types, report, record) {
  const pattern =
    /\/\/[^\n]*|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`|[\w$]+|===?|=>|[^\s]/g
  const tokens = []
  for (const m of code.matchAll(pattern)) {
    if (!m[0].startsWith('//')) tokens.push({ word: m[0], index: m.index })
  }
  // Each block inherits lookups until a local declaration shadows them.
  const scopes = [Object.create(null)]
  const word = (i) => tokens[i]?.word
  for (const [i, t] of tokens.entries()) {
    const scope = scopes.at(-1)
    if (t.word === '{') scopes.push(Object.create(scope))
    if (t.word === '}' && scopes.length > 1) scopes.pop()
    if (t.word === 'function') {
      const fn = FUNCTION.exec(code.slice(t.index))
      if (word(i + 1)) scope[word(i + 1)] = fn && fn[2] === fn[4] ? { helper: fn[3] } : {}
    }
    if (['const', 'let', 'var'].includes(t.word) && word(i + 2) === '=' && tokens[i + 3]) {
      const start = tokens[i + 3].index
      const helper = HELPER.exec(code.slice(start))
      const binding = {}
      if (helper && (helper[1] ?? helper[2]) === helper[4]) binding.helper = helper[3]
      else if (t.word === 'const' && word(i + 3) === '{') binding.object = start
      else {
        const first = i + 3
        // A single call, optionally qualified by its DOM root, or another bound name.
        const end =
          word(first + 1) === '.' ? first + 5 : word(first + 1) === '(' ? first + 3 : first
        if (
          (end === first || word(end) === ')') &&
          !['.', '?', '[', '&', '|'].includes(word(end + 1))
        )
          binding.tag = receiver(tokens, end, scope, ids)
      }
      scope[word(i + 1)] = binding
    }
    if (t.word !== '.') continue
    const event =
      word(i + 1) === 'addEventListener' && word(i + 2) === '(' && literal(tokens[i + 3])
    const assignment = word(i + 1) === 'data' && word(i + 2) === '='
    if (!assignment && !event) continue
    const element = elements.get(receiver(tokens, i - 1, scope, ids))
    const index = offset + t.index
    if (event) {
      if (element && events.has(event)) checkEvent(element, event, index, report)
      continue
    }
    const value = tokens[i + 3]
    let start
    if (value?.word === '{') start = value.index
    else if (
      !tokens[i + 4] ||
      [';', ')', '}', ','].includes(word(i + 4)) ||
      code.slice(value.index, tokens[i + 4].index).includes('\n')
    )
      start = scope[value?.word]?.object
    const status = !element
      ? 'tag onbekend'
      : start === undefined
        ? 'dynamische waarde'
        : checkData(element, code, start, types, (at, ...args) => report(offset + at, ...args))
    record(index, status, element)
  }
}

export function checkBindings(file, text, ...args) {
  if (/\.[cm]?[jt]sx?$/.test(file)) statements(text, 0, ...args)
  else
    for (const m of text.matchAll(/(<script\b[^>]*>)([\s\S]*?)<\/script>/gi)) {
      if (!m[1].includes('application/json')) statements(m[2], m.index + m[1].length, ...args)
    }
}

export function checkData(element, text, start, types, report) {
  const data = element.members.find((field) => field.name === 'data')
  const path = element.tagName + '.data'
  if (!data) {
    report(start, 'fout', path, 'deze tag heeft geen data-property')
    return 'checked'
  }
  return checkObject(text, start, types, data.type?.text?.replace(/ \| null$/, ''), path, report)
}
