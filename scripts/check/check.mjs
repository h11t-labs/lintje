/**
 * Checks a host's own CSS and HTML against Lintje's tokens and tags, so an agent finds what it got
 * wrong before it calls a page done. The build bundles it with its parser into
 * `dist-elements/skills/lintje/check.mjs`, so a host installs nothing for it.
 *
 *   npx lintje check [--coverage] [--context=bestand] <bestand…>
 *   node check.mjs <tokens.json> [--coverage] [--context=bestand] <bestand…>
 *
 * The tag reference, `custom-elements.json`, is read from beside `tokens.json`. A `.css` file is
 * read whole; any other file in its `<style>` blocks and `style=""` attributes, for elements a
 * `lintje-*` tag covers, and for the tags, attributes, values, slots and events it names. What a
 * template fills in is not judged. An icon without a file in the package's `dist-icons/` is a hint:
 * a host may add its own. Exits 1 on an error; a hint does not.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { checkData } from './data.mjs'
import { checkBindings, tagIds } from './bindings.mjs'
import { dirname, join } from 'node:path'

const [reference, ...args] = process.argv.slice(2)
const details = args.includes('--coverage')
const context = args
  .filter((arg) => arg.startsWith('--context='))
  .map((arg) => arg.slice('--context='.length))
const files = args.filter(
  (arg) => arg !== '--coverage' && arg !== '--summary' && !arg.startsWith('--context='),
)
const coverage = details || args.includes('--summary')
// `npx lintje check` fills in the reference and asks for the summary.
const command = args.includes('--summary') ? 'npx lintje check' : 'node check.mjs <tokens.json>'
const usage = `${command} [--coverage] [--context=bestand] <bestand…>`
if (args.includes('--help') || args.includes('-h')) {
  console.log(usage)
  process.exit(0)
}
const unknownOption = files.find((file) => file.startsWith('-'))
if (unknownOption) console.error(`Onbekende optie: ${unknownOption}`)
if (!reference || !files.length || unknownOption) {
  console.error(usage)
  process.exit(2)
}

function read(file) {
  try {
    return readFileSync(file, 'utf8')
  } catch (error) {
    const why = { ENOENT: 'bestaat niet', EISDIR: 'is een map' }[error.code] ?? error.message
    console.error(`Kan ${file} niet lezen: ${why}.`)
    process.exit(2)
  }
}

const tokens = new Set(JSON.parse(read(reference)).tokens.map((token) => token.name))
// The scale is in the names: `--space-<n>` is n × 4 px.
const SPACES = [...tokens]
  .filter((name) => /^--space-\d+$/.test(name))
  .map((name) => ({ name, px: 4 * Number(name.slice(8)) }))
const PRIMITIVE = /^--(neutral|data|status|ink|alpha|ribbon|focus|primary|accent)(-|$)/
// A host adds a theme by setting exactly these two, with a colour of its own.
const THEME = new Set(['--primary', '--accent'])
const SPACING = /^(padding|margin|inset|gap|row-gap|column-gap)(-|$)/
const NAMED =
  'aliceblue antiquewhite aqua aquamarine azure beige bisque black blanchedalmond blue blueviolet brown burlywood cadetblue chartreuse chocolate coral cornflowerblue cornsilk crimson cyan darkblue darkcyan darkgoldenrod darkgray darkgreen darkgrey darkkhaki darkmagenta darkolivegreen darkorange darkorchid darkred darksalmon darkseagreen darkslateblue darkslategray darkslategrey darkturquoise darkviolet deeppink deepskyblue dimgray dimgrey dodgerblue firebrick floralwhite forestgreen fuchsia gainsboro ghostwhite gold goldenrod gray green greenyellow grey honeydew hotpink indianred indigo ivory khaki lavender lavenderblush lawngreen lemonchiffon lightblue lightcoral lightcyan lightgoldenrodyellow lightgray lightgreen lightgrey lightpink lightsalmon lightseagreen lightskyblue lightslategray lightslategrey lightsteelblue lightyellow lime limegreen linen magenta maroon mediumaquamarine mediumblue mediumorchid mediumpurple mediumseagreen mediumslateblue mediumspringgreen mediumturquoise mediumvioletred midnightblue mintcream mistyrose moccasin navajowhite navy oldlace olive olivedrab orange orangered orchid palegoldenrod palegreen paleturquoise palevioletred papayawhip peachpuff peru pink plum powderblue purple rebeccapurple red rosybrown royalblue saddlebrown salmon sandybrown seagreen seashell sienna silver skyblue slateblue slategray slategrey snow springgreen steelblue tan teal thistle tomato turquoise violet wheat white whitesmoke yellow yellowgreen'
const LITERAL = new RegExp(
  `#[0-9a-f]{3,8}(?![\\w-])|\\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\\(|(?<![\\w-])(?:${NAMED.replaceAll(' ', '|')})(?![\\w-])`,
  'gi',
)
const COVERED = {
  table: 'lintje-data-table',
  dialog: 'lintje-dialog of lintje-modal',
  button: 'lintje-button of lintje-icon-button',
  select: 'lintje-select of lintje-combobox',
  input: 'lintje-text-input',
}
const INPUTS = {
  checkbox: 'lintje-checkbox',
  radio: 'lintje-radio-group',
  number: 'lintje-number-input',
  date: 'lintje-date-input',
  time: 'lintje-time-input',
  file: 'lintje-file-upload',
  range: 'lintje-range',
  submit: 'lintje-button',
  button: 'lintje-button',
}

const SCRIPT = /\.[cm]?[jt]sx?$/
// These set a property by its own name, so there a property is as good as an attribute.
const BINDS = /\.([jt]sx|vue|svelte)$/
const VOID = new Set('area base br col embed hr img input link meta source track wbr'.split(' '))
const GLOBAL =
  /^(id|class|classname|style|slot|hidden|lang|dir|title|role|tabindex|inert|part|autofocus|translate|draggable|accesskey|nonce|is|popover|key|ref|data-.*|aria-.*|on.*|xmlns)$/
// A module the page loads; a type leaves nothing behind.
const LOADS =
  /(?:\bimport(?!\s+type\b)\s*(?:[^'"`;()]*\bfrom\s*)?\(?\s*|<script\b[^>]*\ssrc=)["']([^"']+)["']/g
const PART = /^lintje\/(?!dev$)[\w/-]+$|(^|\/)(core|tag\/[\w-]+)\.js$/
/** What a server template or a binding fills in: its value is only known when the page runs. */
const FILLED = '\uFFFC'

