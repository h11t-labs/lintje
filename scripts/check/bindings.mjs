import { parse } from '@babel/parser'
import traverse from '@babel/traverse'
import { checkData, spread, unknown } from './data.mjs'

export function tagIds(sources, tagsIn) {
  const ids = new Map()
  for (const { text } of sources)
    for (const { name, attributes } of tagsIn(text)) {
      const id = attributes.find((a) => a.name === 'id')?.value
      if (id) ids.set(id, ids.has(id) && ids.get(id) !== name ? null : name)
    }
  return ids
}

const TYPED = new Set([
  'TSAsExpression',
  'TSSatisfiesExpression',
  'TSNonNullExpression',
  'TSTypeAssertion',
])

/** The expression inside `x as T`, `x satisfies T` and `x!`: a type changes no value. */
function untyped(node) {
  while (TYPED.has(node?.type)) node = node.expression
  return node
}

function untypedPath(path) {
  while (TYPED.has(path.node?.type)) path = path.get('expression')
  return path
}

/** The one binding a name has for good, or nothing. */
function constant(path) {
  const binding = path.isIdentifier() && path.scope.getBinding(path.node.name)
  return binding && binding.constant ? binding : undefined
}

// Babel resolves lexical scope. Follow one immutable binding, never run host code.
function declaration(from) {
  const path = untypedPath(from)
  const binding = constant(path)
  if (!binding) return path.node
  if (!binding.path.isVariableDeclarator()) return binding.path.node
  // `const { data } = source` names a part of what is on the right.
  return binding.path.node.id.type === 'Identifier' ? untyped(binding.path.node.init) : path.node
}

// Only earlier uses in the same function can affect this assignment. A callback may run
// at any time, so stay conservative across function boundaries.
function dataAt(right, value, code) {
  if (value?.type !== 'ObjectExpression') return unknown
  const source = untypedPath(right)
  const binding = constant(source)
  let mutable = false
  for (const use of binding?.referencePaths ?? []) {
    if (use.node === source.node) continue
    if (
      use.node.start > source.node.start &&
      use.getFunctionParent() === source.getFunctionParent()
    )
      continue
    let path = use
    while (
      TYPED.has(path.parent.type) ||
      (path.key === 'object' &&
        (path.parentPath.isMemberExpression() || path.parentPath.isOptionalMemberExpression()))
    ) {
      path = path.parentPath
    }
    const parent = path.parent
    if (parent.type === 'UnaryExpression' && parent.operator === 'delete') return unknown
    if (
      path.key === 'test' ||
      parent.type === 'BinaryExpression' ||
      parent.type === 'UnaryExpression' ||
      parent.type === 'TemplateLiteral'
    )
      continue
    // A spread only shares nested objects and arrays.
    if (
      parent.type === 'SpreadElement' &&
      !value.properties.some((field) =>
        /^(Object|Array)Expression$/.test(untyped(field.value)?.type),
      )
    )
      continue
    mutable = true
  }
  return literal(value, code, mutable)
}

function tagOf(path, ids) {
  const call = declaration(path)
  if (call?.type !== 'CallExpression') return
  const target = call.arguments[0]?.value
  if (typeof target !== 'string') return
  let callee = call.callee
  if (callee.type === 'Identifier') {
    const binding = path.scope.getBinding(callee.name)
    if (!binding?.constant) return
    const fn = binding.path.isVariableDeclarator()
      ? untyped(binding.path.node.init)
      : binding.path.node
    const body = fn?.body
    const result =
      body?.type === 'BlockStatement' && body.body.length === 1 ? body.body[0].argument : body
    if (
      result?.type !== 'CallExpression' ||
      fn.params.length !== 1 ||
      result.arguments[0]?.type !== 'Identifier' ||
      result.arguments[0].name !== fn.params[0].name
    )
      return
    callee = result.callee
  }
  if (callee.type !== 'MemberExpression' || callee.computed) return
  switch (callee.property.name) {
    case 'getElementById':
      return ids.get(target)
    case 'querySelector':
      return target.startsWith('#') ? ids.get(target.slice(1)) : target
    case 'createElement':
      return target
  }
}

function literal(typed, code, mutable) {
  const node = untyped(typed)
  if (!node || (mutable && !['ArrayExpression', 'ObjectExpression'].includes(node.type)))
    return unknown
  switch (node.type) {
    case 'StringLiteral':
      return node.value.includes(FILLED_IN) ? unknown : node.value
    case 'NumericLiteral':
    case 'BooleanLiteral':
      return node.value
    case 'NullLiteral':
      return null
    case 'ArrayExpression':
      return node.elements.map((element) => literal(element, code, mutable))
    case 'ObjectExpression': {
      const data = Object.create(null)
      // A template statement may add fields, or leave some out.
      if (mutable || code.slice(node.start, node.end).includes('/*' + FILLED_IN))
        data[spread] = true
      for (const field of node.properties) {
        const key = field.key?.name ?? field.key?.value
        if (field.computed || field.type !== 'ObjectProperty' || String(key).includes(FILLED_IN))
          data[spread] = true
        else data[key] = literal(field.value, code, mutable)
      }
      return data
    }
    default:
      return unknown
  }
}

