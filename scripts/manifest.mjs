/**
 * The tag reference, read from the source: a Custom Elements Manifest (schema 1.0.0) with every
 * tag's properties, attributes, events and slots. Nothing is written by hand, so it cannot go
 * stale. Plain JavaScript, so the build and the tests read one file.
 *
 * The parser is the one Vite's bundler carries (`rolldown`).
 */
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { basename, dirname, join, relative, resolve } from 'node:path'
import { parseSync } from 'rolldown/experimental'

const EVENT_NAME = /^lintje-[a-z0-9-]+$/
const SLOT = /<slot(?:\s+name=(?:"([a-z-]+)"|\$\{([^}]*)\}))?/g
const GLOBAL_TYPES = ['Record', 'Array', 'ReadonlyArray', 'Partial', 'Readonly', 'Pick', 'Omit']
const LIT_TYPE = {
  String: 'string',
  Number: 'number',
  Boolean: 'boolean',
  Array: 'array',
  Object: 'object',
}

function sourceFiles(dir, files = []) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) sourceFiles(path, files)
    else if (name.endsWith('.ts') && !name.endsWith('.test.ts') && !name.endsWith('.d.ts'))
      files.push(path)
  }
  return files
}

function walk(node, visit, parent, field) {
  if (!node || typeof node !== 'object') return
  if (Array.isArray(node)) {
    for (const child of node) walk(child, visit, parent, field)
    return
  }
  if (typeof node.type === 'string') visit(node, parent, field)
  for (const key in node) if (key !== 'type') walk(node[key], visit, node, key)
}

/** A JSDoc block as text: the stars and the indentation removed. */
const docText = (value) =>
  value
    .split('\n')
    .map((line) => line.replace(/^\s*\*? ?/, ''))
    .join('\n')
    .trim()

/** The `/** … *\/` that ends right before `start`, with at most `export` between. */
function docBefore(file, start) {
  const comment = file.docs.findLast((doc) => doc.end <= start)
  if (!comment || !/^\s*(export\s+)?$/.test(file.text.slice(comment.end, start))) return undefined
  return docText(comment.value.slice(1))
}

/** What a host may call or read besides the properties: the public members that carry a doc. */
function ownMethods(file, cls) {
  return cls.body.body.flatMap((member) => {
    if (member.type !== 'MethodDefinition' || member.static || member.key.type !== 'Identifier')
      return []
    if (member.accessibility === 'private' || member.accessibility === 'protected') return []
    if (member.kind !== 'method' && member.kind !== 'get') return []
    // An accessor for a reactive property (a deprecated alias) is read as that property.
    if (member.kind === 'get' && ownProperties(file, cls).some((p) => p.name === member.key.name))
      return []
    // A lifecycle callback is the browser's to call, not a host's.
    if (member.key.name.endsWith('Callback')) return []
    const description = docBefore(file, member.start)
    if (!description) return []
    const returns = member.value.returnType?.typeAnnotation
    const type = returns && file.text.slice(returns.start, returns.end).replace(/\s+/g, ' ')
    if (member.kind === 'get')
      return [{ kind: 'field', name: member.key.name, type, description, readonly: true }]
    const params = member.value.params.map((param) => file.text.slice(param.start, param.end))
    return [
      {
        kind: 'method',
        name: member.key.name,
        signature: `(${params.join(', ')})`,
        type,
        description,
      },
    ]
  })
}

const unwrap = (node) =>
  node && (node.type === 'TSAsExpression' || node.type === 'TSSatisfiesExpression')
    ? unwrap(node.expression)
    : node

const keyName = (node) => node.key?.name ?? node.key?.value

/**
 * A slot by its literal name, or one per item of the data when the name is bound (`<slot
 * name=${tab.value}>`): the reference then says so instead of the default slot.
 */
function slotOf(name, expression) {
  if (expression === undefined) return { name: name ?? '' }
  const field = /([a-z]+)\s*$/i.exec(expression)?.[1] ?? 'value'
  return { name: `<${field}>`, description: `One slot per item, named by its \`${field}\`.` }
}

