/** The filter bar says the new "Je ziet" once the host answers a change it committed. */
import { afterEach, describe, expect, it } from 'vitest'
import { getFrameState, setFrameState } from '../../../core/frame-state'
import './filter-bar'
import type { LintjeFilterBar } from './filter-bar'
import type { FilterBarData, FilterDefinition } from '../../../types'

const REGION: FilterDefinition = {
  key: 'regio',
  label: 'Regio',
  kind: 'segmented',
  options: [
    { value: 'alle', label: 'Alle regio’s' },
    { value: 'noord', label: 'Noord' },
  ],
  value: 'noord',
  default: 'alle',
}

const frame = (): Promise<void> => new Promise((resolve) => requestAnimationFrame(() => resolve()))

async function mount(): Promise<LintjeFilterBar> {
  const element = document.createElement('lintje-filter-bar')
  element.data = { filters: [REGION], standalone: true } satisfies FilterBarData
  // As a host does: it keeps the values and sends them back.
  element.addEventListener('lintje-values-change', (event) => {
    const values = (event as CustomEvent<Record<string, string>>).detail
    element.data = {
      ...element.data!,
      filters: element.data!.filters.map((filter) => ({ ...filter, value: values[filter.key] })),
    }
  })
  document.body.append(element)
  await element.updateComplete
  return element
}

const region = (element: LintjeFilterBar): string =>
  element.shadowRoot!.querySelector('[role="status"]')?.textContent?.trim() ?? 'geen regio'

async function said(element: LintjeFilterBar): Promise<string> {
  await element.updateComplete
  await frame()
  await element.updateComplete
  return region(element)
}

afterEach(() => {
  document.body.innerHTML = ''
})

describe('lintje-filter-bar', () => {
  it('says the new sentence once the host sent the data back, and again the next time', async () => {
    const element = await mount()
    expect(region(element)).toBe('')
    const zone = element.shadowRoot!.querySelector('lintje-filter-zone')!
    zone.dispatchEvent(new CustomEvent('lintje-filters-reset', { bubbles: true }))
    expect(await said(element)).toBe('Je ziet: Regio Alle regio’s.')
    // Back on the host's side, so the next reset changes something and the same words come again.
    element.data = { ...element.data!, filters: [REGION] }
    await element.updateComplete
    zone.dispatchEvent(new CustomEvent('lintje-filters-reset', { bubbles: true }))
    await element.updateComplete
    expect(region(element)).toBe('')
    expect(await said(element)).toBe('Je ziet: Regio Alle regio’s.')
  })

  it('takes the open state of its zone and passes it on, closing as well as opening', async () => {
    const element = await mount()
    const zone = element.shadowRoot!.querySelector('lintje-filter-zone')!
    const told: unknown[] = []
    element.addEventListener('lintje-filters-open-change', (event) =>
      told.push((event as CustomEvent).detail),
    )
    for (const open of [true, false]) {
      zone.dispatchEvent(new CustomEvent('lintje-zone-open-change', { detail: { open } }))
      await element.updateComplete
      expect(element.open).toBe(open)
      expect(zone.open).toBe(open)
    }
    expect(told).toEqual([{ open: true }, { open: false }])
  })

  it('sends nothing when the sheet applies a draft that changes nothing, as the column', async () => {
    const element = await mount()
    const heard: unknown[] = []
    element.addEventListener('lintje-values-change', (event) =>
      heard.push((event as CustomEvent).detail),
    )
    const zone = element.shadowRoot!.querySelector('lintje-filter-zone')!
    zone.dispatchEvent(new CustomEvent('lintje-zone-sheet-open'))
    await element.updateComplete
    const sheet = element.shadowRoot!.querySelector('lintje-filter-sheet')!
    sheet.dispatchEvent(new CustomEvent('lintje-filters-apply'))
    await element.updateComplete
    expect(heard).toEqual([])
    expect(await said(element)).toBe('')
  })

  it('keeps quiet about data the host sends of itself', async () => {
    const element = await mount()
    element.data = { ...element.data!, filters: [{ ...REGION, value: 'alle' }] }
    expect(await said(element)).toBe('')
  })

  it('marks a segmented filter off its default without bolding it', async () => {
    const element = await mount()
    const segmented = () => element.shadowRoot!.querySelector('lintje-segmented')!
    expect(segmented().bold).toBe(false)
    expect(segmented().modified).toBe(true)
    expect(segmented().singleLine).toBe(true)
    element.data = { ...element.data!, filters: [{ ...REGION, value: 'alle' }] }
    await element.updateComplete
    expect(segmented().bold).toBe(false)
  })

  it('marks a segmented filter off its default with the dot and its words, as it does a select', async () => {
    const element = await mount()
    const field = () => element.shadowRoot!.querySelector('lintje-field')!
    const dot = () => field().shadowRoot!.querySelector('.lintje-filter-field__dot')
    const label = () => field().shadowRoot!.querySelector('.lintje-filter-field__label')!
    expect(dot()).not.toBeNull()
    expect(label().textContent).toContain('afwijkend van standaard')
    const segmented = element.shadowRoot!.querySelector('lintje-segmented')!
    expect(segmented.modified).toBe(true)
    // One dot: the control's label is hidden, the field's draws it.
    expect(segmented.renderRoot.querySelector('.lintje-label__dot')).toBeNull()
    element.data = { ...element.data!, filters: [{ ...REGION, value: 'alle' }] }
    await element.updateComplete
    await field().updateComplete
    expect(dot()).toBeNull()
    expect(label().textContent).not.toContain('afwijkend van standaard')
    expect(element.shadowRoot!.querySelector('lintje-segmented')!.modified).toBe(false)
  })
})

