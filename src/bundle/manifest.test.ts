/**
 * The tag reference is derived from the source (`scripts/manifest.mjs`), so it has to find
 * every tag the bundle defines, with its properties, events and slots.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { buildDataTypes, buildManifest, declarationsByTag } from '../../scripts/manifest.mjs'
import { LINTJE_TAGS } from './index'

const declarations = declarationsByTag(buildManifest('src'))
const of = (tag: string) => declarations.get(tag)!
const data = buildDataTypes('src')

describe('the tag reference', () => {
  it('describes every tag of the bundle, and no other', () => {
    expect([...declarations.keys()].sort()).toEqual([...LINTJE_TAGS].sort())
  })

  it('says what every tag is', () => {
    const silent = [...declarations.values()].filter((d) => !d.description).map((d) => d.tagName)
    expect(silent).toEqual([])
  })

  it('reads properties with their attribute, type and default, inherited ones included', () => {
    const field = (name: string) =>
      of('lintje-text-input').members.find((member) => member.name === name)
    expect(field('commitOn')).toMatchObject({ attribute: 'commit', default: "'change'" })
    expect(field('hideLabel')).toMatchObject({
      attribute: 'hide-label',
      type: { text: 'boolean' },
      inheritedFrom: { name: 'LintjeInputElement' },
    })
  })

  it('takes the start value a tag gives an inherited property', () => {
    const hideLabel = of('lintje-find').members.find((member) => member.name === 'hideLabel')
    expect(hideLabel).toMatchObject({
      default: 'true',
      inheritedFrom: { name: 'LintjeInputElement' },
    })
    const hint = of('lintje-date-input').attributes.find((attribute) => attribute.name === 'hint')
    expect(hint?.default).toBe("'dd-mm-jjjj'")
  })

  it('leaves a property without an attribute out of the attributes', () => {
    const list = of('lintje-job-list')
    expect(list.members.map((member) => member.name)).toContain('jobs')
    expect(list.attributes.map((attribute) => attribute.name)).not.toContain('jobs')
  })

  it('reads a property held by a getter and setter once, with the doc and type of its accessor', () => {
    const range = of('lintje-date-range')
    expect(range.members.filter((member) => member.name === 'range')).toEqual([
      expect.objectContaining({
        type: { text: 'DateRange' },
        description: expect.stringContaining('@deprecated'),
      }),
    ])
    expect(range.methods.map((method) => method.name)).not.toContain('range')
    const selected = of('lintje-multiselect').members.find((member) => member.name === 'selected')
    expect(selected?.description).toContain('@deprecated')
  })

  it('finds the events a tag sends, also by a name it holds in a table', () => {
    const names = (tag: string) => of(tag).events.map((event) => event.name)
    expect(names('lintje-tile')).toEqual([
      'lintje-tile-download',
      'lintje-tile-expand',
      'lintje-toggle',
    ])
    expect(names('lintje-job-list')).toContain('lintje-job-retry')
  })

  const eventType = (tag: string, name: string) =>
    of(tag).events.find((event) => event.name === name)?.type.text

  it('gives lintje-navigate the href a link sends, with newTab on a modifier click', () => {
    for (const tag of ['lintje-chart', 'lintje-map', 'lintje-data-table', 'lintje-breadcrumbs'])
      expect(eventType(tag, 'lintje-navigate')).toBe('CustomEvent<{ href, newTab? }>')
  })

  it('gives every name of a union-typed emit that call’s detail', () => {
    for (const name of ['cancel', 'retry', 'resume', 'remove'])
      expect(eventType('lintje-job-list', `lintje-job-${name}`)).toBe('CustomEvent<{ id }>')
    for (const name of ['lintje-row-click', 'lintje-row-open'])
      expect(eventType('lintje-data-table', name)).toBe('CustomEvent<RowClickDetail>')
  })

  it('reads the detail of every data table event, a field and a nullable type included', () => {
    expect(eventType('lintje-data-table', 'lintje-sort-change')).toBe(
      'CustomEvent<SortState | null>',
    )
    expect(eventType('lintje-data-table', 'lintje-cell-edit')).toBe(
      'CustomEvent<{ id, column, value }>',
    )
    expect(eventType('lintje-data-table', 'lintje-columns-change')).toBe(
      'CustomEvent<{ order, hidden }>',
    )
  })

  it('writes a detail as an object shape or a type name, never as source code', () => {
    const types = [...declarations.values()].flatMap((d) => d.events.map((e) => e.type.text))
    const code = types.filter(
      (text) =>
        !/^CustomEvent(<(\{ .* \}|[A-Z][\w.]*(<[\w, ]+>)?(\[\])?( \| null)?)>)?$/.test(text),
    )
    expect(code).toEqual([])
  })

  it('names a detail only after a type a host can look up', () => {
    const names = [...declarations.values()].flatMap((d) =>
      d.events.flatMap((e) => /^CustomEvent<([A-Z]\w*)/.exec(e.type.text)?.[1] ?? []),
    )
    const unknown = names.filter((name) => name !== 'Record' && !data.types[name])
    expect(unknown).toEqual([])
  })

  it('finds what a host may call: the public methods and getters that carry a doc', () => {
    const names = of('lintje-form').methods.map((method) => method.name)
    expect(names).toEqual(expect.arrayContaining(['submit', 'saved', 'restoredDraft']))
    expect(of('lintje-badge').methods).toEqual([])
  })

  it('finds the slots', () => {
    const slots = of('lintje-tile').slots.map((slot) => slot.name)
    expect(slots).toEqual(expect.arrayContaining(['', 'legend', 'footnote']))
  })

  it('names a slot bound per item after the field, not as the default slot', () => {
    for (const tag of ['lintje-stepper', 'lintje-tabs']) {
      const slots = of(tag).slots
      expect(slots.map((slot) => slot.name)).toEqual(['<value>'])
      expect(slots[0]!.description).toContain('per item')
    }
  })
})

describe('the events guide', () => {
  const guide = readFileSync('docs/guides/events.md', 'utf8')

  it('lists the download a data table with host paging leaves to the host', () => {
    expect(guide).toMatch(
      /^\| `lintje-tile-download` \| `lintje-data-table` \(met `paging: 'host'`/m,
    )
  })
})

describe('what the pages guide and the skills name', () => {
  const guide = readFileSync('docs/guides/pages.md', 'utf8')
  const names = readdirSync('skills')
  const skill = names.map((name) => readFileSync(`skills/${name}/SKILL.md`, 'utf8')).join('\n')

  it('is an element of the bundle', () => {
    // `lintje-*` stands for every tag, and an event is named beside its `detail` in the events guide.
    const events = new Set([...declarations.values()].flatMap((d) => d.events.map((e) => e.name)))
    const named = [...(guide + skill).matchAll(/lintje-[a-z]+(?:-[a-z]+)*/g)].map(([name]) => name)
    expect(named.length).toBeGreaterThan(40)
    expect(
      [...new Set(named)].filter(
        (name) => !declarations.has(name) && !events.has(name) && !names.includes(name),
      ),
    ).toEqual([])
  })

  it('is a word of the reference, where it names an attribute, a field or a value', () => {
    const words = new Set(
      `${JSON.stringify([...declarations.values()])} ${JSON.stringify(data)}`.match(/[A-Za-z-]+/g),
    )
    const named = [...guide.matchAll(/`([a-z][A-Za-z-]*)(?:: '[a-z]+'|="[a-z-]+")?`/g)].map(
      (m) => m[1]!,
    )
    expect(named.length).toBeGreaterThan(20)
    expect([...new Set(named)].filter((name) => !words.has(name))).toEqual([])
  })

  it('is a guide or an example that exists', () => {
    const guides = [...skill.matchAll(/`(?:<naslag>\/guides\/)?([a-z-]+\.md)`/g)].map((m) => m[1]!)
    const examples = [...guide.matchAll(/`examples\/([a-z]+)\//g)].map((match) => match[1]!)
    expect(guides.filter((file) => !existsSync(`docs/guides/${file}`))).toEqual([])
    const types = /<naslag>\/types\/(components\/[^`]+)\.d\.ts/.exec(skill)![1]!
    expect(existsSync(`src/${types}.ts`)).toBe(true)
    expect(examples.length).toBeGreaterThan(5)
    expect(examples.filter((name) => !existsSync(`examples/${name}/index.html`))).toEqual([])
  })
})