/** One parsed module: its classes, the tags it defines, the events it sends, its slots. */
function readModule(path) {
  const text = readFileSync(path, 'utf8')
  const { program, comments } = parseSync(path, text)
  const file = {
    path,
    text,
    docs: comments.filter((c) => c.type === 'Block' && c.value.startsWith('*')),
    classes: [],
    aliases: new Map(),
    exportedTypes: new Set(),
    tags: [],
    events: new Map(),
    dynamicEvents: false,
    literals: new Set(),
    slots: [...text.matchAll(SLOT)].map(([, name, expression]) => slotOf(name, expression)),
  }
  const header = file.docs[0]
  file.header = header && header.start < 10 ? docText(header.value.slice(1)) : undefined
  // What the module declares, to read an event's name and detail by their types.
  const types = {
    aliases: new Map(),
    returns: new Map(),
    getters: new Map(),
    bindings: [],
    functions: [],
  }
  const calls = []

  walk(program, (node, parent, field) => {
    if (node.type === 'ClassDeclaration' && node.id) file.classes.push(node)
    if (node.type === 'ExportNamedDeclaration' && node.declaration?.type.startsWith('TS'))
      if (node.declaration.id) file.exportedTypes.add(node.declaration.id.name)
    if (node.type === 'TSTypeAliasDeclaration') {
      types.aliases.set(node.id.name, node.typeAnnotation)
      const alias = text
        .slice(node.typeAnnotation.start, node.typeAnnotation.end)
        .replace(/\s+/g, ' ')
      if (alias.length <= 120) file.aliases.set(node.id.name, alias.replace(/^\| /, ''))
    }
    collectTypes(types, node)
    // An object key is a class name (`classMap`), and a name ending in `-` is a prefix to test.
    if (
      node.type === 'Literal' &&
      typeof node.value === 'string' &&
      EVENT_NAME.test(node.value) &&
      !node.value.endsWith('-') &&
      !(parent?.type === 'Property' && field === 'key')
    )
      file.literals.add(node.value)
    if (node.type !== 'CallExpression') return
    const callee = node.callee
    if (callee.type === 'Identifier' && callee.name === 'define') {
      const [tag, cls] = node.arguments
      if (tag?.type === 'Literal' && cls?.type === 'Identifier')
        file.tags.push([tag.value, cls.name])
    }
    const method = callee.type === 'MemberExpression' ? callee.property?.name : undefined
    if (['followLink', 'emit', 'emitLocal', 'emitOwn'].includes(method)) calls.push([method, node])
  })

  // After the walk, so a call may use a type the module declares further down.
  const resolve = (node) => detailText(text, types, unwrap(node), node.start)
  for (const [method, node] of calls) {
    if (method === 'followLink') {
      // A link the reader chose: cancelable, `newTab` on a modifier click, or the caller's detail.
      const own = node.arguments[2]
      const payload =
        !own || (own.type === 'Identifier' && own.name === 'undefined')
          ? '{ href, newTab? }'
          : resolve(own)
      if (!file.events.has('lintje-navigate'))
        file.events.set('lintje-navigate', { composed: true, detail: payload })
      continue
    }
    const [name, detail] = node.arguments
    const names = name?.type === 'Literal' ? [name.value] : eventNames(types, name)
    if (!names) {
      file.dynamicEvents = true
      continue
    }
    for (const value of names) {
      const known = file.events.get(value) ?? { composed: false, detail: undefined }
      if (method === 'emit') known.composed = true
      if (method === 'emitOwn') known.own = true
      if (!known.detail && detail) known.detail = resolve(detail)
      file.events.set(value, known)
    }
  }
  return file
}

/** The functions, the typed or initialised bindings and the return types a module declares. */
function collectTypes(types, node) {
  const annotated = (id) => id?.typeAnnotation?.typeAnnotation
  if (
    node.type === 'FunctionExpression' ||
    node.type === 'FunctionDeclaration' ||
    node.type === 'ArrowFunctionExpression'
  ) {
    types.functions.push(node)
    for (const param of node.params) {
      const id = param.type === 'AssignmentPattern' ? param.left : param
      if (id.type === 'Identifier')
        types.bindings.push({ name: id.name, start: id.start, type: annotated(id) })
    }
  }
  // A field is read as `this.name`, like a getter.
  if (node.type === 'PropertyDefinition' && !node.static && node.key.type === 'Identifier') {
    const type = annotated(node)
    if (type) types.getters.set(node.key.name, [...(types.getters.get(node.key.name) ?? []), type])
  }
  if (node.type === 'VariableDeclarator' && node.id.type === 'Identifier')
    types.bindings.push({
      name: node.id.name,
      start: node.id.start,
      type: annotated(node.id),
      init: node.init,
    })
  const fn = node.type === 'MethodDefinition' ? node.value : node
  const id = node.type === 'MethodDefinition' ? node.key : node.id
  if (
    (node.type === 'MethodDefinition' || node.type === 'FunctionDeclaration') &&
    fn.returnType &&
    id?.type === 'Identifier'
  ) {
    // A getter is read as `this.name`, a method is called: they are found by different nodes.
    const map = node.kind === 'get' ? types.getters : types.returns
    map.set(id.name, [...(map.get(id.name) ?? []), fn.returnType.typeAnnotation])
  }
}