describe('the date range in the filter bar', () => {
  it('gets its label hidden and is not bold once it differs from the default', async () => {
    const element = document.createElement('lintje-filter-bar')
    const period: FilterDefinition = {
      key: 'periode',
      label: 'Periode',
      kind: 'date-range',
      value: { from: '2026-10-01', to: '2026-10-07' },
      default: null,
    }
    element.data = { filters: [period], standalone: true } satisfies FilterBarData
    document.body.append(element)
    await element.updateComplete
    const range = element.shadowRoot!.querySelector('lintje-date-range')!
    expect(range.label).toBe('Periode')
    expect(range.hideLabel).toBe(true)
    expect(range.hasAttribute('accessible-name')).toBe(false)
    expect(range.bold).toBe(false)
  })
})

describe('the filter sheet of the filter bar', () => {
  it('closes on the sheet’s lintje-close, not on one that bubbles from a control in it', async () => {
    const element = await mount()
    // The sheet is the phone's.
    ;(element as unknown as { mobile: { matches: boolean } }).mobile.matches = true
    const zone = element.shadowRoot!.querySelector('lintje-filter-zone')!
    const sheet = element.shadowRoot!.querySelector('lintje-filter-sheet')!
    zone.dispatchEvent(new CustomEvent('lintje-zone-sheet-open'))
    await element.updateComplete
    expect(sheet.open).toBe(true)
    sheet.firstElementChild!.dispatchEvent(
      new CustomEvent('lintje-close', { detail: { reason: 'escape' }, bubbles: true }),
    )
    await element.updateComplete
    expect(sheet.open).toBe(true)
    sheet.dispatchEvent(
      new CustomEvent('lintje-close', { detail: { reason: 'button' }, bubbles: true }),
    )
    await element.updateComplete
    expect(sheet.open).toBe(false)
  })

  it('follows the host while it is open, and "Toepassen" sends what it then shows', async () => {
    const element = await mount()
    const KIND: FilterDefinition = { ...REGION, key: 'soort', label: 'Soort' }
    element.data = { standalone: true, filters: [REGION, KIND] }
    ;(element as unknown as { mobile: { matches: boolean } }).mobile.matches = true
    element
      .shadowRoot!.querySelector('lintje-filter-zone')!
      .dispatchEvent(new CustomEvent('lintje-zone-sheet-open'))
    await element.updateComplete
    const sheet = element.shadowRoot!.querySelector('lintje-filter-sheet')!
    const controls = () => [...sheet.querySelectorAll('lintje-segmented')]
    // The reader picks a kind and does not apply it; then Back brings an earlier region.
    controls()[1].dispatchEvent(new CustomEvent('lintje-change', { detail: { value: 'alle' } }))
    await element.updateComplete
    element.data = { standalone: true, filters: [{ ...REGION, value: 'alle' }, KIND] }
    await element.updateComplete
    expect(controls().map((control) => control.value)).toEqual(['alle', 'alle'])
    const sent: unknown[] = []
    element.addEventListener('lintje-values-change', (event) =>
      sent.push((event as CustomEvent).detail),
    )
    sheet.dispatchEvent(new CustomEvent('lintje-filters-apply'))
    expect(sent).toEqual([{ regio: 'alle', soort: 'alle' }])
  })
})