/** Blanks comments and template tags, keeping every newline so a finding keeps its line. */
function blank(text, file) {
  const fill = (pattern, mark) => {
    text = text.replace(pattern, (found) => found.replace(/[^\n]/g, mark))
  }
  fill(/\/\*[\s\S]*?\*\/|<!--[\s\S]*?-->/g, ' ')
  if (SCRIPT.test(file)) fill(/(?<=^|\s)\/\/.*/gm, ' ')
  else {
    // JSON-LD can quote markup as well as JavaScript. Neither belongs to the page.
    fill(
      /<script\b[^>]*\stype\s*=\s*["']?\s*application\/ld\+json(?=[\s"'>])[^>]*>[\s\S]*?<\/script\s*>/gi,
      ' ',
    )
    fill(/\{\{[\s\S]*?\}\}|\{%[\s\S]*?%\}|\{#[\s\S]*?#\}|<\?[\s\S]*?\?>|<%[\s\S]*?%>/g, FILLED)
  }
  return text
}

/** The end of the `{…}` that opens at `index`, with the braces and strings inside it. */
function endOfBraces(text, index) {
  let depth = 0
  for (let at = index; at < text.length; at++) {
    if (text[at] === '{') depth++
    else if (text[at] === '}' && --depth === 0) return at + 1
  }
  return text.length
}

/** Every tag in the text, its attributes apart: a `>` in a value or a binding does not end it. */
function* tagsIn(text) {
  const start = /<(\/?)([a-z][\w-]*)(?=[\s/>])/gi
  for (let m = start.exec(text); m; m = start.exec(text)) {
    let at = start.lastIndex
    let closed = false
    const attributes = []
    while (at < text.length && !/[<>]/.test(text[at])) {
      if (/[\s/]/.test(text[at])) {
        closed = text[at] === '/' || (closed && text[at] !== '/')
        at++
        continue
      }
      closed = false
      const from = at
      if (text[at] === '{' || text.startsWith('${', at)) {
        at = endOfBraces(text, text.indexOf('{', at))
        continue
      }
      while (at < text.length && !/[\s=<>/]/.test(text[at])) at++
      const name = text.slice(from, at)
      let value
      if (text[at] === '=') {
        at++
        const quote = /["']/.test(text[at]) ? text[at++] : ''
        const begin = at
        while (at < text.length && (quote ? text[at] !== quote : !/[\s>]/.test(text[at]))) {
          at = text[at] === '{' ? endOfBraces(text, at) : at + 1
        }
        value = text.slice(begin, at)
        if (quote) at++
      }
      if (at === from) at++
      attributes.push({ name, value, index: from })
    }
    start.lastIndex = at
    // A part of a tag, in a string that a script puts together.
    if (text[at] !== '>') continue
    yield { index: m.index, closing: Boolean(m[1]), name: m[2].toLowerCase(), attributes, closed }
  }
}

const beside = join(dirname(reference), 'custom-elements.json')
const elements = new Map(
  (existsSync(beside) ? JSON.parse(readFileSync(beside, 'utf8')).modules : [])
    .flatMap((module) => module.declarations ?? [])
    .filter((declaration) => declaration.customElement)
    .map((declaration) => [declaration.tagName, declaration]),
)
const events = new Set(
  [...elements.values()].flatMap((element) => (element.events ?? []).map((event) => event.name)),
)

const iconFolder = join(dirname(reference), '../dist-icons')
const icons = new Set(existsSync(iconFolder) ? readdirSync(iconFolder) : [])

const kebab = (name) => name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)

/** The values an attribute takes, where its type is a closed list of words. */
function choices(type = '') {
  const parts = type.split('|').map((part) => part.trim())
  const words = parts.filter((part) => /^'[^']*'$|^\d+$/.test(part))
  if (!words.length || parts.some((part) => !words.includes(part) && part !== 'null')) return []
  return words.map((word) => word.replaceAll("'", ''))
}

/** What is wrong with an attribute on a tag, or nothing: `[kind, fix]`. */
function judge(element, { name, value }, file) {
  // A framework's own syntax: `:data`, `@lintje-change`, `.data`, `?busy`, `[data]`, `v-if`.
  if (!/^[a-z][\w-]*$/i.test(name) || name.startsWith('v-') || GLOBAL.test(name.toLowerCase()))
    return
  const fields = element.members.filter((member) => member.kind === 'field' && !member.privacy)
  const property = fields.find((field) => field.name === name || kebab(field.name) === name)
  const owners = fields.filter((field) => field.attribute === name)
  if (!owners.length && !element.attributes.some((attribute) => attribute.name === name)) {
    if (property && BINDS.test(file)) return
    if (property?.attribute) return ['fout', `heet als attribuut ${property.attribute}`]
    if (property) return ['fout', 'is een property → zet hem vanuit script, of als JSON in de tag']
    return ['fout', `dit attribuut bestaat niet op ${element.tagName}`]
  }
  const old = /^@deprecated\s+([\s\S]*)/m.exec(owners[0]?.description)
  if (old) return ['hint', `is verouderd: ${old[1].replace(/\s+/g, ' ')}`]
  const allowed = choices(owners[0]?.type?.text)
  if (!allowed.length || value === undefined || /[{\uFFFC]/.test(value)) return
  if (!allowed.includes(value)) return ['fout', `kan zijn: ${allowed.join(', ')}`]
}

/** What is wrong with the place of an element in a tag, or nothing: it needs a slot the tag has. */
function misplaced(parent, name, attributes) {
  const slot = attributes.find((attribute) => attribute.name === 'slot')?.value ?? ''
  const slots = (parent.slots ?? []).map((entry) => entry.name)
  if (/^(script|style|template)$/.test(name) || /[{\uFFFC]/.test(slot)) return
  // `<value>`: the tag names a slot after each item.
  if (slots.includes(slot) || (slot && slots.some((entry) => entry.startsWith('<')))) return
  const known = slots.filter(Boolean).map((entry) => `slot="${entry}"`)
  if (!known.length) return ['fout', 'wordt niet getoond']
  // A script may name the slot later, as for a panel that moves along with the chosen tab.
  const later = slots.some((entry) => entry.startsWith('<'))
  return [later ? 'hint' : 'fout', `wordt zonder slot niet getoond → ${known.join(', ')}`]
}

/** Where the colour belongs, from the property that names it. */
function colourFor(property) {
  if (/^(color|caret-color|-webkit-text-fill-color)$/.test(property)) return '--color-text-*'
  if (property.startsWith('background')) return '--color-bg-*'
  if (/^(border|outline|column-rule|text-decoration)/.test(property)) return '--color-border-*'
  return 'een --color-*-token'
}

/** The semantic token for a primitive, where its name says which. */
function semanticFor(name, property) {
  const candidates = [
    name.replace(/^--status-/, '--color-'),
    name.replace(/^--data-/, '--color-chart-'),
    name === '--primary' ? '--color-action-primary' : '',
    name === '--accent' ? '--color-accent' : '',
  ]
  return (
    candidates.find((candidate) => candidate !== name && tokens.has(candidate)) ??
    colourFor(property)
  )
}

const nearestSpace = (px) =>
  SPACES.reduce((best, space) => (Math.abs(space.px - px) < Math.abs(best.px - px) ? space : best))

const sources = [...new Set([...files, ...context])].map((file) => {
  const raw = read(file)
  return { file, raw, text: blank(raw, file) }
})
// A host may name its own custom properties, wherever it sets them.
const declared = new Set(
  sources.flatMap(({ text }) =>
    [...text.matchAll(/(--[\w-]+)\s*:|setProperty\(\s*['"`](--[\w-]+)/g)].map((m) => m[1] ?? m[2]),
  ),
)

const ids = tagIds(sources, tagsIn)
const dataPath = join(dirname(reference), 'data-types.json')
const types = existsSync(dataPath) ? JSON.parse(readFileSync(dataPath, 'utf8')).types : {}
const findings = []
const tags = new Set()
const assignments = []
for (const { file, text, raw } of sources) {
  if (!files.includes(file)) continue
  const lineAt = (index) => text.slice(0, index).split('\n').length
  const report = (index, kind, found, fix) =>
    findings.push({ file, line: lineAt(index), kind, found, fix })

  function listener(element, name, index) {
    if (!events.size) return
    if (!events.has(name)) return report(index, 'fout', name, 'is geen event van een tag')
    if (!element) return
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

  const record = (index, status, element) => {
    if (element) tags.add(element.tagName)
    assignments.push({ file, line: lineAt(index), status })
  }
  if (!file.endsWith('.css'))
    checkBindings(file, raw, { ids, elements, listener, types, report, record })

  // The CSS: the whole of a stylesheet, or the style blocks and attributes of anything else.
  const regions = file.endsWith('.css')
    ? [{ start: 0, css: text }]
    : [
        ...[...text.matchAll(/(<style\b[^>]*>)([\s\S]*?)<\/style>/gi)].map((m) => ({
          start: m.index + m[1].length,
          css: m[2],
        })),
        ...[...text.matchAll(/\sstyle\s*=\s*(["'])([\s\S]*?)\1/gi)].map((m) => ({
          start: m.index + m[0].indexOf(m[2]),
          css: m[2],
        })),
      ]

  for (const { start, css } of regions) {
    for (const rule of css.matchAll(/\.([\w-]+)\s*\{([^{}]*)\}/g)) {
      const role = /(?:^|[-_])(button|dialog|table|select|input|badge|spinner|card)$/.exec(
        rule[1].split('--')[0],
      )?.[1]
      const tag = role && (COVERED[role] ?? 'lintje-' + role)
      if (
        tag &&
        /(?:background(?:-color)?|border|box-shadow)\s*:/.test(rule[2]) &&
        /(?:padding|border-radius|font)\s*:/.test(rule[2])
      )
        report(start + rule.index, 'hint', '.' + rule[1], 'eigen vormgeving, kijk naar ' + tag)
    }
    for (const m of css.matchAll(/([-\w]+)\s*:\s*([^;{}]*)(?=[;}]|$)/g)) {
      const property = m[1].toLowerCase()
      if (THEME.has(property)) continue
      const at = start + m.index
      const value = m[2].replace(/(["'])(?:\\.|(?!\1).)*\1/g, '""')

      for (const literal of value.replace(/--[\w-]+/g, '').matchAll(LITERAL)) {
        report(
          at,
          'fout',
          `${property}: ${literal[0]}`,
          `een literal kleur → ${colourFor(property)}`,
        )
      }
      for (const [, name] of value.matchAll(/var\(\s*(--[\w-]+)/g)) {
        // `--lintje-*` is where a tag tells a page its measures, and takes a page's own.
        if (tokens.has(name) || name.startsWith('--lintje-')) continue
        if (PRIMITIVE.test(name)) {
          report(at, 'fout', `var(${name})`, `een primitief → ${semanticFor(name, property)}`)
        } else if (!declared.has(name)) {
          report(at, 'fout', `var(${name})`, 'bestaat niet in tokens.json')
        }
      }
      if (SPACING.test(property)) {
        const rule = css.slice(
          css.lastIndexOf('{', m.index) + 1,
          css.indexOf('}', m.index) < 0 ? undefined : css.indexOf('}', m.index),
        )
        if (
          property === 'margin' &&
          value.trim() === '-1px' &&
          /\bposition:\s*absolute\b/.test(rule) &&
          /\bclip(-path)?:/.test(rule) &&
          /\boverflow:\s*hidden\b/.test(rule)
        )
          continue
        const sizes = value.replace(/var\([^)]*\)/g, '').matchAll(/(\d*\.?\d+)px/g)
        for (const size of new Set([...sizes].map((px) => Number(px[1])))) {
          if (size && !SPACES.some((space) => space.px === size)) {
            report(
              at,
              'fout',
              `${property}: ${size}px`,
              `buiten de 4 px-schaal → var(${nearestSpace(size).name})`,
            )
          }
        }
      }
    }
  }

  if (file.endsWith('.css')) continue
  const open = []
  for (const { index, closing, name, attributes, closed } of tagsIn(text)) {
    if (closing) {
      // What was never closed came from a string or a part of a template; its slots say nothing.
      const at = open.findLastIndex((entry) => entry.name === name)
      if (at < 0) continue
      for (const finding of open[at].inside) report(...finding)
      open.length = at
      continue
    }
    const parent = open.at(-1)
    const around = elements.get(parent?.name)
    if (
      around &&
      name === 'script' &&
      attributes.some((a) => a.name === 'type' && a.value === 'application/json') &&
      !attributes.some((a) => a.name === 'data-prop' && a.value !== 'data')
    ) {
      const start = text.indexOf('>', index) + 1
      // In a JavaScript template the closing slash can be escaped.
      const end = start + text.slice(start).search(/<\\?\/script>/i)
      const json = text.slice(start, end)
      if (end > start) {
        let status = 'dynamische waarde'
        if (!json.includes(FILLED)) {
          try {
            const value = JSON.parse(raw.slice(start, end))
            status = checkData(around, value, types, (field, why) =>
              report(start, 'fout', field, why),
            )
          } catch (error) {
            if (!(error instanceof SyntaxError)) throw error
            report(start, 'fout', 'ongeldige JSON', error.message)
          }
        }
        record(start, status, around)
      }
    }
    const lost = around && misplaced(around, name, attributes)
    if (lost) parent.inside.push([index, lost[0], `<${name}> in <${parent.name}>`, lost[1]])
    for (const attribute of attributes) {
      const event = /^(?:@|on:|\()(lintje-[\w-]+)/.exec(attribute.name)?.[1]
      if (event) listener(elements.get(name), event, attribute.index)
    }
    if (name.startsWith('lintje-')) {
      const element = elements.get(name)
      if (element) tags.add(name)
      if (elements.size && !element) report(index, 'fout', `<${name}>`, 'bestaat niet')
      for (const attribute of attributes) {
        const [kind, fix] = (element && judge(element, attribute, file)) ?? []
        const { name: word, value } = attribute
        if (
          icons.size &&
          (['icon', 'icon-left', 'icon-right'].includes(word) ||
            (name === 'lintje-icon' && word === 'name')) &&
          /^[\w-]+$/.test(value ?? '') &&
          !icons.has(value + '.svg')
        )
          report(attribute.index, 'hint', 'icon ' + value, 'geen bestand in dist-icons')
        const given = value === undefined ? '' : `="${value.replace(/\s+|\uFFFC+/g, ' ').trim()}"`
        if (kind) report(attribute.index, kind, `<${name} ${word}${given}>`, fix)
      }
      if (closed && file.endsWith('.html')) {
        report(index, 'hint', `<${name} />`, `sluit in HTML niets → </${name}>`)
      }
    } else if (COVERED[name] && !open.some((entry) => entry.name.startsWith('lintje-'))) {
      // Inside a lintje-* tag it is slotted content.
      const type = attributes.find((attribute) => attribute.name === 'type')?.value?.toLowerCase()
      const shown = name === 'input' && type ? ` type="${type}"` : ''
      if (type !== 'hidden') {
        const tag = (name === 'input' && INPUTS[type]) || COVERED[name]
        report(index, 'hint', `<${name}${shown}>`, `daarvoor is ${tag}`)
      }
    }
    if (!closed && !VOID.has(name)) open.push({ name, inside: [] })
  }

  // Two copies on a page, and only one of them follows the mode of `<html>`.
  const loaded = [...text.matchAll(LOADS)].map((m) => ({ index: m.index, path: m[1] }))
  const part = loaded.find(({ path }) => PART.test(path))
  if (part && loaded.some(({ path }) => /(^|\/)lintje(\.js)?$/.test(path))) {
    report(part.index, 'fout', part.path, 'staat naast lintje.js → laad het een of het ander')
  }

  if (icons.size) {
    // Icons in data objects.
    const named = /["']?\b(?:icon|iconLeft|iconRight)["']?\s*:\s*["']([\w-]+)["']/g
    for (const m of text.matchAll(named)) {
      const name = m[1]
      if (icons.has(`${name}.svg`)) continue
      report(m.index + m[0].indexOf(name), 'hint', `icon ${name}`, 'geen bestand in dist-icons')
    }
  }
}

findings.sort((a, b) => files.indexOf(a.file) - files.indexOf(b.file) || a.line - b.line)
for (const { file, line, kind, found, fix } of findings) {
  console.log(`${file}:${line}  ${kind}  ${found}  ${fix}`)
}
const errors = findings.filter((finding) => finding.kind === 'fout').length
const hints = findings.length - errors
console.log(findings.length ? `${errors} fout(en), ${hints} hint(s)` : 'Geen vondsten.')
if (coverage) {
  const checked = assignments.filter((a) => a.status === 'checked').length
  const partial = assignments.filter((a) => a.status === 'partial').length
  if (details)
    for (const { file, line, status } of assignments) {
      if (status !== 'checked')
        console.log(
          `${file}:${line}  ${status === 'partial' ? 'deels gecontroleerd (dynamische velden)' : 'overgeslagen (' + status + ')'}`,
        )
    }
  console.log(
    `${tags.size} unieke tags herkend · ${assignments.length} datatoewijzingen gevonden · ${checked} gecontroleerd · ${partial} deels gecontroleerd · ${assignments.length - checked - partial} overgeslagen`,
  )
}
process.exitCode = errors ? 1 : 0
