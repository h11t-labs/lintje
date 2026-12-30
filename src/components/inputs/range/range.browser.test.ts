/**
 * The two handles in a real layout: how big a handle is to the pointer, and that a press on the
 * track lands on the element, since the inputs let it through.
 */
import { afterEach, describe, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'
import './range'
import type { LintjeRange } from './range'

async function mountPair(): Promise<LintjeRange> {
  const element = document.createElement('lintje-range')
  Object.assign(element, { label: 'Openingstijd', steps: [6, 8, 10, 12, 14, 16], from: 1, to: 4 })
  element.style.width = '500px'
  document.body.append(element)
  await element.updateComplete
  await element.updateComplete
  return element
}

const handles = (element: LintjeRange): HTMLInputElement[] => [
  ...element.renderRoot.querySelectorAll<HTMLInputElement>('.lintje-range__input'),
]

afterEach(() => {
  document.body.replaceChildren()
})

describe('lintje-range with two handles', () => {
  it('gives a handle a 24 px target and draws it 20 px', async () => {
    const element = await mountPair()
    const [lower] = handles(element)
    const box = lower.getBoundingClientRect()
    expect(box.height).toBe(24)
    // The lower handle stands at a fifth of the way its 24 px thumb can travel.
    const centre = box.left + 0.2 * (box.width - 24) + 12
    const y = box.top + box.height / 2
    const at = (dx: number): Element | null => element.shadowRoot!.elementFromPoint(centre + dx, y)
    expect(at(-11)).toBe(lower)
    expect(at(11)).toBe(lower)
    expect(at(14)).not.toBe(lower)
  })

  it('takes a press on the track itself, beside the handles', async () => {
    const element = await mountPair()
    const box = element.renderRoot.querySelector('.lintje-range')!.getBoundingClientRect()
    const hit = element.shadowRoot!.elementFromPoint(box.left + 2, box.top + box.height / 2)
    expect(hit?.closest('.lintje-range')).not.toBeNull()
    expect(hit).not.toBeInstanceOf(HTMLInputElement)
  })
})

describe('lintje-range with both handles on one step', () => {
  const drag = async (dx: number): Promise<{ element: LintjeRange; told: unknown[] }> => {
    const element = await mountPair()
    Object.assign(element, { from: 2, to: 2 })
    await element.updateComplete
    const told: unknown[] = []
    element.addEventListener('lintje-change', (event) => told.push((event as CustomEvent).detail))
    const box = handles(element)[1].getBoundingClientRect()
    const x = Math.round(0.4 * (box.width - 24) + 12)
    // The track around the handles is where the pointer lands beside the thumbs.
    const track = element.renderRoot.querySelector<HTMLElement>('.lintje-range')!
    const edge = track.getBoundingClientRect()
    const at = (left: number) => ({
      x: Math.round(box.left - edge.left + left),
      y: Math.round(box.top - edge.top + 12),
    })
    await userEvent.dragAndDrop(track, track, {
      sourcePosition: at(x),
      targetPosition: at(x + dx),
      // WebKit names the host as what lies under the pointer.
      force: true,
    })
    await element.updateComplete
    return { element, told }
  }

  it.each([
    ['left, the lower one', -190, [0, 2]],
    ['right, the upper one', 190, [2, 4]],
  ])('moves to the %s', async (_, dx, pair) => {
    const { element, told } = await drag(dx)
    expect([element.from, element.to]).toEqual(pair)
    expect(told).toHaveLength(1)
    expect(handles(element).map((input) => Number(input.value))).toEqual(pair)
  })
})

it('changes nothing when the lower handle comes back to the shared step', async () => {
  const element = await mountPair()
  Object.assign(element, { from: 2, to: 2 })
  await element.updateComplete
  const told: unknown[] = []
  element.addEventListener('lintje-change', (event) => told.push((event as CustomEvent).detail))
  const upper = handles(element)[1]
  const pointer = (type: string) => upper.dispatchEvent(new PointerEvent(type, { bubbles: true }))
  // As the browser does it: an input event only where the value differs from what stands there.
  const native = (value: number) => {
    pointer('pointermove')
    if (Number(upper.value) === value) return
    upper.value = String(value)
    upper.dispatchEvent(new Event('input', { bubbles: true }))
  }
  pointer('pointerdown')
  native(1)
  await element.updateComplete
  native(1)
  await element.updateComplete
  expect(handles(element).map((input) => Number(input.value))).toEqual([1, 2])
  native(2)
  pointer('pointerup')
  await element.updateComplete
  expect(told).toEqual([])
  expect(handles(element).map((input) => Number(input.value))).toEqual([2, 2])
})

it('keeps the lower value the host sets while the upper handle is dragged', async () => {
  const element = await mountPair()
  Object.assign(element, { from: 2, to: 2 })
  await element.updateComplete
  const upper = handles(element)[1]
  upper.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
  Object.assign(element, { from: 1, to: 4 })
  await element.updateComplete
  upper.value = '3'
  upper.dispatchEvent(new Event('input', { bubbles: true }))
  upper.dispatchEvent(new Event('change', { bubbles: true }))
  expect([element.from, element.to]).toEqual([1, 3])
})

describe('lintje-range with a distribution', () => {
  async function mountColumn(): Promise<LintjeRange> {
    const element = document.createElement('lintje-range')
    Object.assign(element, {
      label: 'Gebruikers',
      steps: [0, 50, 100, 250, 500, 1000],
      distribution: [2, 2, 3, 2, 1200],
      from: 2,
      to: 4,
    })
    element.style.width = '232px'
    document.body.append(element)
    await element.updateComplete
    await element.updateComplete
    return element
  }

  const boxes = (element: LintjeRange, selector: string): DOMRect[] =>
    [...element.renderRoot.querySelectorAll(selector)].map((node) => node.getBoundingClientRect())

  it('fits 232 px with six steps: bars on their stretches, a gap between them', async () => {
    const element = await mountColumn()
    const host = element.getBoundingClientRect()
    const bars = boxes(element, '.lintje-range__bar')
    const marks = boxes(element, '.lintje-range__mark')
    expect(bars).toHaveLength(5)
    for (const [index, bar] of bars.entries()) {
      // The clip leaves 2 px at either end; the box itself spans the stretch.
      expect(bar.left).toBeGreaterThanOrEqual(host.left)
      expect(bar.right).toBeLessThanOrEqual(host.right + 0.5)
      const next = bars[index + 1]
      if (next) expect(Math.abs(bar.right - next.left)).toBeLessThan(0.5)
    }
    // Each stretch starts on its mark.
    if (marks.length === 6) {
      for (const [index, bar] of bars.entries()) {
        const mark = marks[index]!
        expect(Math.abs(bar.left - (mark.left + mark.width / 2))).toBeLessThan(1)
      }
    }
    const figures = boxes(element, '.lintje-range__figure')
    expect(figures).toHaveLength(5)
    for (const [index, figure] of figures.entries()) {
      const next = figures[index + 1]
      if (next) expect(figure.right).toBeLessThan(next.left)
    }
    // The clip draws the gap: on a stretch's border there is no bar, beside it there is.
    const svg = element.renderRoot.querySelector('.lintje-range__distribution')!
    svg.setAttribute('style', 'pointer-events: auto')
    // Above the track's box, which lies over the bars' foot.
    const y = bars[4]!.top + 2
    const at = (x: number) => element.shadowRoot!.elementFromPoint(x, y)
    expect(at(bars[4]!.left + 1)?.classList.contains('lintje-range__bar')).toBe(false)
    expect(at(bars[4]!.left + 3)?.classList.contains('lintje-range__bar')).toBe(true)
    svg.removeAttribute('style')
    expect(svg.getBoundingClientRect().height).toBe(40)
  })

  it('keeps its height when the handles move, and is a fixed amount higher', async () => {
    const element = await mountColumn()
    const height = element.getBoundingClientRect().height
    element.from = 0
    element.to = 1
    await element.updateComplete
    expect(element.getBoundingClientRect().height).toBe(height)
    element.distribution = undefined
    await element.updateComplete
    expect(height - element.getBoundingClientRect().height).toBe(28)
  })

  it('stands its bars just above the handle', async () => {
    const element = await mountColumn()
    const [lower] = handles(element)
    const bar = boxes(element, '.lintje-range__bar')[2]!
    const handleTop = lower.getBoundingClientRect().top
    expect(bar.bottom).toBeLessThanOrEqual(handleTop + 0.5)
    expect(handleTop - bar.bottom).toBeLessThanOrEqual(4)
  })
})
