/**
 * The radio group with an option off: its radio is off, it is never the group's value, and a
 * value that names it shows as no value, without an event.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { loadIcon, putIcons } from '../../../icons/loader'
import './radio-group'
import '../../forms/form/form'
import type { LintjeRadioGroup } from './radio-group'

const OPTIONS = [
  { value: 'post', label: 'Per post', description: 'Binnen vijf werkdagen' },
  { value: 'online', label: 'In de berichtenbox', description: 'Tijdelijk niet', disabled: true },
  { value: 'beide', label: 'Allebei' },
]

async function mount(props: Partial<LintjeRadioGroup> = {}): Promise<LintjeRadioGroup> {
  const element = document.createElement('lintje-radio-group') as LintjeRadioGroup
  Object.assign(element, { label: 'Levering', options: OPTIONS }, props)
  document.body.append(element)
  await element.updateComplete
  return element
}

const radios = (element: LintjeRadioGroup): HTMLInputElement[] => [
  ...element.renderRoot.querySelectorAll<HTMLInputElement>('input[type="radio"]'),
]

function listen(element: LintjeRadioGroup): string[] {
  const changes: string[] = []
  element.addEventListener('lintje-change', (event) =>
    changes.push((event as CustomEvent<{ value: string }>).detail.value),
  )
  return changes
}

beforeEach(() => {
  document.body.innerHTML = ''
})

describe('lintje-radio-group, an option off', () => {
  it.each(['lines', 'cards'] as const)('turns off its radio alone, as %s', async (variant) => {
    const element = await mount({ variant })
    expect(radios(element).map((radio) => radio.disabled)).toEqual([false, true, false])
    const labels = [...element.renderRoot.querySelectorAll('.lintje-choice')]
    expect(labels.map((label) => label.classList.contains('is-disabled'))).toEqual([
      false,
      true,
      false,
    ])
  })

  it('marks the row of a described option off, so its description goes faint too', async () => {
    const element = await mount()
    const rows = [...element.renderRoot.querySelectorAll('.lintje-radio-group__option')]
    expect(rows.map((row) => row.classList.contains('is-disabled'))).toEqual([false, true])
  })

  it('is not chosen by a click', async () => {
    const element = await mount({ value: 'post' })
    const changes = listen(element)
    radios(element)[1]!.click()
    await element.updateComplete
    expect(element.value).toBe('post')
    expect(radios(element)[0]!.checked).toBe(true)
    expect(radios(element)[1]!.checked).toBe(false)
    expect(changes).toEqual([])
  })

  it.each(['lines', 'cards'] as const)(
    'shows a value that names it as no value, without an event, as %s',
    async (variant) => {
      const element = await mount({ variant, value: 'post' })
      const changes = listen(element)
      element.value = 'online'
      await element.updateComplete
      expect(radios(element).some((radio) => radio.checked)).toBe(false)
      expect(element.renderRoot.querySelector('.is-selected')).toBeNull()
      expect(changes).toEqual([])
      // The value stays the host's: it is shown again once the option is on.
      element.options = OPTIONS.map((option) => ({ ...option, disabled: false }))
      await element.updateComplete
      expect(radios(element)[1]!.checked).toBe(true)
    },
  )

  it('leaves the whole group off as before, the chosen radio still checked', async () => {
    const element = await mount({ value: 'beide', disabled: true })
    expect(radios(element).every((radio) => radio.disabled)).toBe(true)
    expect(radios(element)[2]!.checked).toBe(true)
  })

  it('hands a value that names it to lintje-form as empty', async () => {
    const form = document.createElement('lintje-form')
    const element = document.createElement('lintje-radio-group') as LintjeRadioGroup
    Object.assign(element, { name: 'levering', label: 'Levering', options: OPTIONS })
    form.append(element)
    document.body.append(form)
    await form.updateComplete
    element.value = 'online'
    await element.updateComplete
    expect(form.collect().levering).toBe('')
    element.value = 'beide'
    await element.updateComplete
    expect(form.collect().levering).toBe('beide')
  })
})

describe('lintje-radio-group, counts', () => {
  const COUNTED = [
    { value: 'alle', label: 'Alle eigenaren', count: 12 },
    { value: 'toezicht', label: 'Directie Toezicht', count: 0 },
    { value: 'vastgoed', label: 'Team Vastgoed', count: null },
    { value: 'financien', label: 'Team Financiën' },
  ]
  const labels = (element: LintjeRadioGroup): string[] =>
    [...element.renderRoot.querySelectorAll('label.lintje-choice')].map((label) =>
      label.textContent!.replace(/\s+/g, ' ').trim(),
    )

  it('reads each count with its label, and draws nothing for null or none', async () => {
    const element = await mount({ options: COUNTED })
    expect(labels(element)).toEqual([
      expect.stringMatching(/^Alle eigenaren ?, 12$/),
      expect.stringMatching(/^Directie Toezicht ?, 0$/),
      'Team Vastgoed',
      'Team Financiën',
    ])
  })

  it('mutes the label at 0, and the option can still be chosen', async () => {
    const element = await mount({ options: COUNTED })
    const changes = listen(element)
    const muted = [...element.renderRoot.querySelectorAll('.lintje-choice__label')].map((label) =>
      label.classList.contains('is-empty'),
    )
    expect(muted).toEqual([false, true, false, false])
    radios(element)[1].click()
    expect(changes).toEqual(['toezicht'])
  })
})

describe('lintje-radio-group, icons', () => {
  const WITH_ICONS = [
    { value: 'post', label: 'Per post', icon: 'test-brief', description: 'Binnen vijf dagen' },
    { value: 'online', label: 'Online', icon: 'test-bestaat-niet' },
    { value: 'beide', label: 'Allebei' },
  ]

  beforeEach(async () => {
    putIcons([
      ['test-brief', { viewBox: '0 0 24 24', attributes: {}, body: '<path d="M0 0h24v24H0z"/>' }],
    ])
    vi.stubGlobal('fetch', async () => ({ ok: false, status: 404, text: async () => '' }))
    await loadIcon('test-bestaat-niet')
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it.each(['lines', 'cards'] as const)(
    'draws the icon before the label, hidden from a reader, as %s',
    async (variant) => {
      const element = await mount({ variant, options: WITH_ICONS })
      const [known, unknown, plain] = [...element.renderRoot.querySelectorAll('.lintje-choice')]
      const icon = known!.querySelector('.lintje-choice__icon')!
      expect(icon.querySelector('svg')!.getAttribute('aria-hidden')).toBe('true')
      expect(icon.nextElementSibling!.classList.contains('lintje-choice__label')).toBe(true)
      expect(unknown!.querySelector('.lintje-choice__icon')!.children).toHaveLength(0)
      expect(plain!.querySelector('.lintje-choice__icon')).toBeNull()
    },
  )
})
