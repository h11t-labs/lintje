/**
 * Disabled: every field looks the same when it is off, also over an error. The text is faint, the
 * surface subtle, the border the strong one at 1 px, the pointer `not-allowed`, and nothing dims
 * the field: the same as the text input, in light and dark and in both house styles.
 */
import { afterEach, describe, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'
import '../../components/inputs/combobox/combobox'
import '../../components/inputs/date-input/date-input'
import '../../components/inputs/date-range/date-range'
import '../../components/inputs/file-upload/file-upload'
import '../../components/inputs/find/find'
import '../../components/inputs/multiselect/multiselect'
import '../../components/inputs/number-input/number-input'
import '../../components/inputs/radio-group/radio-group'
import '../../components/inputs/segmented/segmented'
import '../../components/inputs/select/select'
import '../../components/inputs/tag-input/tag-input'
import '../../components/inputs/text-editor/text-editor'
import '../../components/inputs/text-input/text-input'
import '../../components/inputs/textarea/textarea'
import '../../components/inputs/time-input/time-input'
import { frames } from '../../core/test-frames'

type Lit = HTMLElement & { updateComplete: Promise<unknown> }

const OPTIONS = [
  { value: 'a', label: 'Alfa' },
  { value: 'b', label: 'Bravo' },
]

/** One field: the part that draws its surface and border, and the part that draws its text. */
interface Row {
  tag: string
  props?: object
  surface: string
  text: string
  /** The part that draws the border, where it is not the surface: the editor's frame. */
  edge?: string
  /** The drop zone has a 2 px dashed edge of its own and no pointer of its own. */
  zone?: boolean
}

const ROWS: Row[] = [
  {
    tag: 'lintje-text-input',
    props: { value: 'Jansen' },
    surface: '.lintje-field__box',
    text: '.lintje-field__control',
  },
  {
    tag: 'lintje-select',
    props: { options: OPTIONS, value: 'a' },
    surface: '.lintje-select__control',
    text: '.lintje-select__control',
  },
  {
    tag: 'lintje-combobox',
    props: { options: OPTIONS, value: 'a' },
    surface: '.lintje-combobox__control',
    text: '.lintje-combobox__control',
  },
  {
    tag: 'lintje-multiselect',
    props: { options: OPTIONS, selected: ['a'] },
    surface: '.lintje-multiselect__field',
    text: '.lintje-multiselect__field',
  },
  {
    tag: 'lintje-date-input',
    props: { value: '2026-10-04' },
    surface: '.lintje-date-input__control',
    text: '.lintje-date-input__control',
  },
  {
    tag: 'lintje-segmented',
    props: { options: OPTIONS, value: 'a' },
    surface: '.lintje-segmented',
    text: '.lintje-segmented__option:not(.is-pressed)',
  },
  {
    tag: 'lintje-number-input',
    props: { value: 3 },
    surface: '.lintje-number-input',
    text: '.lintje-number-input__control',
  },
  {
    tag: 'lintje-textarea',
    props: { value: 'Toelichting' },
    surface: '.lintje-textarea__control',
    text: '.lintje-textarea__control',
  },
  {
    tag: 'lintje-tag-input',
    props: { value: ['plan'] },
    surface: '.lintje-tag-input',
    text: '.lintje-tag-input__chip',
  },
  {
    tag: 'lintje-find',
    props: { value: 'plan' },
    surface: '.lintje-find',
    text: '.lintje-find__control',
  },
  {
    tag: 'lintje-date-range',
    surface: '.lintje-date-range__field',
    text: '.lintje-date-range__field',
  },
  {
    tag: 'lintje-time-input',
    props: { value: '09:30' },
    surface: '.lintje-time-input__control',
    text: '.lintje-time-input__control',
  },
  {
    tag: 'lintje-text-editor',
    props: { value: 'Toelichting' },
    surface: '.lintje-text-editor__surface',
    text: '.lintje-text-editor__surface',
    edge: '.lintje-text-editor',
  },
  {
    tag: 'lintje-file-upload',
    surface: '.lintje-file-upload',
    text: '.lintje-file-upload__text',
    zone: true,
  },
]

async function mount(tag: string, props: object): Promise<Lit> {
  const element = Object.assign(document.createElement(tag), props) as Lit
  document.body.append(element)
  await element.updateComplete
  await frames()
  return element
}

const part = (element: Element, selector: string): Element =>
  element.shadowRoot!.querySelector(selector)!

const parent = (node: Element): Element | null =>
  node.parentElement ?? ((node.getRootNode() as ShadowRoot).host as Element | undefined) ?? null

/** The opacity the element is drawn with: its own and every ancestor's, across shadow roots. */
function opacityOf(element: Element): number {
  let opacity = 1
  for (let node: Element | null = element; node; node = parent(node)) {
    opacity *= Number(getComputedStyle(node).opacity)
  }
  return opacity
}

/** A token as the browser resolves it on the page. */
function token(name: string): string {
  const probe = document.createElement('i')
  probe.style.color = `var(${name})`
  document.body.append(probe)
  const colour = getComputedStyle(probe).color
  probe.remove()
  return colour
}

afterEach(() => {
  document.documentElement.dataset.mode = 'light'
  delete document.documentElement.dataset.styleVersion
  document.body.replaceChildren()
})

/** Both house styles in both modes; the earlier style is the page without the attribute. */
const LOOKS = (['classic', 'new'] as const).flatMap((style) =>
  (['light', 'dark'] as const).map((mode) => [style, mode] as const),
)

function look(style: 'classic' | 'new', mode: 'light' | 'dark'): void {
  document.documentElement.dataset.mode = mode
  if (style === 'new') document.documentElement.dataset.styleVersion = 'new'
}

describe.each(ROWS)('$tag', (row) => {
  describe.each([
    ['disabled', {}],
    ['disabled over an error', { error: 'Vul dit veld in.' }],
  ] as const)('%s', (_, extra) => {
    it.each(LOOKS)('looks as every disabled field in the %s style, %s', async (style, mode) => {
      look(style, mode)
      const element = await mount(row.tag, { ...row.props, ...extra, disabled: true })
      const surface = getComputedStyle(part(element, row.surface))
      const edge = getComputedStyle(part(element, row.edge ?? row.surface))
      const text = part(element, row.text)
      expect(surface.backgroundColor).toBe(token('--color-bg-subtle'))
      expect(edge.borderTopColor).toBe(token('--color-border-strong'))
      expect(edge.borderLeftColor).toBe(token('--color-border-strong'))
      expect(getComputedStyle(text).color).toBe(token('--color-text-disabled'))
      expect(opacityOf(text)).toBe(1)
      if (row.zone) {
        expect(edge.borderTopStyle).toBe('dashed')
      } else {
        expect(edge.borderTopWidth).toBe('1px')
        expect(getComputedStyle(text).cursor).toBe('not-allowed')
      }
    })
  })
})

describe('the reset button of a disabled field', () => {
  it.each(LOOKS)('is faint text without a line in the %s style, %s', async (style, mode) => {
    look(style, mode)
    const element = await mount('lintje-text-input', {
      label: 'Naam',
      value: 'Overleg',
      modified: true,
      resetLabel: 'Leegmaken',
      disabled: true,
    })
    const reset = getComputedStyle(part(element, '.lintje-field__reset'))
    expect(reset.color).toBe(token('--color-text-disabled'))
    expect(reset.textDecorationLine).toBe('none')
    expect(reset.cursor).toBe('not-allowed')
  })
})

const DESCRIBED = [
  { value: 'a', label: 'Alfa', description: 'De eerste' },
  { value: 'b', label: 'Bravo', description: 'De tweede', disabled: true },
  { value: 'c', label: 'Charlie', description: 'De derde' },
]

describe('lintje-radio-group with an option off', () => {
  // The group off and one option off draw the same: the label and the description both faint.
  describe.each([
    ['one option', { options: DESCRIBED }, 1],
    ['the whole group', { options: DESCRIBED, disabled: true }, 0],
  ] as const)('%s', (_, props, index) => {
    describe.each([
      ['lines', '.lintje-field__hint'],
      ['cards', '.lintje-radio-group__description'],
    ] as const)('as %s', (variant, description) => {
      it.each(LOOKS)('draws all its text faint in the %s style, %s', async (style, mode) => {
        look(style, mode)
        const element = await mount('lintje-radio-group', { ...props, variant, label: 'Keuze' })
        const label = element.shadowRoot!.querySelectorAll('.lintje-choice')[index]!
        const line = (variant === 'cards' ? label : label.parentElement!).querySelector(
          description,
        )!
        expect(getComputedStyle(label).color).toBe(token('--color-text-disabled'))
        expect(getComputedStyle(label).cursor).toBe('not-allowed')
        expect(getComputedStyle(line).color).toBe(token('--color-text-disabled'))
        expect(opacityOf(line)).toBe(1)
      })
    })
  })

  it.each(['lines', 'cards'])('is passed by the arrow keys and clicks as %s', async (variant) => {
    const element = await mount('lintje-radio-group', {
      options: DESCRIBED,
      value: 'a',
      variant,
      label: 'Keuze',
    })
    const changes: string[] = []
    element.addEventListener('lintje-change', (event) =>
      changes.push((event as CustomEvent<{ value: string }>).detail.value),
    )
    const radios = [...element.shadowRoot!.querySelectorAll<HTMLInputElement>('input')]
    radios[0]!.focus()
    await userEvent.keyboard('{ArrowDown}')
    expect(element.shadowRoot!.activeElement).toBe(radios[2])
    radios[1]!.closest('label')!.click()
    expect(radios[1]!.checked).toBe(false)
    expect(changes).toEqual(['c'])
  })

  it('posts a value that names it as empty, and a required group is then missing', async () => {
    const form = document.createElement('form')
    document.body.append(form)
    const element = Object.assign(document.createElement('lintje-radio-group'), {
      options: DESCRIBED,
      name: 'keuze',
      label: 'Keuze',
      required: true,
      value: 'b',
    }) as Lit
    form.append(element)
    await element.updateComplete
    expect(new FormData(form).get('keuze')).toBe('')
    expect(form.checkValidity()).toBe(false)
  })
})
