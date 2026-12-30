/**
 * Where the timeline's rows stand once the browser has laid them out: one straight rail on a phone,
 * today's label clear of its neighbours, and a row whose content grows later pushing the rest.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { page } from 'vitest/browser'
import './timeline'
import { frames } from '../../../core/test-frames'
import type { LintjeTimeline, TimelineMoment } from './timeline'

const MOMENTS: TimelineMoment[] = [
  { when: '5 januari', at: '2026-01-05', title: 'Aanvraag ontvangen' },
  { when: '1 februari', at: '2026-02-01', title: 'Stukken gevraagd' },
  { when: '2 maart', at: '2026-03-02', title: 'Hoorzitting', planned: true },
  { when: '1 juni', at: '2026-06-01', title: 'Besluit', planned: true },
]

async function mount(props: Partial<LintjeTimeline>, inner = ''): Promise<LintjeTimeline> {
  const element = Object.assign(document.createElement('lintje-timeline'), props)
  element.innerHTML = inner
  document.body.append(element)
  await element.updateComplete
  await frames(3)
  return element
}

const all = (element: LintjeTimeline, selector: string): DOMRect[] =>
  [...element.renderRoot.querySelectorAll(selector)].map((node) => node.getBoundingClientRect())
const middle = (box: DOMRect): number => box.left + box.width / 2

const width = window.innerWidth
const height = window.innerHeight
beforeEach(() => page.viewport(1200, 800))
afterEach(async () => {
  document.body.innerHTML = ''
  await page.viewport(width, height)
})

describe('the timeline as laid out', () => {
  it('keeps its rail straight past today on a phone', async () => {
    await page.viewport(390, 800)
    const element = await mount({ moments: MOMENTS, today: 'Vandaag, 25 februari' })
    const marks = all(element, '.lintje-timeline__mark, .lintje-timeline__tick')
    expect(marks).toHaveLength(5)
    for (const mark of marks) expect(middle(mark)).toBeCloseTo(middle(marks[0]!), 0)
  })

  it("keeps today's label clear of the moments beside it on a lying rail", async () => {
    const element = await mount({
      moments: MOMENTS,
      orientation: 'horizontal',
      placement: 'alternate',
      today: 'Vandaag, 25 februari',
      todayAt: '2026-02-25',
    })
    const [today] = all(element, '.lintje-timeline__today')
    const above = all(element, '.lintje-timeline__row--up')
    expect(above).toHaveLength(2)
    for (const label of above) {
      expect(label.right <= today!.left || label.left >= today!.right).toBe(true)
    }
  })

  it('makes room when the content of a moment grows after the drawing', async () => {
    for (const props of [
      { placement: 'alternate' as const },
      { placement: 'alternate' as const, orientation: 'horizontal' as const },
    ]) {
      const element = await mount(
        {
          moments: MOMENTS.map((moment, i) => (i ? moment : { ...moment, value: 'eerste' })),
          ...props,
        },
        '<div slot="eerste"><p>Kort</p></div>',
      )
      const content = element.querySelector<HTMLElement>('p')!
      content.style.height = '300px'
      await frames(4)
      const box = element.getBoundingClientRect()
      const grown = content.getBoundingClientRect()
      expect(grown.top).toBeGreaterThanOrEqual(box.top)
      const others = all(element, '.lintje-timeline__row--moment').slice(1)
      for (const other of others) {
        const apart =
          other.top >= grown.bottom ||
          other.bottom <= grown.top ||
          other.left >= grown.right ||
          other.right <= grown.left
        expect(apart).toBe(true)
      }
      element.remove()
    }
  })
})
