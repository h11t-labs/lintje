/**
 * The skills for a host (`skills/`) are installed by name, and their scripts run as plain Node in
 * the host's project: tested as a host runs them, on the reference as the build writes it.
 */
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { buildDataTypes, buildManifest } from '../../scripts/manifest.mjs'
import { checkRendered } from '../../scripts/rendered.mjs'
import { tokensOf } from '../../scripts/tokens.mjs'

const dir = mkdtempSync(join(tmpdir(), 'lintje-skill-'))
const reference = join(dir, 'tokens.json')
writeFileSync(
  reference,
  JSON.stringify({ tokens: tokensOf(readFileSync('src/tokens/tokens.css', 'utf8')) }),
)
writeFileSync(join(dir, 'custom-elements.json'), JSON.stringify(buildManifest('src')))

writeFileSync(join(dir, 'data-types.json'), JSON.stringify(buildDataTypes('src')))

const run = (script: string, ...args: string[]) => {
  // The skill only starts the check; the check itself is what the build bundles.
  const folder = script === 'check.mjs' ? 'scripts/check' : 'skills/lintje'
  const result = spawnSync(process.execPath, [`${folder}/${script}`, ...args], {
    encoding: 'utf8',
  })
  return {
    status: result.status,
    out: result.stdout,
    err: result.stderr,
    lines: result.stdout.trim().split('\n'),
  }
}

describe('a skill', () => {
  // What every assistant asks of one (https://agentskills.io/specification).
  it.each(readdirSync('skills'))(
    '%s installs: its name is its folder, its description fits',
    (folder) => {
      const [, front] = /^---\n([\s\S]*?)\n---\n/.exec(
        readFileSync(`skills/${folder}/SKILL.md`, 'utf8'),
      )!
      const field = (name: string) => new RegExp(`^${name}: (.+)$`, 'm').exec(front!)?.[1] ?? ''
      expect(field('name')).toBe(folder)
      expect(folder).toMatch(/^lintje(-[a-z]+)*$/)
      expect(field('description').length).toBeGreaterThan(50)
      expect(field('description').length).toBeLessThanOrEqual(1024)
      // A colon with a space would end the value in YAML.
      expect(field('description')).not.toMatch(/: /)
    },
  )
})

describe('reference.mjs on tokens.json', () => {
  it('lists every token under its group, and no primitive', () => {
    const { status, out } = run('reference.mjs', reference)
    expect(status).toBe(0)
    expect(out).toMatch(/^Typography\n {2}--font-ui/)
    expect(out).toMatch(/\nSemantic: surfaces\n {2}--color-bg-page\n/)
    expect(out).not.toMatch(/^ {2}--(neutral|data|status|primary)-/m)
  })

  it('keeps the tokens or groups with the word', () => {
    const { lines } = run('reference.mjs', reference, 'bg')
    expect(lines[0]).toBe('Semantic: surfaces')
    expect(lines.filter((line) => line.startsWith('  ')).every((line) => line.includes('bg'))).toBe(
      true,
    )
    expect(run('reference.mjs', reference, 'motion').out).toContain('--dur-base')
    expect(run('reference.mjs', reference, 'nothing-like-this').status).toBe(1)
  })
})

