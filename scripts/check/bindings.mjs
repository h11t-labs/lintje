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

export function checkEvent(elements, element, name, index, report) {
  if (element.events?.some((event) => event.name === name)) return
  // A composite can document an event that bubbles out of a child it draws.
  if (
    element.description?.includes('`' + name + '`') &&
    element.draws?.some((tag) =>
      elements.get(tag)?.events?.some((event) => event.name === name && !event.description),
    )
  )
    return
  report(
    index,
    'hint',
    name,
    `<${element.tagName}> stuurt dit event niet zelf. Luister je naar een kind?`,
  )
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

const isDataTarget = (node) =>
  node.type === 'MemberExpression' && !node.computed && node.property.name === 'data'

/** Whether a use of an object only reads it. Whatever else gets hold of it may fill it in. */
function readsOnly(reference, value, ids) {
  let path = reference
  while (TYPED.has(path.parent.type)) path = path.parentPath
  const { parent } = path
  // A copy shares what is nested in it.
  if (parent.type === 'SpreadElement')
    return !value.properties?.some((field) =>
      /^(Object|Array)Expression$/.test(untyped(field.value)?.type),
    )
  if (parent.type === 'AssignmentExpression' && parent.right === path.node)
    return (
      parent.operator === '=' &&
      isDataTarget(parent.left) &&
      Boolean(tagOf(path.parentPath.get('left.object'), ids))
    )
  let deep = false
  while (
    TYPED.has(path.parent.type) ||
    (/^(Optional)?MemberExpression$/.test(path.parent.type) && path.parent.object === path.node)
  ) {
    deep ||= !TYPED.has(path.parent.type)
    path = path.parentPath
  }
  if (!deep) return false
  // A member that is compared, tested or put in a string stays as it is; any other use may pass
  // it on, as `data.chart || {}` does.
  const use = path.parent
  if (use.type === 'UnaryExpression') return use.operator !== 'delete'
  return (
    /^(BinaryExpression|TemplateLiteral)$/.test(use.type) ||
    (/^(IfStatement|ConditionalExpression)$/.test(use.type) && path.key === 'test')
  )
}

/** Whether the script takes a field off the object again: which ones are left is not known. */
function loses(from) {
  const binding = constant(untypedPath(from))
  return Boolean(
    binding?.referencePaths.some((use) => use.findParent(isDelete)?.isUnaryExpression()),
  )
}

const isDelete = (path) =>
  path.isStatement() || (path.isUnaryExpression() && path.node.operator === 'delete')

/** Whether the script may change the object a name stands for after its declaration. */
function changes(from, value, ids) {
  const binding = constant(untypedPath(from))
  return Boolean(binding) && !binding.referencePaths.every((use) => readsOnly(use, value, ids))
}

/** What is left to say of an object that changes later: the names it has, not what is missing. */
function loosen(value) {
  if (Array.isArray(value)) return value.map(loosen)
  if (!value || typeof value !== 'object') return unknown
  const open = Object.create(null)
  for (const key of Object.keys(value)) open[key] = loosen(value[key])
  open[spread] = true
  return open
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

function literal(typed, code) {
  const node = untyped(typed)
  if (!node) return unknown
  switch (node.type) {
    case 'StringLiteral':
      return node.value.includes(FILLED_IN) ? unknown : node.value
    case 'NumericLiteral':
    case 'BooleanLiteral':
      return node.value
    case 'NullLiteral':
      return null
    case 'ArrayExpression':
      return node.elements.map((element) => literal(element, code))
    case 'ObjectExpression': {
      const data = Object.create(null)
      // A template statement may add fields, or leave some out.
      if (code.slice(node.start, node.end).includes('/*' + FILLED_IN)) data[spread] = true
      for (const field of node.properties) {
        const key = field.key?.name ?? field.key?.value
        if (field.computed || field.type !== 'ObjectProperty' || String(key).includes(FILLED_IN))
          data[spread] = true
        else data[key] = literal(field.value, code)
      }
      return data
    }
    default:
      return unknown
  }
}

function script(code, offset, file, { ids, elements, events, types, report, record }) {
  let ast
  try {
    ast = parse(code, {
      sourceType: 'unambiguous',
      plugins: file.endsWith('.ts') ? ['typescript'] : ['typescript', 'jsx'],
    })
  } catch (error) {
    report(offset + (error.pos ?? 0), 'hint', 'script overgeslagen', error.message)
    return
  }
  traverse.default(ast, {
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
      const value = declaration(path.get('right'))
      const at = offset + left.start
      const status = !element
        ? 'tag onbekend'
        : value?.type !== 'ObjectExpression' || loses(path.get('right'))
          ? 'dynamische waarde'
          : checkData(
              element,
              changes(path.get('right'), value, ids)
                ? loosen(literal(value, code))
                : literal(value, code),
              types,
              (field, why) => report(offset + value.start, 'fout', field, why),
            )
      record(at, status, element)
    },
    CallExpression(path) {
      const { callee, arguments: args } = path.node
      const name = args[0]?.value
      if (
        callee.type !== 'MemberExpression' ||
        callee.property.name !== 'addEventListener' ||
        !events.has(name)
      )
        return
      const element = elements.get(tagOf(path.get('callee.object'), ids))
      if (element) checkEvent(elements, element, name, offset + callee.start, report)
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