async function mountPeriods() {
  const bar = document.createElement('lintje-filter-bar')
  bar.data = {
    open: true,
    filters: [
      {
        key: 'period',
        label: 'Periode',
        kind: 'date-range',
        value: { from: '2026-02-01', to: '2026-02-28' },
        default: null,
      },
      { key: 'limit', label: 'Grens', kind: 'number', value: 0, default: 10 },
      { key: 'tile', label: 'Tegel', kind: 'toggle', value: true, default: false, hidden: true },
    ],
  }
  const changes: unknown[] = []
  bar.addEventListener('lintje-values-change', (event) =>
    changes.push((event as CustomEvent).detail),
  )
  document.body.append(bar)
  await bar.updateComplete
  const zone = bar.shadowRoot!.querySelector('lintje-filter-zone')!
  const sheet = bar.shadowRoot!.querySelector('lintje-filter-sheet')!
  return { bar, zone, sheet, changes }
}

it('commits ISO dates to the host and reads the same range and zero in Dutch', async () => {
  const { bar, zone, changes } = await mountPeriods()
  const picker = zone.querySelector('lintje-date-range')!
  expect(picker.value).toEqual({ from: '2026-02-01', to: '2026-02-28' })
  picker.dispatchEvent(
    new CustomEvent('lintje-change', {
      detail: { value: { from: '03-04-2026', to: '11-04-2026' } },
    }),
  )
  await bar.updateComplete
  expect(changes).toEqual([{ period: { from: '2026-04-03', to: '2026-04-11' }, limit: 0 }])
  expect(getFrameState().summary).toBe('Je ziet: Periode 03-04-2026 t/m 11-04-2026 · Grens 0.')
})

it('discards a cancelled draft and only commits visible defaults on apply', async () => {
  const { bar, sheet, changes } = await mountPeriods()
  const original = getFrameState().summary
  setFrameState({ sheetOpen: true })
  await bar.updateComplete
  sheet.dispatchEvent(new CustomEvent('lintje-filters-reset'))
  await bar.updateComplete
  expect(getFrameState().summary).toBe(original)
  sheet.dispatchEvent(new CustomEvent('lintje-close'))
  await bar.updateComplete
  setFrameState({ sheetOpen: true })
  await bar.updateComplete
  expect(sheet.querySelector('lintje-number-input')!.value).toBe(0)
  sheet.dispatchEvent(new CustomEvent('lintje-filters-reset'))
  await bar.updateComplete
  expect(changes).toEqual([])
  sheet.dispatchEvent(new CustomEvent('lintje-filters-apply'))
  await bar.updateComplete
  expect(changes).toEqual([{ period: null, limit: 10 }])
  expect(getFrameState()).toMatchObject({
    sheetOpen: false,
    modifiedCount: 0,
    summary: 'Je ziet: Periode alle datums · Grens 10.',
  })
})