/** The binding a name at `at` refers to: the nearest one before it, in a scope around it. */
function bindingAt(types, name, at) {
  const scope = (start) =>
    types.functions
      .filter((fn) => fn.start <= start && start < fn.end)
      .reduce((inner, fn) => (!inner || fn.start > inner.start ? fn : inner), undefined)
  return types.bindings
    .filter((binding) => binding.name === name && binding.start < at)
    .filter((binding) => {
      const around = scope(binding.start)
      return !around || (around.start <= at && at < around.end)
    })
    .reduce((last, binding) => (!last || binding.start > last.start ? binding : last), undefined)
}

/** A type as a host reads it: the keys of an object type, a short named type, or nothing. */
function typeName(text, node) {
  if (node?.type === 'TSTypeLiteral') {
    const keys = node.members.map((member) =>
      member.type === 'TSPropertySignature' && !member.computed
        ? `${keyName(member)}${member.optional ? '?' : ''}`
        : undefined,
    )
    return keys.every(Boolean) ? `{ ${keys.join(', ')} }` : undefined
  }
  if (node?.type === 'TSNullKeyword') return 'null'
  if (node?.type === 'TSUnionType') {
    const names = node.types.map((member) => typeName(text, member))
    return names.every(Boolean) ? names.join(' | ') : undefined
  }
  if (node?.type !== 'TSTypeReference') return undefined
  const source = text.slice(node.start, node.end)
  return source.length <= 60 && !source.includes('\n') ? source : undefined
}

/** The one type all the declarations of a name agree on. */
function agreed(text, declared = []) {
  const named = new Set(declared.map((type) => typeName(text, type)))
  return named.size === 1 ? [...named][0] : undefined
}

/** The type the module declares for an expression: its annotation or its method's return type. */
function typeOf(text, types, node, at, depth = 0) {
  node = unwrap(node)
  if (!node || depth > 4) return undefined
  if (node.type === 'Identifier') {
    const binding = bindingAt(types, node.name, at)
    if (!binding) return undefined
    if (binding.type) return typeName(text, binding.type)
    return binding.init && typeOf(text, types, binding.init, binding.start, depth + 1)
  }
  const own = (member) =>
    member.type === 'MemberExpression' && member.object.type === 'ThisExpression'
      ? member.property?.name
      : undefined
  if (node.type === 'MemberExpression') return agreed(text, types.getters.get(own(node)))
  if (node.type !== 'CallExpression') return undefined
  const callee = node.callee
  const name = callee.type === 'Identifier' ? callee.name : own(callee)
  return agreed(text, types.returns.get(name))
}

/** The names an event name that is no literal can take: the members of its union of strings. */
function eventNames(types, node) {
  const literals = (type, depth = 0) => {
    if (type?.type === 'TSTypeReference' && type.typeName.type === 'Identifier')
      return depth < 4 ? literals(types.aliases.get(type.typeName.name), depth + 1) : undefined
    const members = type?.type === 'TSUnionType' ? type.types : [type]
    const names = members.map((member) =>
      member?.type === 'TSLiteralType' && typeof member.literal.value === 'string'
        ? member.literal.value
        : undefined,
    )
    return names.every((name) => name && EVENT_NAME.test(name)) ? names : undefined
  }
  if (node?.type === 'TSAsExpression') return literals(node.typeAnnotation)
  if (node?.type !== 'Identifier') return undefined
  return literals(bindingAt(types, node.name, node.start)?.type)
}

/** What an event carries: the keys of an object, or the type the module declares for it. */
function detailText(text, types, node, at) {
  if (node.type === 'ObjectExpression') {
    const keys = node.properties.map((p) => {
      if (p.type === 'SpreadElement') return '…'
      return p.computed ? `[${text.slice(p.key.start, p.key.end)}]` : keyName(p)
    })
    return `{ ${keys.join(', ')} }`
  }
  return typeOf(text, types, node, at)
}

