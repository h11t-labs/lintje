/**
 * A folded list opens and folds with motion: the rows grow and shrink at their own place, from and
 * to the height the list has at rest, and turning around halfway leaves nothing behind.
 */
import { afterEach, describe, expect, it } from 'vitest'
import { deepActiveElement } from '../../../core/focus'
import { frames } from '../../../core/test-frames'
import './checkbox-group'
import type { LintjeCheckboxGroup } from './checkbox-group'

afterEach(() => document.body.replaceChildren())

async function mount(duration: string): Promise<LintjeCheckboxGroup> {
  const element = document.createElement('lintje-checkbox-group')
  Object.assign(element, {
    label: 'Eigenaar',
    fold: true,
    options: Array.from({ length: 12 }, (_, index) => ({
      value: `t${index}`,
      label: `Team ${index}`,
    })),
    value: ['t7', 't10'],
  })
  document.body.append(element)
  await element.updateComplete
  await frames(2)
  // The tests run under reduced motion, which every element sets on its own host.
  rows(element)[0]!.style.setProperty('--dur-collapse', duration)
  return element
}

const more = (element: LintjeCheckboxGroup) =>
  element.renderRoot.querySelector<HTMLElement>('.lintje-checkbox-group__more')!
const rows = (element: LintjeCheckboxGroup) => [
  ...element.renderRoot.querySelectorAll<HTMLElement>('lintje-checkbox'),
]
const height = (element: LintjeCheckboxGroup) => element.getBoundingClientRect().height
const motions = (element: LintjeCheckboxGroup) =>
  rows(element).flatMap((row) => row.getAnimations())
/** Every running motion, held at its start or end. */
function hold(element: LintjeCheckboxGroup, at: 'start' | 'end'): void {
  for (const motion of motions(element)) {
    motion.pause()
    motion.currentTime = at === 'start' ? 0 : 9999
  }
}
const finish = async (element: LintjeCheckboxGroup) => {
  for (const motion of motions(element)) motion.finish()
  await frames(2)
  await element.updateComplete
}

describe('lintje-checkbox-group: a folded list moves', () => {
  it('grows from the folded height and shrinks back to it, without a jump', async () => {
    const element = await mount('10s')
    const folded = height(element)
    more(element).click()
    await frames(1)
    expect(motions(element)).toHaveLength(5)
    hold(element, 'start')
    expect(height(element)).toBeCloseTo(folded, 0)
    expect((deepActiveElement() as HTMLInputElement).type).toBe('checkbox')
    await finish(element)
    const whole = height(element)
    expect(whole).toBeGreaterThan(folded)
    more(element).click()
    await frames(1)
    // The words turn at once; the rows stand until they are gone.
    expect(more(element).getAttribute('aria-expanded')).toBe('false')
    expect(rows(element)).toHaveLength(12)
    hold(element, 'start')
    expect(height(element)).toBeCloseTo(whole, 0)
    await finish(element)
    expect(rows(element)).toHaveLength(7)
    expect(height(element)).toBeCloseTo(folded, 0)
  })

  it('ends open when it is opened again while it folds', async () => {
    const element = await mount('10s')
    more(element).click()
    await frames(1)
    await finish(element)
    const whole = height(element)
    more(element).click()
    await frames(1)
    expect(motions(element)).toHaveLength(5)
    more(element).click()
    await frames(1)
    await finish(element)
    expect(rows(element)).toHaveLength(12)
    expect(motions(element)).toHaveLength(0)
    expect(height(element)).toBeCloseTo(whole, 0)
  })

  it('lets an unchecked row go without a jump, the dots before and after it too', async () => {
    const row = (element: LintjeCheckboxGroup, value: string) =>
      rows(element).find((one) => one.dataset.value === value)!
    const press = (element: LintjeCheckboxGroup, value: string) =>
      row(element, value).shadowRoot!.querySelector('input')!.click()
    // Dots before both, the next row right behind it, the last row of the list, right after the five.
    for (const [value, left] of [
      [['t7', 't10'], 't7'],
      [['t7', 't8'], 't7'],
      [['t7', 't10'], 't10'],
      [['t5', 't6'], 't5'],
      [['t5', 't6'], 't6'],
    ] as [string[], string][]) {
      const element = await mount('10s')
      element.value = value
      await frames(2)
      const before = height(element)
      press(element, left)
      await frames(1)
      const moving = () =>
        [
          ...element.renderRoot.querySelectorAll('[data-value], .lintje-checkbox-group__gap'),
        ].flatMap((one) => one.getAnimations())
      const holdAt = (time: number) => {
        for (const motion of moving()) {
          motion.pause()
          motion.currentTime = time
        }
      }
      holdAt(0)
      expect(height(element)).toBeCloseTo(before, 0)
      holdAt(10000)
      const after = height(element)
      for (const motion of moving()) motion.finish()
      await frames(2)
      expect(rows(element)).toHaveLength(6)
      expect(height(element), `${value} without ${left}`).toBeCloseTo(after, 0)
      element.remove()
    }
  })

  it('keeps a row that is checked again while it goes', async () => {
    const element = await mount('10s')
    const input = () =>
      rows(element)
        .find((row) => row.dataset.value === 't7')!
        .shadowRoot!.querySelector('input')!
    const before = height(element)
    input().click()
    await frames(1)
    expect(motions(element)).toHaveLength(1)
    input().click()
    await frames(2)
    expect(motions(element)).toHaveLength(0)
    expect(element.value).toEqual(['t7', 't10'])
    expect(height(element)).toBeCloseTo(before, 0)
  })

  it('grows in the hidden children that their parent checks', async () => {
    const element = await mount('10s')
    const children = element.options!
    element.options = [{ value: 'p', label: 'Directie', children }]
    element.value = []
    await frames(2)
    rows(element)[1]!.style.setProperty('--dur-collapse', '10s')
    const before = height(element)
    rows(element)[0]!.shadowRoot!.querySelector('input')!.click()
    await frames(1)
    expect(motions(element)).toHaveLength(7)
    hold(element, 'start')
    expect(height(element)).toBeCloseTo(before, 0)
    await finish(element)
    expect(rows(element)).toHaveLength(13)
    expect(motions(element)).toHaveLength(0)
  })

  it('keeps the focus in the list when the rows after it went first', async () => {
    const element = await mount('10s')
    const uncheck = async (value: string) => {
      const row = rows(element).find((one) => one.dataset.value === value)!
      row.focus()
      row.shadowRoot!.querySelector('input')!.click()
      await frames(1)
      return row
    }
    const last = await uncheck('t10')
    const first = await uncheck('t7')
    const end = async (row: HTMLElement) => {
      for (const motion of element.renderRoot.querySelectorAll('*'))
        if (motion === row || motion === row.previousElementSibling)
          for (const one of motion.getAnimations()) one.finish()
      await frames(2)
    }
    await end(last)
    await end(first)
    expect(rows(element)).toHaveLength(5)
    expect(element.shadowRoot!.activeElement).toBe(more(element))
  })

  it('keeps the focus on a row that other options move', async () => {
    const element = await mount('0ms')
    rows(element)[1]!.focus()
    element.options = [...element.options!.slice(0, 3).reverse(), ...element.options!.slice(3)]
    await frames(2)
    expect((element.shadowRoot!.activeElement as HTMLElement).dataset.value).toBe('t1')
  })

  it('stands at once without motion', async () => {
    const element = await mount('0ms')
    more(element).click()
    await frames(1)
    expect(motions(element)).toHaveLength(0)
    more(element).click()
    await frames(1)
    expect(rows(element)).toHaveLength(7)
  })
})