describe('the data types', () => {
  const type = (name: string) => data.types[name]!

  it('tells a chart spec as one table per kind', () => {
    const spec = type('ChartSpec')
    if (spec.kind !== 'union') throw new Error('ChartSpec is not a union')
    expect(spec.discriminant).toBe('kind')
    expect(spec.variants.map((variant) => variant.value)).toEqual([
      'line',
      'bar',
      'horizontal-bar',
      'target-progress',
      'grouped-bar',
      'stacked-bar',
      'stacked-area',
      'pie',
      'dual-axis',
      'scatter',
      'heatmap',
      'histogram',
      'radar',
      'dumbbell',
      'treemap',
      'sankey',
    ])
    const pie = spec.variants.find((variant) => variant.value === 'pie')!
    const field = (name: string) => pie.fields.find((f) => f.name === name)
    expect(pie.fields.map((f) => f.name)).not.toContain('kind')
    expect(field('segments')).toMatchObject({ optional: false })
    expect(field('donut')).toMatchObject({ optional: true })
    expect(field('color')?.description).toMatch(/^The variable the pie divides/)
  })

  it('tells an interface with what it extends and what its fields say', () => {
    const chart = type('ChartData')
    if (chart.kind !== 'interface') throw new Error('ChartData is not an interface')
    expect(chart.module).toBe('src/types.ts')
    expect(chart.extends).toEqual(['FrameSettings', 'TileData', 'ContentState'])
    const field = (name: string) => chart.fields.find((f) => f.name === name)
    expect(field('chart')).toMatchObject({ type: 'ChartSpec', optional: false })
    expect(field('description')).toMatchObject({ optional: false })
    expect(field('description')?.description).toMatch(/^The chart's `<desc>`/)
  })

  it('writes a type that is no object out as its text', () => {
    const content = type('ContentState')
    if (content.kind !== 'interface') throw new Error('ContentState is not an interface')
    expect(content.fields.find((f) => f.name === 'state')?.type).toBe('ContentStateKind')
    expect(type('ContentStateKind')).toMatchObject({
      kind: 'alias',
      text: "'ready' | 'loading' | 'empty' | 'error'",
    })
    expect(type('ButtonVariant')).toMatchObject({ kind: 'alias' })
  })

  it('tells a filter as one interface, its kind a union of strings', () => {
    const filter = type('FilterDefinition')
    expect(filter.kind).toBe('interface')
    expect(type('FilterKind').kind).toBe('alias')
  })

  it('lets the contract speak where a name is declared twice', () => {
    expect(type('ContentState').module).toBe('src/types.ts')
    expect(data.duplicates?.map(({ name, modules }) => [name, modules[0]]).sort()).toEqual([
      ['ContentState', 'src/types.ts'],
      ['FilterValue', 'src/types.ts'],
      ['FrameSettings', 'src/types.ts'],
    ])
  })
})

describe('the events of a tag', () => {
  const events = (tag: string) => of(tag).events?.map((event) => event.name) ?? []

  it('gives an event to the class that sends it and its subclasses, not to its siblings', () => {
    expect(events('lintje-checkbox-group')).toContain('lintje-other-change')
    expect(events('lintje-radio-group')).toContain('lintje-other-change')
    expect(events('lintje-text-input')).not.toContain('lintje-other-change')
    expect(events('lintje-toggle')).not.toContain('lintje-other-change')
    expect(events('lintje-text-input')).toContain('lintje-values-change')
  })

  it('keeps two tags of one file apart; the owner keeps what its part sends', () => {
    expect(events('lintje-repeater')).toEqual(['lintje-row-add', 'lintje-row-remove'])
    expect(events('lintje-repeater-row')).not.toContain('lintje-row-add')
    expect(events('lintje-repeater-row')).toContain('lintje-row-remove')
  })
})
