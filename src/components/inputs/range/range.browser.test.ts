/**
 * The two handles in a real layout: how big a handle is to the pointer, and that a press on the
 * track lands on the element, since the inputs let it through.
 */
import { afterEach, describe, expect, it } from 'vitest'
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
