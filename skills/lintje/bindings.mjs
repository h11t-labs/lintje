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

// Babel resolves lexical scope. Follow one immutable binding, never run host code.
function declaration(path) {
  if (!path.isIdentifier()) return path.node
  const binding = path.scope.getBinding(path.node.name)
  if (!binding?.constant) return path.node
  return binding.path.isVariableDeclarator() ? binding.path.node.init : binding.path.node
}

function tagOf(path, ids) {
  const node = declaration(path)
  const call = node?.type === 'TSNonNullExpression' ? node.expression : node
  if (call?.type !== 'CallExpression') return
  const target = call.arguments[0]?.value
  if (typeof target !== 'string') return
  let callee = call.callee
  if (callee.type === 'Identifier') {
    const binding = path.scope.getBinding(callee.name)
    if (!binding?.constant) return
    const fn = binding.path.isVariableDeclarator() ? binding.path.node.init : binding.path.node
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

function literal(node) {
  if (!node) return unknown
  switch (node.type) {
    case 'StringLiteral':
    case 'NumericLiteral':
    case 'BooleanLiteral':
      return node.value
    case 'NullLiteral':
      return null
    case 'ArrayExpression':
      return node.elements.map(literal)
    case 'ObjectExpression': {
      const data = Object.create(null)
      for (const field of node.properties) {
        if (field.computed || field.type !== 'ObjectProperty') data[spread] = true
        else data[field.key.name ?? field.key.value] = literal(field.value)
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
        : value?.type !== 'ObjectExpression'
          ? 'dynamische waarde'
          : checkData(element, literal(value), types, (field, why) =>
              report(offset + value.start, 'fout', field, why),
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

export function checkBindings(file, text, context) {
  if (/\.[cm]?[jt]sx?$/.test(file)) script(text, 0, file, context)
  else
    for (const m of text.matchAll(/(<script\b[^>]*>)([\s\S]*?)<\/script>/gi)) {
      if (!m[1].includes('application/json')) script(m[2], m.index + m[1].length, file, context)
    }
}
