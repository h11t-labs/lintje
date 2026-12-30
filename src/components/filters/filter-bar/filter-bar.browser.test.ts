/** What a filter bar told the page about its height goes when the bar does. */
import { afterEach, expect, it } from 'vitest'
import { getFrameState } from '../../../core/frame-state'
import './filter-bar'
import type { FilterBarData } from '../../../types'

type Bar = HTMLElement & { data: FilterBarData; updateComplete: Promise<unknown> }
const room = () => document.documentElement.style.getPropertyValue('--lintje-filter-bar-room')

afterEach(() => document.body.replaceChildren())

it('gives its room back when it turns standalone', async () => {
  const data: FilterBarData = {
    filters: [{ key: 'zaak', label: 'Zaaknummer', kind: 'text', value: '', default: '' }],
  }
  const bar = Object.assign(document.createElement('lintje-filter-bar'), { data }) as Bar
  document.body.append(bar)
  await expect.poll(room).toMatch(/px$/)
  bar.data = { ...data, standalone: true }
  await bar.updateComplete
  expect(room()).toBe('')
  bar.data = data
  await expect.poll(room).toMatch(/px$/)
  bar.data = { ...data }
  bar.remove()
  await bar.updateComplete
  expect(room()).toBe('')
  expect(getFrameState().hasFilters).toBe(false)
  document.body.append(bar)
  await expect.poll(room).toMatch(/px$/)
  expect(getFrameState().hasFilters).toBe(true)
})
