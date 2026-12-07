/**
 * Error width: a field with a width of its own keeps the room for the new style's error bar and
 * its inset at rest too. An error then changes neither its width nor where its neighbour stands,
 * and a typed value stays in view; a fluid field takes the bar from its room.
 */
import { afterEach, describe, expect, it } from 'vitest'
import '../../components/inputs/multiselect/multiselect'
import '../../components/inputs/number-input/number-input'
import '../../components/inputs/range/range'
import '../../components/inputs/select/select'
import '../../components/inputs/text-input/text-input'
import '../../components/inputs/time-input/time-input'

type Lit = HTMLElement & { updateComplete: Promise<unknown> }

const frame = (): Promise<void> => new Promise((resolve) => requestAnimationFrame(() => resolve()))

const OPTIONS = [
  { value: 'a', label: 'Alfa' },
  { value: 'b', label: 'Bravo' },
]

interface Row {
  tag: string
  props: object
  /** The box whose width the reader sees. */
  box: string
  /** The part that holds the typed text, which must not scroll. */
  text?: string
}

const ROWS: Row[] = [
  {
    tag: 'lintje-time-input',
    props: { value: '19:30' },
    box: '.lintje-time-input__control',
    text: '.lintje-time-input__control',
  },
  { tag: 'lintje-select', props: { options: OPTIONS, value: 'a' }, box: '.lintje-select__control' },
  {
    tag: 'lintje-multiselect',
    props: { options: OPTIONS, value: ['a'] },
    box: '.lintje-multiselect__field',
  },
  { tag: 'lintje-range', props: { min: 0, max: 10, value: 4 }, box: '.lintje-range' },
]

afterEach(() => {
  delete document.documentElement.dataset.styleVersion
  document.body.replaceChildren()
})

async function mount(tag: string, props: object, width = '600px'): Promise<Lit> {
  const column = document.createElement('div')
  column.style.width = width
  const element = Object.assign(document.createElement(tag), {
    label: 'Veld',
    ...props,
  }) as unknown as Lit
  column.append(element)
  document.body.append(column)
  await element.updateComplete
  await frame()
  return element
}

const part = (element: Element, selector: string): HTMLElement =>
  element.shadowRoot!.querySelector<HTMLElement>(selector)!

const STYLES = ['classic', 'new'] as const

function look(style: (typeof STYLES)[number]): void {
  if (style === 'new') document.documentElement.dataset.styleVersion = 'new'
}

describe.each(ROWS)('$tag', (row) => {
  it.each(STYLES)('keeps its width in error, in the %s style', async (style) => {
    look(style)
    const rest = await mount(row.tag, row.props)
    const restWidth = rest.getBoundingClientRect().width
    rest.parentElement!.remove()

    const error = await mount(row.tag, { ...row.props, error: 'Kies een andere waarde.' })
    expect(error.shadowRoot!.querySelector('.lintje-field__error')).not.toBeNull()
    expect(error.getBoundingClientRect().width).toBe(restWidth)
    if (row.text) {
      const text = part(error, row.text)
      expect(text.scrollWidth).toBeLessThanOrEqual(text.clientWidth)
    }
  })
})

describe('two time fields on one line', () => {
  it.each(STYLES)(
    'the second stays put when the first shows an error, in the %s style',
    async (style) => {
      look(style)
      const line = document.createElement('div')
      line.style.cssText = 'display: flex; gap: 16px; width: 600px'
      const from = Object.assign(document.createElement('lintje-time-input'), {
        label: 'Van',
        value: '19:30',
      }) as unknown as Lit & { error?: string }
      const to = Object.assign(document.createElement('lintje-time-input'), {
        label: 'Tot',
        value: '21:00',
      }) as unknown as Lit
      line.append(from, to)
      document.body.append(line)
      await to.updateComplete
      await frame()
      const restLeft = to.getBoundingClientRect().left
      from.error = 'Kies uiterlijk 18:00.'
      await from.updateComplete
      await frame()
      expect(to.getBoundingClientRect().left).toBe(restLeft)
    },
  )
})

describe('a fluid field', () => {
  it('stays inside its column in error', async () => {
    look('new')
    for (const tag of ['lintje-text-input', 'lintje-number-input']) {
      const element = await mount(tag, { error: 'Vul dit veld in.' }, '100px')
      expect(element.getBoundingClientRect().width).toBe(100)
      element.parentElement!.remove()
    }
  })
})
