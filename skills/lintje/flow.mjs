/** Index local bindings before resolving them: a helper can be called after its definition. */
export function flow(code, ids) {
  const pattern =
    /\/\/[^\n]*|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`|[\w$]+|===?|=>|\.\.\.|\S/g
  const tokens = []
  const stack = []
  for (const m of code.matchAll(pattern)) {
    const word = m[0]
    if (word.startsWith('//')) continue
    const token = { word, index: m.index }
    if (['(', '[', '{'].includes(word)) stack.push(tokens.length)
    if ([')', ']', '}'].includes(word)) {
      const open = stack.pop()
      if (open !== undefined) {
        token.pair = open
        tokens[open].pair = tokens.length
      }
    }
    tokens.push(token)
  }
  const word = (i) => tokens[i]?.word
  const pair = (i) => tokens[i]?.pair
  function items(open) {
    const starts = []
    for (let i = open + 1; i < pair(open); i++) {
      if (i === open + 1 || word(i - 1) === ',') starts.push(i)
      if (pair(i) > i) i = pair(i)
    }
    return starts
  }
  function literal(i) {
    const value = word(i)
    if (value && /^['"`]/.test(value) && !/\\|\$\{/.test(value)) return value.slice(1, -1)
  }
  const scopes = [Object.create(null)]
  const scope = (i) => tokens[i]?.scope
  const binding = (i) => scope(i)?.[word(i)]
  const functions = []
  const exports = new Map()
  const imports = []
  const loops = []
  const inner = new Map()
  const declare = (i, name, value) => {
    if (!inner.has(i)) inner.set(i, Object.create(null))
    inner.get(i)[name] = value
  }
  const method = (i) => (word(i - 1) === '.' ? word(i) : binding(i)?.helper)
  function selector(i) {
    const target = literal(i + 2)
    if (!target || word(i + 1) !== '(' || word(i + 3) !== ')') return
    switch (method(i)) {
      case 'getElementById':
        return ids.get(target)
      case 'querySelector':
      case 'querySelectorAll':
        return target.startsWith('#') ? ids.get(target.slice(1)) : target
      case 'createElement':
        return target
    }
  }
  // One binding per lexical block. Destructuring and list callbacks share the list's tag.
  for (const [i, t] of tokens.entries()) {
    const current = scopes.at(-1)
    t.scope = current
    if (t.word === '{') scopes.push(Object.assign(Object.create(current), inner.get(i)))
    if (t.word === '}' && scopes.length > 1) scopes.pop()
    if (t.word === 'import' && word(i + 1) === '{' && word(pair(i + 1) + 1) === 'from') {
      const source = literal(pair(i + 1) + 2)
      for (const p of items(i + 1)) {
        const name = word(p)
        const local = word(p + 1) === 'as' ? word(p + 2) : name
        current[local] = { calls: [] }
        imports.push({ name, source, binding: current[local] })
      }
    }
    if (t.word === 'function' && word(i + 2) === '(') {
      const body = pair(i + 2) + 1
      const fn = { body, calls: [] }
      current[word(i + 1)] = fn
      functions.push(fn)
      if (word(i - 1) === 'export') exports.set(word(i + 1), fn)
      const params = items(i + 2)
      for (const [n, p] of params.entries())
        if (/^[\w$]+$/.test(word(p)))
          declare(body, word(p), { fn, n, initial: word(p + 1) === '=' ? p + 2 : undefined })
      if (
        word(body + 1) === 'return' &&
        word(body + 3) === '.' &&
        word(body + 6) === word(params[0]) &&
        word(body + 7) === ')' &&
        [';', '}'].includes(word(body + 8))
      )
        fn.helper = word(body + 4)
    }
    if (['const', 'let', 'var'].includes(t.word)) {
      if (word(i + 1) === '[' && word(pair(i + 1) + 1) === '=') {
        const source = pair(i + 1) + 2
        if (word(source + 2) === 'querySelectorAll')
          for (const p of items(i + 1)) current[word(p)] = { tag: selector(source + 2) }
      }
      if (word(i + 2) === 'of' && word(i + 5) === 'querySelectorAll') {
        const body = pair(i - 1) + 1
        if (word(body) === '{') declare(body, word(i + 1), { tag: selector(i + 5) })
      }
      if (word(i + 2) !== '=') continue
      const first = i + 3
      const b = { first }
      current[word(i + 1)] = b
      if (word(i - 1) === 'export') exports.set(word(i + 1), b)
      const arrow = word(first) === '(' ? pair(first) + 1 : first + 1
      if (word(arrow) === '=>') {
        const params = word(first) === '(' ? items(first) : [first]
        const body = word(arrow + 1) === '(' ? arrow + 2 : arrow + 1
        if (word(body) === '{') {
          b.calls = []
          if (body === arrow + 1) {
            b.body = body
            functions.push(b)
          }
          for (const [n, p] of params.entries())
            declare(body, word(p), { fn: b, n, initial: word(p + 1) === '=' ? p + 2 : undefined })
        }
        let start = arrow + 1
        if (word(start) === '(' && word(start + 1) === '{') b.result = start + 1
        if (word(start) === '{' && word(start + 1) === 'return') start += 2
        if (
          word(start + 1) === '.' &&
          word(start + 3) === '(' &&
          params.length === 1 &&
          word(start + 4) === word(params[0]) &&
          word(start + 5) === ')'
        )
          b.helper = word(start + 2)
      }
    }
    if (
      t.word === 'querySelectorAll' &&
      word(i + 5) === 'forEach' &&
      word(i + 7) === '(' &&
      word(pair(i + 7) + 1) === '=>'
    ) {
      const body = pair(i + 7) + 2
      const [item, index] = items(i + 7)
      loops.push({ body, end: pair(i + 6), item: word(item), index: word(index), tag: selector(i) })
    }
    if (
      t.word === 'map' &&
      word(i - 1) === '.' &&
      word(i + 3) === '[' &&
      word(pair(i + 2) + 1) === '=>'
    ) {
      const body = pair(i + 2) + 2
      for (const [column, p] of items(i + 3).entries())
        declare(word(body) === '(' ? body + 1 : body, word(p), { list: i - 2, column })
    }
  }
  for (const loop of loops) {
    for (let i = loop.body; i < loop.end; i++) {
      if (word(i) === loop.item || word(i) === loop.index) tokens[i].loop = loop
    }
  }
  for (const fn of functions) {
    const returns = []
    for (let i = fn.body + 1; i < pair(fn.body); i++) {
      if (word(i) === 'return') returns.push(i + 1)
      if (pair(i) > i) i = pair(i)
    }
    if (returns.length === 1) fn.result = returns[0]
  }
  for (const i of tokens.keys()) {
    if (word(i + 1) !== '(' || word(i - 1) === 'function' || word(i - 1) === '.') continue
    binding(i)?.calls?.push(items(i + 1))
  }

  function argumentsOf(b) {
    return [...new Set(b.fn.calls.map((args) => args[b.n] ?? b.initial))]
  }
  // Stop following an argument when a recursive call leads back to the same expression.
  const visiting = new Set()
  function follow(i, depth, read, unknown) {
    if (depth > 10 || !tokens[i] || visiting.has(i)) return unknown
    visiting.add(i)
    const result = read(i, depth)
    visiting.delete(i)
    return result
  }
  function tag(i, depth = 0) {
    return follow(i, depth, tagAt, undefined)
  }
  function tagAt(i, depth) {
    const b = binding(i)
    if (
      word(i + 1) === '.' &&
      ['querySelector', 'createElement', 'getElementById'].includes(word(i + 2))
    )
      return selector(i + 2)
    if (word(i + 1) === '(') return selector(i) ?? tag(b?.result, depth + 1)
    if (
      word(i) === '[' &&
      word(i + 1) === '...' &&
      word(i + 4) === 'querySelectorAll' &&
      word(pair(i) + 2) === 'find'
    )
      return selector(i + 4)
    if (tokens[i].loop?.item === word(i)) return tokens[i].loop.tag
    if (b?.fn) {
      const possible = new Set([
        ...(b.fn.incoming?.[b.n] ?? []),
        ...argumentsOf(b).map((at) => tag(at, depth + 1)),
      ])
      if (possible.size === 1) return [...possible][0]
      return
    }
    return b?.tag ?? tag(b?.first, depth + 1)
  }
  function receiver(end) {
    if (word(end) === '!') end--
    if (word(end) === ')') return tag(pair(end) - 1)
    if (word(end - 1) !== '.') return tag(end)
  }
  // Each object is checked at its own source location. An unknown alternative keeps the
  // assignment partial, even if every other call supplies a readable object.
  function objects(i, depth = 0) {
    return follow(i, depth, objectsAt, [undefined])
  }
  function objectsAt(i, depth) {
    if (word(i + 1) === '.' || word(i + 1) === '?') return [undefined]
    if (word(i) === '{') return [i]
    const b = binding(i)
    if (!b) return [undefined]
    if (word(i + 1) === '(') return b.external ? [b.external] : objects(b.result, depth + 1)
    if (b.fn) {
      if (word(i + 1) === '[' && tokens[i + 2]?.loop?.index === word(i + 2)) {
        return argumentsOf(b).flatMap((at) =>
          word(at) === '[' ? items(at).flatMap((p) => objects(p, depth + 1)) : [undefined],
        )
      }
      return argumentsOf(b).flatMap((at) => objects(at, depth + 1))
    }
    if (b.list !== undefined) {
      const rows = items(binding(b.list)?.first)
      return rows.flatMap((row) => objects(items(row)[b.column], depth + 1))
    }
    if (word(i + 1) === '[' && word(b.first) === '[' && /^\d+$/.test(word(i + 2))) {
      const list = items(b.first)
      const n = Number(word(i + 2))
      if (list.slice(0, n + 1).some((p) => word(p) === '...')) return [undefined]
      return objects(list[n], depth + 1)
    }
    return objects(b.first, depth + 1)
  }
  return { tokens, word, literal, receiver, objects, items, tag, exports, imports }
}

// A host can declare the relation between a dynamic selector and its patches in a catalogue.
// Follow only literal tags and object fields of the supplied records.
export function patches(module, tagKey, listKey, dataKey) {
  const { tokens, word, literal, items, objects } = module
  const result = []
  const field = (open, key) => items(open).find((p) => word(p) === key && word(p + 1) === ':')
  for (const [i, t] of tokens.entries()) {
    if (t.word !== '{') continue
    const name = literal(field(i, tagKey) + 2)
    if (!name?.startsWith('lintje-')) continue
    const list = field(i, listKey) + 2
    const start = word(list) === '[' ? list : tokens[list]?.scope[word(list)]?.first
    if (word(start) !== '[') continue
    for (const entry of items(start)) {
      if (word(entry) !== '{') continue
      const value = field(entry, dataKey)
      if (value === undefined) continue
      for (const at of objects(value + 2))
        if (typeof at === 'number') result.push({ name, at: tokens[at].index })
    }
  }
  return result
}
