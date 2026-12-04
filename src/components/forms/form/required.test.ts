/**
 * An empty required field holds back the submit of `lintje-form`, in every field kind, with
 * Lintje's own message under the field and in the summary.
 */
import { afterEach, describe, expect, it } from 'vitest'
import './form'
import '../../inputs/checkbox/checkbox'
import '../../inputs/checkbox-group/checkbox-group'
import '../../inputs/combobox/combobox'
import '../../inputs/date-input/date-input'
import '../../inputs/date-range/date-range'
import '../../inputs/file-upload/file-upload'
import '../../inputs/find/find'
import '../../inputs/multiselect/multiselect'
import '../../inputs/number-input/number-input'
import '../../inputs/radio-group/radio-group'
import '../../inputs/segmented/segmented'
import '../../inputs/select/select'
import '../../inputs/slot-picker/slot-picker'
import '../../inputs/tag-input/tag-input'
import '../../inputs/text-editor/text-editor'
import '../../inputs/text-input/text-input'
import '../../inputs/textarea/textarea'
import '../../inputs/time-input/time-input'
import '../../inputs/toggle/toggle'
import type { LintjeForm } from './form'
import type { LintjeErrorSummary } from '../error-summary/error-summary'
import type { LintjeInputElement } from '../../inputs/shared/input'

type Field = LintjeInputElement & Record<string, unknown>

const OPTIONS = [
  { value: 'a', label: 'Alfa' },
  { value: 'b', label: 'Bravo' },
]

const TEXT = 'Vul dit veld in.'
const CHOICE = 'Kies een optie.'
const CHECK = 'Vink dit aan.'

/** One field kind: what it needs to draw, what fills it, and the message it says while empty. */
const KINDS: { tag: string; props?: object; fill: object; message: string }[] = [
  { tag: 'lintje-text-input', fill: { value: 'Jansen' }, message: TEXT },
  { tag: 'lintje-number-input', fill: { value: 3 }, message: TEXT },
  { tag: 'lintje-textarea', fill: { value: 'Tekst' }, message: TEXT },
  { tag: 'lintje-find', fill: { value: 'zoek' }, message: TEXT },
  { tag: 'lintje-date-input', fill: { value: '2026-10-04' }, message: TEXT },
  { tag: 'lintje-time-input', fill: { value: '09:30' }, message: TEXT },
  { tag: 'lintje-text-editor', fill: { value: '<p>Tekst</p>' }, message: TEXT },
  { tag: 'lintje-tag-input', fill: { value: ['woord'] }, message: TEXT },
  {
    tag: 'lintje-date-range',
    fill: { range: { from: '01-10-2026', to: '04-10-2026' } },
    message: TEXT,
  },
  {
    tag: 'lintje-file-upload',
    fill: { files: [{ id: 'f1', name: 'brief.pdf', size: 1200, state: 'done' }] },
    message: TEXT,
  },
  { tag: 'lintje-select', props: { options: OPTIONS }, fill: { value: 'a' }, message: CHOICE },
  { tag: 'lintje-combobox', props: { options: OPTIONS }, fill: { value: 'a' }, message: CHOICE },
  { tag: 'lintje-radio-group', props: { options: OPTIONS }, fill: { value: 'a' }, message: CHOICE },
  { tag: 'lintje-segmented', props: { options: OPTIONS }, fill: { value: 'a' }, message: CHOICE },
  {
    tag: 'lintje-slot-picker',
    props: { days: [{ date: '2026-10-12', slots: [{ value: 's1', label: '09:30' }] }] },
    fill: { value: 's1' },
    message: CHOICE,
  },
  {
    tag: 'lintje-checkbox-group',
    props: { options: OPTIONS },
    fill: { selected: ['a'] },
    message: CHOICE,
  },
  {
    tag: 'lintje-multiselect',
    props: { options: OPTIONS },
    fill: { selected: ['a'] },
    message: CHOICE,
  },
  { tag: 'lintje-checkbox', fill: { checked: true }, message: CHECK },
  { tag: 'lintje-toggle', fill: { checked: true }, message: CHECK },
]

async function mount(
  tag: string,
  props: object = {},
): Promise<{ form: LintjeForm; element: Field; submits: unknown[] }> {
  const form = document.createElement('lintje-form')
  const submits: unknown[] = []
  form.addEventListener('lintje-submit', (event) => submits.push((event as CustomEvent).detail))
  const element = Object.assign(document.createElement(tag), {
    name: 'veld',
    label: 'Veld',
    required: true,
    ...props,
  }) as unknown as Field
  form.append(element)
  document.body.append(form)
  await form.updateComplete
  await element.updateComplete
  return { form, element, submits }
}

async function summaryItems(form: LintjeForm): Promise<unknown[]> {
  await form.updateComplete
  const summary = form.shadowRoot!.querySelector<LintjeErrorSummary>('lintje-error-summary')!
  return summary.items
}

