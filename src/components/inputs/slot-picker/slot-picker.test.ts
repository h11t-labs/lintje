/**
 * The slot picker's markup: which time is checked, what a choice tells, that a full time is
 * disabled with its word, and that a time's name carries its day.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import './slot-picker'
import type { LintjeSlotPicker, SlotDay } from './slot-picker'

const DAYS: SlotDay[] = [
  {
    date: '2026-10-12',
    slots: [
      { value: '2026-10-12T09:00', label: '09:00' },
      { value: '2026-10-12T09:30', label: '09:30', full: true },
    ],
  },
  { date: '2026-10-13', slots: [] },
]

async function mount(props: Partial<LintjeSlotPicker> = {}): Promise<LintjeSlotPicker> {
  const element = document.createElement('lintje-slot-picker') as LintjeSlotPicker
  Object.assign(element, { label: 'Tijd', days: DAYS, value: '2026-10-12T09:00' }, props)
  document.body.append(element)
  await element.updateComplete
  return element
}

const radios = (element: LintjeSlotPicker): HTMLInputElement[] => [
  ...element.renderRoot.querySelectorAll<HTMLInputElement>('input[type="radio"]'),
]

const group = (element: LintjeSlotPicker): HTMLElement =>
  element.renderRoot.querySelector<HTMLElement>('[role="radiogroup"]')!

beforeEach(() => {
  document.body.innerHTML = ''
})

describe('lintje-slot-picker', () => {
  it('checks the chosen time and commits a change to another', async () => {
    const element = await mount({ name: 'afspraak', value: '' })
    const changes: unknown[] = []
    const values: unknown[] = []
    element.addEventListener('lintje-change', (event) =>
      changes.push((event as CustomEvent).detail.value),
    )
    element.addEventListener('lintje-values-change', (event) =>
      values.push((event as CustomEvent).detail),
    )
    const [first] = radios(element)
    expect(first!.checked).toBe(false)
    first!.checked = true
    first!.dispatchEvent(new Event('change', { bubbles: true }))
    await element.updateComplete
    expect(changes).toEqual(['2026-10-12T09:00'])
    expect(values).toEqual([{ afspraak: '2026-10-12T09:00' }])
    expect(element.value).toBe('2026-10-12T09:00')
    expect(first!.closest('.lintje-slot-picker__slot')!.classList.contains('is-selected')).toBe(
      true,
    )
  })

  it('draws a full time disabled, with the word beside it', async () => {
    const element = await mount()
    const [, full] = radios(element)
    expect(full!.disabled).toBe(true)
    const chip = full!.closest<HTMLElement>('.lintje-slot-picker__slot')!
    expect(chip.classList.contains('is-disabled')).toBe(true)
    expect(chip.querySelector('.lintje-slot-picker__full')!.textContent).toBe('Vol')
  })

  it('draws a value that names a full time as no choice', async () => {
    const element = await mount({ value: '2026-10-12T09:30' })
    const [, full] = radios(element)
    expect(full!.checked).toBe(false)
    const chip = full!.closest<HTMLElement>('.lintje-slot-picker__slot')!
    expect(chip.classList.contains('is-selected')).toBe(false)
  })

  it('names a time after its day, and says when a day has none', async () => {
    const element = await mount()
    const [first] = radios(element)
    const label = first!.closest<HTMLElement>('.lintje-slot-picker__slot')!
    expect(label.textContent!.replace(/\s+/g, ' ').trim()).toBe('maandag 12 oktober 2026, 09:00')
    const none = element.renderRoot.querySelectorAll('.lintje-slot-picker__none')
    expect(none).toHaveLength(1)
    expect(none[0]!.textContent!.replace(/\s+/g, ' ').trim()).toBe(
      'dinsdag 13 oktober 2026: Geen tijden',
    )
  })

  it('disables every time with the control, and marks an error on the group', async () => {
    const element = await mount({ disabled: true, error: 'Kies een tijd.' })
    expect(radios(element).every((radio) => radio.disabled)).toBe(true)
    expect(group(element).getAttribute('aria-invalid')).toBe('true')
    element.error = undefined
    element.disabled = false
    await element.updateComplete
    expect(group(element).getAttribute('aria-invalid')).toBeNull()
    expect(radios(element)[0]!.disabled).toBe(false)
  })

  it('says so without any day', async () => {
    const element = await mount({ days: [] })
    expect(element.renderRoot.querySelector('.lintje-slot-picker')).toBeNull()
    expect(element.renderRoot.querySelector('.lintje-slot-picker__none')!.textContent).toBe(
      'Geen tijden beschikbaar',
    )
  })

  describe('on a phone', () => {
    const viewport = (width: number): void =>
      (
        window as unknown as { happyDOM: { setViewport(size: { width: number }): void } }
      ).happyDOM.setViewport({ width })

    afterEach(() => viewport(1024))

    const WEEK: SlotDay[] = [
      { date: '2026-10-12', slots: [{ value: '2026-10-12T09:00', label: '09:00', full: true }] },
      {
        date: '2026-10-13',
        slots: [
          { value: '2026-10-13T09:00', label: '09:00' },
          { value: '2026-10-13T09:30', label: '09:30' },
        ],
      },
      { date: '2026-10-14', slots: [{ value: '2026-10-14T09:00', label: '09:00' }] },
    ]

    it('shows one day, the first with a free time, and names each day with its free times', async () => {
      viewport(390)
      const element = await mount({ days: WEEK, value: '' })
      const days = element.renderRoot.querySelectorAll('.lintje-slot-picker__day')
      expect(days).toHaveLength(1)
      expect(radios(element).map((radio) => radio.value)).toEqual([
        '2026-10-13T09:00',
        '2026-10-13T09:30',
      ])
      const row = element.renderRoot.querySelector('lintje-segmented')!
      expect(row.value).toBe('2026-10-13')
      expect(row.options!.map((option) => [option.label, option.sub])).toEqual([
        ['ma 12', 'geen'],
        ['di 13', '2 vrij'],
        ['wo 14', '1 vrij'],
      ])
    })

    it('opens on the day of the chosen time and moves to the day the reader picks', async () => {
      viewport(390)
      const element = await mount({ days: WEEK, value: '2026-10-14T09:00' })
      const row = element.renderRoot.querySelector('lintje-segmented')!
      expect(row.value).toBe('2026-10-14')
      row.dispatchEvent(new CustomEvent('lintje-change', { detail: { value: '2026-10-12' } }))
      await element.updateComplete
      expect(radios(element).map((radio) => radio.value)).toEqual(['2026-10-12T09:00'])
      expect(element.value).toBe('2026-10-14T09:00')
    })

    it('goes to the day of a time the host chooses, also after the reader picked a day', async () => {
      viewport(390)
      const element = await mount({ days: WEEK, value: '' })
      const row = element.renderRoot.querySelector('lintje-segmented')!
      row.dispatchEvent(new CustomEvent('lintje-change', { detail: { value: '2026-10-12' } }))
      await element.updateComplete
      element.value = '2026-10-14T09:00'
      await element.updateComplete
      expect(radios(element).map((radio) => radio.value)).toEqual(['2026-10-14T09:00'])
    })
  })
})