/** The reactive properties a class declares itself, in the order of `static properties`. */
function ownProperties(file, cls) {
  const members = cls.body.body.filter((m) => m.type === 'PropertyDefinition')
  const declared = unwrap(members.find((m) => m.static && keyName(m) === 'properties')?.value)
  if (declared?.type !== 'ObjectExpression') return []
  // A private `#busy` shares its name with the property `busy`, not its declaration.
  const fields = new Map(
    members
      .filter((m) => !m.static && m.key.type !== 'PrivateIdentifier')
      .map((m) => [keyName(m), m]),
  )
  // A property may be a getter/setter pair instead of a field; its doc sits on either half.
  const accessors = cls.body.body.filter(
    (m) => m.type === 'MethodDefinition' && !m.static && (m.kind === 'get' || m.kind === 'set'),
  )
  const accessorOf = (name) => accessors.filter((m) => keyName(m) === name)

  return declared.properties.flatMap((entry) => {
    const name = keyName(entry)
    const options = Object.fromEntries(
      (entry.value?.properties ?? []).map((option) => [keyName(option), option.value]),
    )
    if (!name || options.state?.value === true) return []
    const field = fields.get(name)
    const pair = accessorOf(name)
    const annotation =
      field?.typeAnnotation?.typeAnnotation ??
      pair.find((m) => m.kind === 'get')?.value.returnType?.typeAnnotation
    const initial = field?.value && file.text.slice(field.value.start, field.value.end)
    const attribute =
      options.attribute?.value === false
        ? undefined
        : (options.attribute?.value ?? name.toLowerCase())
    return [
      {
        name,
        type: annotation
          ? file.text.slice(annotation.start, annotation.end).replace(/\s+/g, ' ')
          : (LIT_TYPE[options.type?.name] ?? 'unknown'),
        default: initial && initial.length <= 40 && !initial.includes('\n') ? initial : undefined,
        attribute,
        reflects: options.reflect?.value === true || undefined,
        description: field
          ? docBefore(file, field.start)
          : pair.map((m) => docBefore(file, m.start)).find(Boolean),
      },
    ]
  })
}

/** The start values a class gives fields it does not declare in its own `static properties`. */
function overriddenDefaults(file, cls) {
  const own = new Set(ownProperties(file, cls).map((property) => property.name))
  return cls.body.body
    .filter((m) => m.type === 'PropertyDefinition' && !m.static && m.value && m.override)
    .map((m) => [keyName(m), file.text.slice(m.value.start, m.value.end)])
    .filter(([name, initial]) => !own.has(name) && initial.length <= 40 && !initial.includes('\n'))
}