/** JSX that other compilers build and Babel reads past: a bare `>` or `}` in text, `{a, b}`. */
const isReadableJsx = ({ reasonCode, message }) =>
  reasonCode === 'UnexpectedSequenceExpression' || /^Unexpected token `[>}]`/.test(message)

function syntaxTree(code, file) {
  const options = {
    sourceType: 'unambiguous',
    plugins: file.endsWith('.ts') ? ['typescript'] : ['typescript', 'jsx'],
  }
  try {
    return parse(code, options)
  } catch (error) {
    if (!isReadableJsx(error)) throw error
    // Only now: recovery keeps a classic script from being read again outside strict mode.
    const ast = parse(code, { ...options, errorRecovery: true })
    const other = ast.errors.find((found) => !isReadableJsx(found))
    if (other) throw other
    return ast
  }
}

function script(code, offset, file, { ids, elements, listener, types, report, record }) {
  let ast
  try {
    ast = syntaxTree(code, file)
  } catch (error) {
    report(offset + (error.pos ?? 0), 'hint', 'script overgeslagen', error.message)
    return
  }
  traverse(ast, {
    AssignmentExpression(path) {
      const { left, operator } = path.node
      if (
        operator !== '=' ||
        left.type !== 'MemberExpression' ||
        left.computed ||
        left.property.name !== 'data'
      )
        return
      const element = elements.get(tagOf(path.get('left.object'), ids))
      if (!element) return record(offset + left.start, 'tag onbekend')
      const right = path.get('right')
      const object = declaration(right)
      const value = dataAt(right, object, code)
      const status =
        value === unknown
          ? 'dynamische waarde'
          : checkData(element, value, types, (field, why) =>
              report(offset + object.start, 'fout', field, why),
            )
      record(offset + left.start, status, element)
    },
    'CallExpression|OptionalCallExpression'(path) {
      const { callee, arguments: args } = path.node
      const method = callee.type === 'Identifier' ? callee.name : callee.property?.name
      if (method !== 'addEventListener' && method !== 'removeEventListener') return
      const arg = args[0]
      const name =
        arg?.type === 'TemplateLiteral' && !arg.expressions.length
          ? arg.quasis[0].value.cooked
          : arg?.value
      if (typeof name !== 'string' || !name.startsWith('lintje-') || name.includes(FILLED_IN))
        return
      const element = callee.object && elements.get(tagOf(path.get('callee.object'), ids))
      listener(element, name, offset + callee.start)
    },
  })
}

/** A letter that stands for what a server template fills in. */
const FILLED_IN = 'ʘ'

/**
 * A page with its HTML comments blanked and its template tags as JavaScript: what prints a value
 * becomes a name, a statement becomes a comment. Every character keeps its place.
 */
function asScript(text) {
  const keep = (found, start, end = '') =>
    start + found.slice(start.length, found.length - end.length).replace(/[^\n]/g, ' ') + end
  return text
    .replace(/<!--[\s\S]*?-->/g, (found) => keep(found, ''))
    .replace(
      /\{\{[\s\S]*?\}\}|<%[=-][\s\S]*?%>|<\?(?:=|php\s+(?:echo|print)\b)[\s\S]*?\?>/g,
      (found) => keep(found, FILLED_IN),
    )
    .replace(/\{%[\s\S]*?%\}|\{#[\s\S]*?#\}|<%[\s\S]*?%>|<\?[\s\S]*?\?>/g, (found) =>
      found.length < 5 ? keep(found, '') : keep(found, '/*' + FILLED_IN, '*/'),
    )
}

/** A script without a type runs, and so does one with a JavaScript type; the rest is data. */
function runs(tag) {
  const attributes = new Map(
    [...tag.matchAll(/\s([^\s=>"']+)(?:\s*=\s*("[^"]*"|'[^']*'|[^\s>]+))?/g)].map((m) => [
      m[1].toLowerCase(),
      (m[2] ?? '').replace(/^["']|["']$/g, '').trim(),
    ]),
  )
  return (
    !attributes.has('src') &&
    /^(|module|(text|application)\/(javascript|ecmascript|typescript|babel|jsx))$/i.test(
      attributes.get('type') ?? '',
    )
  )
}

export function checkBindings(file, text, context) {
  if (/\.[cm]?[jt]sx?$/.test(file)) return script(text, 0, file, context)
  // What stands in a `<template>` waits for a script to copy it.
  let templates = 0
  for (const m of asScript(text).matchAll(
    /(<script\b[^>]*>)([\s\S]*?)<\/script>|<(\/?)template\b[^>]*>/gi,
  )) {
    if (!m[1]) templates = Math.max(0, templates + (m[3] ? -1 : 1))
    else if (!templates && runs(m[1])) script(m[2], m.index + m[1].length, file, context)
  }
}
