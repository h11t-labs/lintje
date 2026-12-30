import { afterEach, expect, it } from 'vitest'
import type { FilterDefinition } from '../../../types'
import '../filter-bar/filter-bar'
import '../filter-column/filter-column'
import { filterChips } from './chips'
import { valueText } from './values'

afterEach(() => {
  document.body.replaceChildren()
})

const level: FilterDefinition = {
  key: 'niveau',
  label: 'Niveau',
  kind: 'slider',
  steps: ['Laag', 'Midden', 'Hoog'],
  value: 'Hoog',
  default: 'Laag',
}

it.each(['lintje-filter-bar', 'lintje-filter-column'] as const)(
  '%s keeps a textual slider step in the control and the host event',
  async (tag) => {
    const view = document.createElement(tag)
    view.data = { filters: [level] }
    document.body.append(view)
    await view.updateComplete
    const slider = view.shadowRoot!.querySelector('lintje-range')!
    expect(slider.value).toBe('Hoog')
    const changes: unknown[] = []
    view.addEventListener('lintje-values-change', (event) =>
      changes.push((event as CustomEvent).detail),
    )
    slider.dispatchEvent(new CustomEvent('lintje-change', { detail: { value: 'Midden' } }))
    expect(changes).toEqual([{ niveau: 'Midden' }])
  },
)

it('uses the same step for the sentence and chip', () => {
  expect(valueText(level, level.value)).toBe('Hoog')
  expect(filterChips([level])[0].text).toBe('Niveau: Hoog')
})

it('keeps both changes when the bar has not rendered between events', async () => {
  const view = document.createElement('lintje-filter-bar')
  view.data = { standalone: true, filters: [level, { ...level, key: 'tweede' }] }
  document.body.append(view)
  await view.updateComplete
  const sliders = view.shadowRoot!.querySelectorAll('lintje-filter-zone lintje-range')
  expect(sliders).toHaveLength(2)
  for (const slider of sliders) {
    slider.dispatchEvent(new CustomEvent('lintje-change', { detail: { value: 'Midden' } }))
  }
  expect(view.values).toEqual({ niveau: 'Midden', tweede: 'Midden' })
})

it.each(['lintje-filter-bar', 'lintje-filter-column'] as const)(
  '%s hides controls without data and keeps a pending choice on return',
  async (tag) => {
    const view = document.createElement(tag)
    const data = { filters: [level] }
    view.data = data
    document.body.append(view)
    await view.updateComplete
    const slider = () => view.shadowRoot!.querySelector('lintje-range')
    slider()!.dispatchEvent(new CustomEvent('lintje-change', { detail: { value: 'Midden' } }))
    await view.updateComplete
    expect(slider()?.value).toBe('Midden')
    view.data = null
    await view.updateComplete
    expect(slider()).toBeNull()
    view.data = data
    await view.updateComplete
    expect(slider()?.value).toBe('Midden')
  },
)

it.each(['', 'Onbekend', '10'])('omits a slider step outside the declared values (%j)', (value) => {
  const filter = { ...level, value, steps: [0, 10, 20] }
  expect(valueText(filter, value)).toBe('alle')
  expect(filterChips([filter])).toEqual([])
})

it.each(['lintje-filter-bar', 'lintje-filter-column'] as const)(
  '%s still draws the next filter after an unknown kind from a JavaScript host',
  async (tag) => {
    const view = document.createElement(tag)
    const unknown = { ...level, key: 'onbekend', kind: 'unknown' } as unknown as FilterDefinition
    view.data = { filters: [unknown, level] }
    document.body.append(view)
    await view.updateComplete
    expect(view.shadowRoot!.querySelector('lintje-range')?.value).toBe('Hoog')
  },
)