/** What a field does when it commits: the non-composed `lintje-change` with its value. */
function announce(element: Element, value: unknown): void {
  element.dispatchEvent(new CustomEvent('lintje-change', { detail: { value }, bubbles: true }))
}

afterEach(() => document.body.replaceChildren())

describe.each(KINDS)('$tag with required in lintje-form', (kind) => {
  it('holds the submit while empty, with its message under it and in the summary', async () => {
    const { form, element, submits } = await mount(kind.tag, kind.props)
    expect(element.missingMessage).toBe(kind.message)
    form.submit()
    expect(submits).toEqual([])
    expect(element.error).toBe(kind.message)
    expect(await summaryItems(form)).toEqual([
      { field: 'veld', label: 'Veld', message: kind.message },
    ])
  })

  it('says the host’s required-message instead', async () => {
    const { form, element } = await mount(kind.tag, {
      ...kind.props,
      requiredMessage: 'Kies een land.',
    })
    form.submit()
    expect(element.error).toBe('Kies een land.')
    expect(await summaryItems(form)).toEqual([
      { field: 'veld', label: 'Veld', message: 'Kies een land.' },
    ])
  })

  it('submits once filled', async () => {
    const { form, element, submits } = await mount(kind.tag, { ...kind.props, ...kind.fill })
    expect(element.missingMessage).toBe('')
    form.submit()
    expect(submits).toHaveLength(1)
  })

  it('submits while disabled', async () => {
    const { form, submits } = await mount(kind.tag, { ...kind.props, disabled: true })
    form.submit()
    expect(submits).toHaveLength(1)
  })
})

describe('an empty required field in lintje-form', () => {
  it('takes the focus at the first held field, in document order', async () => {
    const { form, element } = await mount('lintje-text-input')
    const second = Object.assign(document.createElement('lintje-text-input'), {
      name: 'tweede',
      label: 'Tweede',
      required: true,
    })
    form.append(second)
    await second.updateComplete
    form.submit()
    expect(await summaryItems(form)).toHaveLength(2)
    expect(element.shadowRoot!.activeElement).toBe(element.shadowRoot!.querySelector('input'))
  })

  it('loses its line and its summary item once it is filled, and then submits', async () => {
    const { form, element, submits } = await mount('lintje-text-input')
    form.submit()
    element.value = 'Jansen'
    announce(element, 'Jansen')
    await element.updateComplete
    expect(element.error).toBeUndefined()
    expect(await summaryItems(form)).toEqual([])
    form.submit()
    expect(submits).toHaveLength(1)
  })

  it('loses its line once the host writes a value into it', async () => {
    const { form, element } = await mount('lintje-text-input')
    form.submit()
    form.values = { veld: 'Jansen' }
    await form.updateComplete
    expect(element.error).toBeUndefined()
    expect(await summaryItems(form)).toEqual([])
  })

  it('shows the host’s line for the field, under it and in the summary', async () => {
    const { form, element } = await mount('lintje-text-input')
    form.errors = { fields: { veld: 'Vul je achternaam in.' } }
    await form.updateComplete
    form.submit()
    expect(element.error).toBe('Vul je achternaam in.')
    expect(await summaryItems(form)).toEqual([
      { field: 'veld', label: 'Veld', message: 'Vul je achternaam in.' },
    ])
  })

  it('keeps its line when the host answers about another field', async () => {
    const { form, element } = await mount('lintje-text-input')
    form.submit()
    form.errors = { fields: { ander: 'Iets anders.' } }
    await form.updateComplete
    expect(element.error).toBe(TEXT)
  })

  it('leaves a host’s own error on a field alone, also on an empty held one', async () => {
    const { form, element, submits } = await mount('lintje-text-input')
    element.error = 'Eigen melding.'
    form.submit()
    expect(submits).toEqual([])
    expect(element.error).toBe('Eigen melding.')
    element.value = 'Jansen'
    announce(element, 'Jansen')
    expect(element.error).toBe('Eigen melding.')
  })

  it('holds nothing back for soft-required', async () => {
    const { form, submits } = await mount('lintje-text-input', {
      required: false,
      softRequired: true,
    })
    form.submit()
    expect(submits).toHaveLength(1)
  })

  it('holds nothing back for an empty own answer of a choice group', async () => {
    const { form, element, submits } = await mount('lintje-radio-group', {
      options: OPTIONS,
      other: true,
      value: 'other',
    })
    expect(element.missingMessage).toBe('')
    form.submit()
    expect(submits).toHaveLength(1)
  })

  it('names a refusal before its message for being empty', async () => {
    const { form, element } = await mount('lintje-text-input')
    Object.defineProperty(element, 'refusal', { value: 'Dit is geen getal.' })
    form.submit()
    expect(await summaryItems(form)).toEqual([
      { field: 'veld', label: 'Veld', message: 'Dit is geen getal.' },
    ])
    // The field draws its refusal itself.
    expect(element.error).toBeUndefined()
  })
})