export function buildManifest(srcDir) {
  const root = resolve(srcDir)
  const files = sourceFiles(root).map(readModule)
  const classes = new Map()
  for (const file of files) for (const cls of file.classes) classes.set(cls.id.name, { file, cls })
  // A named union says more written out: `ButtonSize` → `'regular' | 'compact' | 'chrome'`.
  const aliases = new Map(files.flatMap((file) => [...file.aliases]))
  const tagNames = new Set(files.flatMap((file) => file.tags.map(([tag]) => tag)))
  // A detail named after a type no host can import says nothing: then the event is bare.
  const named = new Set([...GLOBAL_TYPES, ...files.flatMap((file) => [...file.exportedTypes])])
  const detailOf = (detail) =>
    detail?.startsWith('{') || named.has(/^\w+/.exec(detail ?? '')?.[0]) ? detail : undefined
  const tagFolders = new Set(
    files.filter((file) => file.tags.length).map((file) => dirname(file.path)),
  )

  /**
   * The tags a tag draws: those its folder writes as `<lintje-…>` outside a comment, and those
   * whose render function it imports (`renderBadge`). A tag of the same folder is a part of it.
   */
  const byPath = new Map(files.map((file) => [file.path, file]))
  function drawnBy(file) {
    const folder = dirname(file.path)
    const own = files.filter((other) => dirname(other.path) === folder)
    const drawn = new Set()
    for (const module of own) {
      const code = module.text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '')
      for (const [, tag] of code.matchAll(/<(lintje-[a-z0-9-]+)/g)) drawn.add(tag)
      for (const [, names, from] of code.matchAll(/import\s*\{([^}]*)\}\s*from\s*'([^']+)'/g)) {
        if (!/\brender[A-Z]/.test(names) || !from.startsWith('.')) continue
        const target = byPath.get(resolve(folder, `${from}.ts`))
        for (const [tag] of target?.tags ?? []) drawn.add(tag)
      }
    }
    for (const module of own) for (const [tag] of module.tags) drawn.delete(tag)
    return [...drawn].filter((tag) => tagNames.has(tag)).sort()
  }

  /** A tag's own module, its helpers in the same folder, and the modules of its base classes. */
  function modulesOf(file, chain) {
    const folder = dirname(file.path)
    const helpers = files.filter((other) => dirname(other.path) === folder && !other.tags.length)
    return new Set([file, ...helpers, ...chain.map((entry) => entry.file)])
  }

  /** Whether a class is an element: its chain reaches `LintjeElement`. */
  function isElement(name) {
    for (let at = name; classes.has(at); at = classes.get(at).cls.superClass?.name)
      if (at === 'LintjeElement') return true
    return false
  }
  const emitterCache = new Map()
  /**
   * Whether a tag sends an event its module names. An event that only an element class outside
   * the tag's chain sends is that class's: a sibling under a shared base, or the owner of a part
   * in one file. The tag a folder is named after keeps what its parts send: it bubbles through
   * it. One sent elsewhere, or by a name not written out, stays the module's.
   */
  function sentBy(module, name, tagName, chainNames) {
    if (tagName === `lintje-${basename(dirname(module.path))}`) return true
    if (!emitterCache.has(module)) emitterCache.set(module, emittersOf(module))
    const senders = emitterCache.get(module).get(name)
    if (!senders) return true
    return [...senders].some((sender) => !isElement(sender) || chainNames.has(sender))
  }

  const modules = []
  for (const file of files) {
    if (!file.tags.length) continue
    const declarations = []
    const exports = []
    for (const [tagName, className] of file.tags) {
      const chain = []
      for (let name = className; classes.has(name); name = classes.get(name).cls.superClass?.name)
        chain.push(classes.get(name))
      if (!chain.length) continue

      const members = new Map()
      for (const entry of [...chain].reverse()) {
        for (const property of ownProperties(entry.file, entry.cls)) {
          const inherited =
            entry.cls.id.name === className ? undefined : { name: entry.cls.id.name }
          members.set(property.name, { ...members.get(property.name), ...property, inherited })
        }
        // A subclass that only gives an inherited property another start value (`override x = …`).
        for (const [name, initial] of overriddenDefaults(entry.file, entry.cls)) {
          if (members.has(name)) members.set(name, { ...members.get(name), default: initial })
        }
      }

      // The base element's own are every tag's: not said per tag.
      const methods = chain
        .filter((entry) => entry.cls.id.name !== 'LintjeElement')
        .flatMap((entry) => ownMethods(entry.file, entry.cls))
      const events = new Map()
      const slots = new Map()
      const chainNames = new Set(chain.map((entry) => entry.cls.id.name))
      for (const module of modulesOf(file, chain)) {
        // A folder of shared helpers serves many tags; only a tag's own folder speaks for it.
        const own = module === file || tagFolders.has(dirname(module.path))
        if (!own && !chain.some((entry) => entry.file === module)) continue
        // The base element only passes on what a tag asks it to send.
        if (module.classes.some((cls) => cls.id.name === 'LintjeElement')) continue
        for (const [name, event] of module.events)
          if (sentBy(module, name, tagName, chainNames))
            events.set(name, { ...event, ...events.get(name) })
        if (module.dynamicEvents)
          for (const name of module.literals)
            if (!tagNames.has(name) && !events.has(name)) events.set(name, { composed: true })
        for (const slot of module.slots) slots.set(slot.name, slot)
      }

      const fields = [...members.values()].map((field) => ({
        ...field,
        type: aliases.get(field.type) ?? field.type,
      }))
      const text = (type) => (type ? { text: type } : undefined)
      declarations.push({
        kind: 'class',
        name: className,
        tagName,
        customElement: true,
        description: docBefore(chain[0].file, chain[0].cls.start) ?? file.header,
        superclass: chain[1] && { name: chain[1].cls.id.name },
        members: fields.map((field) => ({
          kind: 'field',
          name: field.name,
          type: text(field.type),
          default: field.default,
          description: field.description,
          attribute: field.attribute,
          reflects: field.reflects,
          inheritedFrom: field.inherited,
        })),
        methods: methods.map((method) => ({
          kind: method.kind,
          name: method.name,
          description: method.description,
          readonly: method.readonly,
          parameters: method.signature,
          return: text(method.type),
        })),
        attributes: fields
          .filter((field) => field.attribute)
          .map((field) => ({
            name: field.attribute,
            fieldName: field.name,
            type: text(field.type),
            default: field.default,
            description: field.description,
          })),
        events: [...events]
          .sort(([a], [b]) => a.localeCompare(b))
          .map(([name, event]) => ({
            name,
            type: {
              text: detailOf(event.detail) ? `CustomEvent<${event.detail}>` : 'CustomEvent',
            },
            description: event.own
              ? 'Does not bubble: listen on the element itself.'
              : event.composed
                ? undefined
                : 'Not composed: it stops at the shadow root.',
          })),
        slots: [...slots.values()].sort((a, b) => a.name.localeCompare(b.name)),
        // Not in the schema: the tags this one draws, for the style guide's "Bestaat uit".
        draws: drawnBy(file),
      })
      exports.push({
        kind: 'custom-element-definition',
        name: tagName,
        declaration: { name: className, module: relative(dirname(root), file.path) },
      })
    }
    modules.push({
      kind: 'javascript-module',
      path: relative(dirname(root), file.path),
      declarations,
      exports,
    })
  }
  modules.sort((a, b) => a.path.localeCompare(b.path))
  return { schemaVersion: '1.0.0', readme: 'README.md', modules }
}