// Each run starts Node and loads the parser, which takes a second or more on a busy machine.
describe('check.mjs', { timeout: 20_000 }, () => {
  const page = join(dir, 'page.html')
  writeFileSync(
    page,
    `<html data-theme="own">
<style>
  [data-theme='own'] { --primary: #603a96; --accent: #e17000; }
  .own { --own-width: 10rem; width: var(--own-width); }
  #app, .x:not(#abc) { gap: var(--space-4); }
  .a { color: #ff0000; }
  .b { background: var(--neutral-0); }
  .c { border-color: var(--color-bg-nothing); }
  .d { padding: var(--space-2) 13px; }
</style>
<a href="#abc" style="margin: 0 var(--space-4)">Terug</a>
<button>Opslaan</button>
<lintje-form-actions><button>Annuleren</button></lintje-form-actions>
<input type="hidden" name="id">
</html>
`,
  )

  it('reports each kind of finding with its line, and a covered element as a hint', () => {
    const { status, lines } = run('check.mjs', reference, page)
    expect(status).toBe(1)
    expect(lines).toEqual([
      `${page}:6  fout  color: #ff0000  een literal kleur → --color-text-*`,
      `${page}:7  fout  var(--neutral-0)  een primitief → --color-bg-*`,
      `${page}:8  fout  var(--color-bg-nothing)  bestaat niet in tokens.json`,
      `${page}:9  fout  padding: 13px  buiten de 4 px-schaal → var(--space-3)`,
      `${page}:12  hint  <button>  daarvoor is lintje-button of lintje-icon-button`,
      '4 fout(en), 1 hint(s)',
    ])
  })

  it('names the semantic token a primitive stands for, and passes a clean stylesheet', () => {
    const sheet = join(dir, 'page.css')
    writeFileSync(sheet, '.e {\n  color: var(--status-error);\n}\n')
    expect(run('check.mjs', reference, sheet).lines[0]).toBe(
      `${sheet}:2  fout  var(--status-error)  een primitief → --color-error`,
    )
    writeFileSync(sheet, '.e { color: var(--color-text-primary); padding: var(--space-4) 0; }\n')
    expect(run('check.mjs', reference, sheet)).toMatchObject({
      status: 0,
      lines: ['Geen vondsten.'],
    })
  })

  /** What the check says of one file, without the file's name and the total. */
  const check = (name: string, text: string) => {
    const file = join(dir, name)
    writeFileSync(file, text)
    return run('check.mjs', reference, file)
      .lines.slice(0, -1)
      .map((line) => line.replace(`${file}:`, ''))
  }

  /** What the check says of each script, in one run: every run loads the parser again. */
  const checkAll = (scripts: string[]) => {
    const files = scripts.map((code, i) => {
      const file = join(dir, `script-${i}.js`)
      writeFileSync(file, code)
      return file
    })
    const { lines } = run('check.mjs', reference, ...files)
    return files.map((file) => lines.filter((line) => line.startsWith(`${file}:`)).join('\n'))
  }

  it('reads JSON in an HTML example inside a template literal', () => {
    const example =
      '<lintje-page-header><script type="application/json">{"title":"Titel"}<\\/script></lintje-page-header>'
    expect(check('example.html', '<script>const html = `' + example + '`</script>')).toEqual([])
  })

  it('names a tag, an attribute, a value, a slot and an event that do not exist', () => {
    expect(
      check(
        'tags.html',
        `<lintje-btn>Opslaan</lintje-btn>
<lintje-text-input type="number" label="Aantal" colour="red"></lintje-text-input>
<lintje-page-header><h2>Zaken</h2></lintje-page-header>
<lintje-text-input label="Naam" hideLabel></lintje-text-input>
<lintje-job-list jobs="[]"></lintje-job-list>
<lintje-spinner />
<script>document.addEventListener('lintje-submitted', save)</script>`,
      ),
    ).toEqual([
      '1  fout  <lintje-btn>  bestaat niet',
      '2  fout  <lintje-text-input type="number">  kan zijn: text, search, password, email, tel',
      '2  fout  <lintje-text-input colour="red">  dit attribuut bestaat niet op lintje-text-input',
      '3  fout  <h2> in <lintje-page-header>  wordt zonder slot niet getoond → slot="actions", slot="breadcrumbs", slot="meta", slot="tabs"',
      '4  fout  <lintje-text-input hideLabel>  heet als attribuut hide-label',
      '5  fout  <lintje-job-list jobs="[]">  is een property → zet hem vanuit script, of als JSON in de tag',
      '6  hint  <lintje-spinner />  sluit in HTML niets → </lintje-spinner>',
      '7  fout  lintje-submitted  is geen event van een tag',
    ])
  })

  it('hints at an old name, and at a panel without the slot of its tab', () => {
    const [old, panel, ...rest] = check(
      'old.html',
      '<lintje-expander flat heading="Meer">x</lintje-expander>\n<lintje-tabs><div></div></lintje-tabs>',
    )
    expect(old).toMatch(
      /^1 {2}hint {2}<lintje-expander flat> {2}is verouderd: The old name of `plain`/,
    )
    expect(panel).toMatch(/^2 {2}hint {2}<div> in <lintje-tabs>/)
    expect(rest).toEqual([])
  })

  it('leaves alone what a template or a framework fills in', () => {
    const vue = `<template>
  <lintje-shell :data="shell" @lintje-navigate="go" v-if="a > b">
    <lintje-job-list :jobs="jobs" />
    <lintje-button :variant="kind" @click="() => save()">{{ label }}</lintje-button>
  </lintje-shell>
</template>`
    const jinja = `{% for zaak in zaken %}<lintje-button variant="{{ soort }}" {% if x %}disabled{% endif %}>x</lintje-button>{% endfor %}`
    const lit =
      "const part = '<lintje-job-list'\nhtml`<lintje-button variant=${a ? 'x' : \"y\"} ?disabled=${n > 1}>x</lintje-button>`"
    const react =
      '<lintje-data-table data={{ rows }} /* rows */ onClick={() => a > b} key="1"></lintje-data-table>'
    expect(check('page.vue', vue)).toEqual([])
    expect(check('page.jinja', jinja)).toEqual([])
    expect(check('page.js', lit)).toEqual([])
    expect(check('page.tsx', react)).toEqual([])
  })

  it('finds two copies of Lintje in one page, and leaves the types alone', () => {
    const both = '  fout  ./core.js  staat naast lintje.js → laad het een of het ander'
    const core = "import { setIconSource } from './core.js'"
    expect(check('both.js', `${core}\nimport './lintje.js'`)).toEqual([`1${both}`])
    expect(
      check('both.html', `<script src="/static/lintje.js"></script>\n<script>${core}</script>`),
    ).toEqual([`2${both}`])
    expect(check('npm.ts', "import 'lintje'\nimport { setIconSource } from 'lintje/core'")).toEqual(
      ['2  fout  lintje/core  staat naast lintje.js → laad het een of het ander'],
    )
    const single = "import type { ShellData } from 'lintje'\nimport 'lintje/tokens.css'\n"
    expect(check('part.ts', `${single}import 'lintje/core'\nimport 'lintje/frame'`)).toEqual([])
    expect(check('whole.ts', `${single}import 'lintje'\nimport 'lintje/dev'`)).toEqual([])
  })

  it('hints at an icon without a file, where the package has its icons beside the build', () => {
    const build = join(dir, 'package/dist-elements')
    mkdirSync(build, { recursive: true })
    mkdirSync(join(dir, 'package/dist-icons'))
    writeFileSync(join(dir, 'package/dist-icons/functioneel-plus.svg'), '')
    writeFileSync(join(build, 'tokens.json'), readFileSync(reference))
    const iconPage = join(dir, 'icons.html')
    writeFileSync(
      iconPage,
      `<lintje-button icon="functioneel-plus">Nieuw</lintje-button>
<lintje-button icon="functioneel-plusje">Nieuw</lintje-button>
<script>shell.data = { navigation: [{ label: 'Zaken', icon: 'document' }] }</script>`,
    )
    expect(run('check.mjs', join(build, 'tokens.json'), iconPage).lines).toEqual([
      `${iconPage}:2  hint  icon functioneel-plusje  geen bestand in dist-icons`,
      `${iconPage}:3  hint  icon document  geen bestand in dist-icons`,
      '0 fout(en), 2 hint(s)',
    ])
  })

  it('recognises documented child events in markup and scripts, but still flags unrelated listeners', () => {
    const lines = check(
      'children.html',
      `<lintje-shell @lintje-logout="logout"></lintje-shell>
<script>
const upload = document.querySelector('lintje-file-upload')
upload.addEventListener('lintje-file-remove', remove)
upload.addEventListener('lintje-logout', logout)
</script>`,
    )
    expect(lines).toHaveLength(1)
    expect(lines[0]).toContain('5  hint  lintje-logout')
  })

  it('checks a BEM class by its block or element, not its modifier', () => {
    const lines = check(
      'cards.css',
      `.demo__sketch--card { padding: 0; border: 0; }
.demo-card--selected { padding: 0; border: 0; }`,
    )
    expect(lines).toHaveLength(1)
    expect(lines[0]).toContain('2  hint  .demo-card--selected')
  })

  it('resolves an id across files and distinguishes bubbling from unknown events', () => {
    const html = join(dir, 'chart.html')
    const script = join(dir, 'chart.js')
    writeFileSync(html, '<lintje-chart id="plot" @lintje-change="onChange"></lintje-chart>')
    writeFileSync(
      script,
      `const plot = document.getElementById('plot')
plot.addEventListener('lintje-change', handler)
plot.addEventListener('lintje-mark-select', handler)
plot.data = {chart: {kind:'line',labels:[],series:[],typo:2}, bad: true}`,
    )
    const { status, out } = run('check.mjs', reference, html, script)
    expect(status).toBe(1)
    expect(out).toContain('3 fout(en), 2 hint(s)')
    expect(out).toContain('chart.js:4  fout  lintje-chart.data.chart.typo')
    expect(out).toContain('lintje-chart.data.description')
    expect(out).toContain('lintje-chart.data.bad')
  })

  it('counts static, partial and skipped assignments through DOM helpers', () => {
    const markup = join(dir, 'helpers.html')
    const script = join(dir, 'helpers.js')
    writeFileSync(
      markup,
      '<lintje-chart id="plot"></lintje-chart><lintje-page-header id="head"></lintje-page-header>',
    )
    writeFileSync(
      script,
      `const $ = (id) => document.getElementById(id)
function find(selector) { return document.querySelector(selector) }
const view = $('plot')
const data = {chart,description,typo:1}
view.data = data
$('plot').addEventListener('lintje-change', onChange)
find('#head').data = {title}
$('plot').data = { ...base, title }
$(variable).data = { bad: true }
view.data = getData()
view.data = { ...base }
const sample = "view.data = { bad: true }"
// view.data = {}
if (view.data === previous) clear()
`,
    )
    const result = run('check.mjs', reference, '--coverage', markup, script)
    expect(result.status).toBe(1)
    expect(result.out).toContain('helpers.js:4  fout  lintje-chart.data.typo')
    expect(result.out).toContain('helpers.js:6  hint  lintje-change')
    expect(result.out).toContain('helpers.js:9  overgeslagen (tag onbekend)')
    expect(result.out).toContain('helpers.js:10  overgeslagen (dynamische waarde)')
    expect(result.out).toContain('1 fout(en), 1 hint(s)')
    expect(result.lines.at(-1)).toBe(
      '2 unieke tags herkend · 6 datatoewijzingen gevonden · 2 gecontroleerd · 1 deels gecontroleerd · 3 overgeslagen',
    )
  })

  it('distinguishes local lookups, shadowed names, ambiguous ids and embedded JSON', () => {
    const file = join(dir, 'inline.html')
    writeFileSync(
      file,
      `<lintje-chart id="shared"></lintje-chart>
<lintje-page-header id="shared"><script type="application/json">{"title":"Titel"}</script></lintje-page-header>
<script>
const byId=id=>document.getElementById(id)
byId('shared').data={bad}
const find = selector => stage.querySelector(selector)
const item = find('lintje-chart')
{ const item = find('lintje-page-header'); item.data = {title} }
item.data = { chart, description }
</script>`,
    )
    const result = run('check.mjs', reference, '--coverage', file)
    expect(result.status).toBe(0)
    expect(result.out).toContain('inline.html:5  overgeslagen (tag onbekend)')
    expect(result.out).toContain(
      '4 datatoewijzingen gevonden · 3 gecontroleerd · 0 deels gecontroleerd · 1 overgeslagen',
    )
  })

  it('uses the JS syntax tree without interpreting functions or imports', () => {
    const file = join(dir, 'host.ts')
    writeFileSync(
      file,
      `import { make } from './never-loaded'
const header = document.querySelector('lintje-page-header')!
const example = /header.data = {}/
header.data = make()
header.data = {title: 'Title', wrong: true}
`,
    )
    const result = run('check.mjs', reference, '--coverage', file)
    expect(result.out).toContain('host.ts:5  fout  lintje-page-header.data.wrong')
    expect(result.out).toContain(
      '2 datatoewijzingen gevonden · 1 gecontroleerd · 0 deels gecontroleerd · 1 overgeslagen',
    )
  })

  it('keeps ambiguous targets, computed indices and unresolved calls out of coverage', () => {
    const file = join(dir, 'dynamic.js')
    writeFileSync(
      file,
      `function edit(view){ view.data={wrong: true} }
edit(stage.querySelector('lintje-chart'))
edit(stage.querySelector('lintje-page-header'))
const items=[{wrong:true}]
const chart=stage.querySelector('lintje-chart')
chart.data=items[index]
chart.data=unknown()`,
    )
    const result = run('check.mjs', reference, '--coverage', file)
    expect(result.status).toBe(0)
    expect(result.out).toContain('3 overgeslagen')
  })

  it('checks each assignment independently of later uses of the same object', () => {
    const file = join(dir, 'order.js')
    writeFileSync(
      file,
      `const chart = document.querySelector('lintje-chart')
const options = { chart: {kind: 'line', labels: [], series: []} }
chart.data = options
console.log(options)
options.description = 'Aanvragen'
chart.data = options
delete options.description`,
    )
    const result = run('check.mjs', reference, '--coverage', file)
    expect(result.status).toBe(1)
    expect(result.out).toContain('lintje-chart.data.description  verplicht in ChartData')
    expect(result.out).toContain('1 fout(en), 0 hint(s)')
    expect(result.out).toContain('1 gecontroleerd · 1 deels gecontroleerd · 0 overgeslagen')
    const [logged] = checkAll([
      `const data = {chart}
document.querySelector('lintje-chart').data = data
console.log(data)`,
    ])
    expect(logged).toContain('lintje-chart.data.description')
  })

  it('checks listener calls and markup bindings without treating text as code', () => {
    const lines = check(
      'listeners.html',
      `<script type="application/ld+json">
{"description":"addEventListener('lintje-tekst', handler) <div @lintje-tekst=fn></div>"}
</script>
<template><script>window.addEventListener('lintje-inert', fn)</script></template>
<script>
const example = "el.addEventListener('lintje-string', fn)"
document.addEventListener('lintje-onbekend', fn)
</script>
<div @lintje-onbekend="fn"></div>`,
    )
    expect(lines).toEqual([
      '7  fout  lintje-onbekend  is geen event van een tag',
      '9  fout  lintje-onbekend  is geen event van een tag',
    ])
  })

  it('asks for no field of an object that is filled in after its declaration', () => {
    const table = "document.querySelector('lintje-data-table').data = data"
    const start = "const data = { rows, columns, rowKey: 'id', caption: '' }\n"
    const changes = [
      "data.caption = 'Loketten'",
      "Object.assign(data, { caption: 'Loketten' })",
      'fill(data)',
      'const same = data',
      "data['caption'] = title",
    ]
    const found = checkAll([
      ...changes.map((change) => `${start}${change}\n${table}`),
      "const data = { chart: { kind: 'line' } }\ndata.chart.kind = kind\ndocument.querySelector('lintje-chart').data = data",
      // A field that does not exist stays wrong, and reading an object changes nothing.
      `const data = { typo: 1 }\ndata.caption = title\n${table}`,
      `${start}if (data.rows) show()\n${table}`,
      // The same object under another name, and a copy that shares what is nested.
      `${start}const holder = {}\nholder.data = data\nholder.data.caption = 'Loketten'\n${table}`,
      "const data = { chart: { kind: 'line' }, description }\nconst copy = { ...data }\nObject.assign(copy.chart, rest)\ndocument.querySelector('lintje-chart').data = data",
      "const data = { chart: { kind: 'line' }, description }\nconst chart = data.chart || {}\nObject.assign(chart, rest)\ndocument.querySelector('lintje-chart').data = data",
      `const data = { rows, columns, rowKey: 'id', caption, temp: 1 }\ndelete data.temp\n${table}`,
    ])
    expect(found.slice(0, 6)).toEqual(['', '', '', '', '', ''])
    expect(found[6]).toContain('data.typo')
    expect(found[7]).toContain('caption')
    expect(found.slice(8)).toEqual(['', '', '', ''])
  })

  it('reads through a type, as `as`, `satisfies` and `!` leave the value alone', () => {
    const file = join(dir, 'typed.ts')
    writeFileSync(
      file,
      `const head = document.querySelector('lintje-page-header') as LintjePageHeader
head.data = { title: 'Titel', wrong: 1 } satisfies PageHeaderData
head!.data = { title: 'Titel', other: 1 } as PageHeaderData
const data = { title: 'Titel', third: 1 } as const
;(head as any).data = data
const { data: part } = { data: {} }
head.data = part
const find = ((s: string) => document.querySelector(s)) satisfies (s: string) => Element | null
find('lintje-page-header')!.data = { title: 'Titel', fourth: 1 }`,
    )
    const { out } = run('check.mjs', reference, '--coverage', file)
    for (const field of ['wrong', 'other', 'third', 'fourth'])
      expect(out).toContain(`data.${field}`)
    expect(out).toContain('4 fout(en), 0 hint(s)')
    expect(out).toContain('5 datatoewijzingen gevonden · 4 gecontroleerd')
  })

  it('reads on after JSX that other compilers build, and skips a script that is broken', () => {
    const wrong = "document.querySelector('lintje-chart').data = { typo: 1 }"
    for (const jsx of ['<p>x > y</p>', '<p>a } b</p>', '<p title={first, second} />'])
      expect(check('page.jsx', `const part = ${jsx}\n${wrong}`).join(' ')).toContain('data.typo')
    expect(check('classic.js', `var n = 010\n${wrong}`).join(' ')).toContain('data.typo')
    for (const broken of ['let a = ;', 'let a; let a;', 'const p = <p>x > y</p>; let a; let a;'])
      expect(check('page.jsx', `${broken}\n${wrong}`).join(' ')).toMatch(/^1  hint  script/)
  })

  it('reads only the scripts that run, with what a server template fills in', () => {
    const chart = "document.querySelector('lintje-chart').data = "
    expect(
      check(
        'template.html',
        `<!-- <script>${chart}{ typo: 1 }</script> -->
<script type="importmap">{"imports":{"a":"./a.js"}}</script>
<script type=" application/ld+json ">{"@context":"x"}</script>
<template><script>${chart}{}</script></template>
<script src="host.js">${chart}{}</script>
<script type="text/template"><p>{{ text }}</p></script>
<script>
const rows = {{ rows|safe }};
document.addEventListener('lintje-{{ action }}', handler)
{% if wide %}
${chart}{ chart: { kind: '{{ kind }}' }, description: "{% trans 'Omzet' %}" }
{% endif %}
</script>
<script>const total = <%= total %>; const name = <?= $name ?>;
const list = <?php echo json_encode($rows); ?>;
${chart}{ <?php echo $fields; ?> };
${chart}{ {% include 'fields.js' %} };</script>`,
      ),
    ).toEqual([])
    const lines = check(
      'typed.html',
      `<script type="module" data-note="skip src=x">
{% if wide %}
${chart}{ chart, description, typo: 1 }
{% endif %}
</script>`,
    )
    expect(lines).toHaveLength(1)
    expect(lines[0]).toContain('3  fout  lintje-chart.data.typo')
  })

  it('names a file it cannot read and an option it does not know', () => {
    const missing = run('check.mjs', reference, join(dir, 'missing.html'))
    expect(missing.status).toBe(2)
    expect(missing.err).toMatch(/^Kan .*missing\.html niet lezen: bestaat niet\.\n$/)
    expect(run('check.mjs', reference, dir).err).toContain('is een map')
    const option = run('check.mjs', reference, '--covrage', 'page.html')
    expect(option.status).toBe(2)
    expect(option.err).toContain('Onbekende optie: --covrage')
    expect(run('check.mjs', reference, '--summary', '--help')).toMatchObject({
      status: 0,
      out: 'npx lintje check [--coverage] [--context=bestand] <bestand…>\n',
    })
  })

  it('starts from the skill, also with a version that knows no coverage', () => {
    const start = (base: string, ...args: string[]) =>
      spawnSync(process.execPath, ['skills/lintje/check.mjs', join(base, 'tokens.json'), ...args], {
        encoding: 'utf8',
      })
    const install = (name: string, code: string) => {
      const base = join(dir, name)
      mkdirSync(join(base, 'skills/lintje'), { recursive: true })
      writeFileSync(join(base, 'skills/lintje/check.mjs'), code)
      return base
    }
    const show = 'console.log(JSON.stringify(process.argv.slice(3)))'
    const args = ['--coverage', '--context=base.html', 'page.html']
    expect(JSON.parse(start(install('new', `// --coverage\n${show}`), ...args).stdout)).toEqual(
      args,
    )
    const old = start(install('old', show), ...args)
    expect(JSON.parse(old.stdout)).toEqual(['page.html'])
    expect(old.stderr).toContain('weggelaten')
    const none = start(join(dir, 'nowhere'), 'page.html')
    expect(none.status).toBe(2)
    expect(none.stderr).toContain('Geen controle gevonden')
  })

  it('checks captions, variants, inherited fields and values supplied at runtime', () => {
    const table = "document.querySelector('lintje-data-table').data = "
    const chart = "const c = document.createElement('lintje-chart'); c.data = "
    const [caption, spread, missing, dynamic, empty, short] = checkAll([
      table + "{ rows,columns,rowKey:'id',caption:'  ' }",
      table + "{ ...base, title:'Naam, }',mode:'light',rows: make(a,b) }",
      chart + "{ chart:{kind:'missing'}, description:'Omzet' }",
      chart + '{ chart: {kind: dynamic}, description: getText() }',
      chart + "{ chart, description: '' }",
      chart + '{chart, description, title, mode, state}',
    ])
    expect(caption).toContain('caption')
    expect(spread).toBe('')
    expect(missing).toContain('chart.kind')
    expect(dynamic).toBe('')
    expect(empty).toContain('beschrijving')
    expect(short).toBe('')
  })

  it('checks nested data in a server-rendered markup and skips other properties', () => {
    const markup =
      '<lintje-chart><script type="application/json">{"chart":{"kind":"line","labels":[],"series":[{"label":"A","values":[],"typo":1}]},"description":"Verloop"}</script></lintje-chart>'
    expect(check('server.html', markup).join(' ')).toContain('chart.series[0].typo')
    expect(check('server.html', markup.replace('<script', '<script data-prop="other"'))).toEqual([])
  })

  it('recognises visually hidden text and flags custom button styling', () => {
    expect(
      check(
        'host.css',
        '.sr { position:absolute; margin:-1px; overflow:hidden; clip:rect(0 0 0 0) }',
      ),
    ).toEqual([])
    expect(
      check(
        'host.css',
        '.action-button { padding: var(--space-2); background: var(--color-bg-page); }',
      )[0],
    ).toContain('lintje-button')
    expect(check('host.css', '.x { margin:-1px; }')[0]).toContain('fout')
  })

  it('finds nothing wrong with the HTML of the guides', () => {
    const files = readdirSync('docs/guides').flatMap((guide) => {
      const text = readFileSync(`docs/guides/${guide}`, 'utf8')
      return [...text.matchAll(/```html\n([\s\S]*?)```/g)].map(([, block], index) => {
        const file = join(dir, `${guide}-${index}.html`)
        writeFileSync(file, block!)
        return file
      })
    })
    expect(files.length).toBeGreaterThan(10)
    const { lines } = run('check.mjs', reference, ...files)
    expect(lines.filter((line) => line.includes('  fout  '))).toEqual([])
  })
})

it('checks rendered fields and dispatched events against the source contracts', () => {
  const issues = checkRendered(
    [['lintje-chart', { descripton: 'test' }]],
    [['lintje-chart', 'lintje-invented']],
  )
  expect(issues).toContain('lintje-chart.data.descripton bestaat niet in ChartData')
  expect(issues).toContain('lintje-chart stuurt een onbekend event lintje-invented')
})