/** Every tag's declaration, by tag name. */
export function declarationsByTag(manifest) {
  return new Map(
    manifest.modules.flatMap((module) => module.declarations.map((d) => [d.tagName, d])),
  )
}

const EMITTERS = new Set(['emit', 'emitLocal', 'emitOwn'])

/** The classes that send each event a module writes out by name; `''` stands for outside a class. */
function emittersOf(file) {
  const { program } = parseSync(file.path, file.text)
  const owners = new Map()
  const visit = (node, owner) => {
    if (!node || typeof node !== 'object') return
    if (Array.isArray(node)) {
      for (const child of node) visit(child, owner)
      return
    }
    if (node.type === 'ClassDeclaration' && node.id) owner = node.id.name
    if (node.type === 'CallExpression' && node.callee.type === 'MemberExpression') {
      const method = node.callee.property?.name
      const [name] = node.arguments
      const event =
        method === 'followLink'
          ? 'lintje-navigate'
          : EMITTERS.has(method) && name?.type === 'Literal'
            ? name.value
            : undefined
      if (event) owners.set(event, new Set([...(owners.get(event) ?? []), owner]))
    }
    for (const key in node) if (key !== 'type') visit(node[key], owner)
  }
  visit(program, '')
  return owners
}

/** Source text on one line; a member that ended at a line break gets its `;` back. */
const squash = (text) =>
  text.replace(/([^\s;,{(<[|&:])[ \t]*\n\s*(?=['"\w]+\??:\s)/g, '$1; ').replace(/\s+/g, ' ')

/** The properties of an interface or an object type, as the style guide lists them. */
function fieldsOf(file, members) {
  return members.flatMap((member) => {
    const description = docBefore(file, member.start)
    const slice = (node) => squash(file.text.slice(node.start, node.end))
    if (member.type === 'TSPropertySignature') {
      const name = member.computed ? `[${slice(member.key)}]` : keyName(member)
      const annotation = member.typeAnnotation?.typeAnnotation
      const type = annotation ? slice(annotation) : 'unknown'
      return [{ name, type, optional: member.optional === true, description }]
    }
    if (member.type === 'TSMethodSignature') {
      const params = member.params.map(slice).join(', ')
      const returns = member.returnType?.typeAnnotation
      const type = `(${params}) => ${returns ? slice(returns) : 'void'}`
      return [{ name: keyName(member), type, optional: member.optional === true, description }]
    }
    if (member.type === 'TSIndexSignature') {
      const name = `[${member.parameters.map(slice).join(', ')}]`
      return [
        { name, type: slice(member.typeAnnotation.typeAnnotation), optional: false, description },
      ]
    }
    return []
  })
}

/** The string a property of an object type is fixed to (`kind: 'line'`), by property name. */
function literalsOf(members) {
  const literals = new Map()
  for (const member of members) {
    const literal = member.typeAnnotation?.typeAnnotation
    if (member.type === 'TSPropertySignature' && literal?.type === 'TSLiteralType')
      if (typeof literal.literal.value === 'string')
        literals.set(keyName(member), literal.literal.value)
  }
  return literals
}

/** The exported interfaces and type aliases under `root`, for the style guide's `data` tables. */
export function buildDataTypes(srcDir) {
  const root = resolve(srcDir)
  const found = []
  for (const path of sourceFiles(root)) {
    const text = readFileSync(path, 'utf8')
    const { program, comments } = parseSync(path, text)
    const file = {
      text,
      docs: comments.filter((c) => c.type === 'Block' && c.value.startsWith('*')),
    }
    const module = relative(dirname(root), path)
    for (const statement of program.body) {
      const node = statement.type === 'ExportNamedDeclaration' && statement.declaration
      if (node?.type !== 'TSInterfaceDeclaration' && node?.type !== 'TSTypeAliasDeclaration')
        continue
      found.push({
        name: node.id.name,
        node,
        file,
        module,
        description: docBefore(file, statement.start),
      })
    }
  }
  // `types.ts` is the contract with the host (rule 22): where a name clashes, it speaks.
  const contract = join(basename(root), 'types.ts')
  const rank = (entry) => (entry.module === contract ? '' : entry.module)
  found.sort((a, b) => rank(a).localeCompare(rank(b)) || a.node.start - b.node.start)

  const declared = new Map()
  const clashes = new Map()
  for (const entry of found) {
    if (!declared.has(entry.name)) declared.set(entry.name, entry)
    else
      clashes.set(entry.name, [
        ...(clashes.get(entry.name) ?? [declared.get(entry.name).module]),
        entry.module,
      ])
  }

  /** The members of a union that all pin the same property to a string: variants by that value. */
  function variantsOf({ node, file }) {
    const members = node.typeAnnotation.type === 'TSUnionType' ? node.typeAnnotation.types : []
    if (members.length < 2) return undefined
    const variants = members.map((member) => {
      let target = { file, members: member.members }
      let fallback
      if (member.type === 'TSTypeReference' && member.typeName.type === 'Identifier') {
        const entry = declared.get(member.typeName.name)
        if (entry?.node.type !== 'TSInterfaceDeclaration') return undefined
        target = { file: entry.file, members: entry.node.body.body }
        fallback = entry.description
      }
      if (!target.members) return undefined
      // A comment above the `|` belongs to the member after it.
      const pipe = file.text.lastIndexOf('|', member.start)
      const lead =
        pipe >= 0 && !file.text.slice(pipe + 1, member.start).trim() ? pipe : member.start
      return {
        ...target,
        literals: literalsOf(target.members),
        description: docBefore(file, lead) ?? fallback,
      }
    })
    if (variants.includes(undefined)) return undefined
    const discriminant = [...variants[0].literals.keys()].find((key) =>
      variants.every((variant) => variant.literals.has(key)),
    )
    if (!discriminant) return undefined
    return {
      discriminant,
      variants: variants.map((variant) => ({
        value: variant.literals.get(discriminant),
        description: variant.description,
        fields: fieldsOf(variant.file, variant.members).filter((f) => f.name !== discriminant),
      })),
    }
  }

  const types = {}
  for (const entry of [...declared.values()].sort((a, b) => a.name.localeCompare(b.name))) {
    const { name, node, file, module, description } = entry
    if (node.type === 'TSInterfaceDeclaration') {
      types[name] = {
        kind: 'interface',
        module,
        description,
        extends: node.extends.map((base) => squash(file.text.slice(base.start, base.end))),
        fields: fieldsOf(file, node.body.body),
      }
      continue
    }
    const union = variantsOf(entry)
    types[name] = union
      ? { kind: 'union', module, description, ...union }
      : {
          kind: 'alias',
          module,
          description,
          text: squash(file.text.slice(node.typeAnnotation.start, node.typeAnnotation.end)).replace(
            /^\| /,
            '',
          ),
        }
  }
  const duplicates = [...clashes].map(([name, modules]) => ({ name, modules }))
  return { types, ...(duplicates.length ? { duplicates } : {}) }
}
