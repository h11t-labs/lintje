/** The stepper in a browser: the row that stands up when it no longer fits its container. */
import { afterEach, describe, expect, it } from 'vitest'
import { page } from 'vitest/browser'
import './stepper'
import type { LintjeStepper, Step } from './stepper'
import { frames } from '../../../core/test-frames'

const STEPS: Step[] = [
  { label: 'Gegevens', state: 'done', href: '#gegevens' },
  { label: 'Adres', state: 'done', href: '#adres' },
  { label: 'Inkomen', state: 'current', description: 'Uw inkomen van dit jaar.' },
  { label: 'Bijlagen', state: 'next' },
  { label: 'Versturen', state: 'next' },
]

async function mount(width: string, orientation: 'horizontal' | 'vertical' = 'horizontal') {
  const element = Object.assign(document.createElement('lintje-stepper'), {
    steps: STEPS,
    orientation,
    label: 'Stappen van de aanvraag',
  })
  element.style.width = width
  document.body.append(element)
  await element.updateComplete
  return element
}

const layout = (element: LintjeStepper): string => {
  const root = element.shadowRoot!
  if (root.querySelector('.lintje-stepper--phone')) return 'phone'
  return root.querySelector('.lintje-stepper__list--column') ? 'column' : 'row'
}
const description = (element: LintjeStepper): Element | null =>
  element.shadowRoot!.querySelector('.lintje-stepper__description')

// WebKit keeps the media queries of a sheet that no connected element adopts as they were, so
// every resize happens with the element in place.
afterEach(async () => {
  await page.viewport(1440, 900)
  await expect.poll(() => window.innerWidth).toBe(1440)
  document.body.replaceChildren()
})

describe('lintje-stepper between row and column', () => {
  it('stands the steps up when the row no longer fits, and lays them down again', async () => {
    const element = await mount('1200px')
    await expect.poll(() => layout(element)).toBe('row')
    expect(description(element)).toBeNull()

    element.style.width = '480px'
    await expect.poll(() => layout(element)).toBe('column')
    expect(description(element)?.textContent).toBe('Uw inkomen van dit jaar.')
    const list = element.shadowRoot!.querySelector<HTMLElement>('.lintje-stepper__list')!
    expect(list.scrollWidth).toBe(list.clientWidth)

    element.style.width = '1200px'
    await expect.poll(() => layout(element)).toBe('row')
  })

  it('never cuts off a step in the row', async () => {
    const element = await mount('1200px')
    const seen = new Set<string>()
    for (const width of [1000, 900, 800, 700, 600]) {
      element.style.width = `${width}px`
      // The observer reports after the frame's layout and measures in the next one.
      await frames(3)
      await element.updateComplete
      const list = element.shadowRoot!.querySelector<HTMLElement>('.lintje-stepper__list')!
      seen.add(layout(element))
      if (layout(element) === 'row') expect(list.scrollWidth).toBe(list.clientWidth)
    }
    expect([...seen].sort()).toEqual(['column', 'row'])
  })

  it('keeps a vertical stepper in a column on a phone', async () => {
    const element = await mount('', 'vertical')
    await page.viewport(390, 844)
    await expect.poll(() => window.innerWidth).toBe(390)
    await element.updateComplete
    expect(layout(element)).toBe('column')
    expect(description(element)).not.toBeNull()
  })
})

describe('lintje-stepper on a phone', () => {
  async function mountPhone(steps: Step[]) {
    const element = Object.assign(document.createElement('lintje-stepper'), { steps })
    document.body.append(element)
    await page.viewport(390, 844)
    await expect.poll(() => window.innerWidth).toBe(390)
    await element.updateComplete
    await expect.poll(() => layout(element)).toBe('phone')
    return element
  }
  const failed = (element: LintjeStepper) =>
    element.shadowRoot!.querySelector<HTMLElement>('.lintje-stepper__failed')

  it('shows no line for errors when no step has any', async () => {
    const element = await mountPhone(STEPS)
    expect(failed(element)).toBeNull()
  })

  it('links to the first done step with errors under the summary', async () => {
    const steps = STEPS.map((step) => (step.label === 'Adres' ? { ...step, errors: 2 } : step))
    const element = await mountPhone(steps)
    const line = failed(element)!
    expect(line.previousElementSibling?.classList.contains('lintje-stepper__summary')).toBe(true)
    const link = line.querySelector<HTMLAnchorElement>('.lintje-stepper__failed-link')!
    expect(link.getAttribute('href')).toBe('#adres')
    expect(link.textContent?.replace(/\s+/g, ' ').trim()).toBe('1 stap met fouten: Adres, 2 fouten')
    expect(link.querySelector('.visually-hidden')?.textContent).toContain('Adres')

    const seen: string[] = []
    element.addEventListener('lintje-navigate', (event) => {
      seen.push((event as CustomEvent<{ href: string }>).detail.href)
      event.preventDefault()
    })
    link.click()
    expect(seen).toEqual(['#adres'])
  })
})

describe('a step name over more lines in the column', () => {
  it('keeps its first line level with the marker', async () => {
    const element = await mount('240px', 'vertical')
    element.steps = [
      { label: 'Gegevens van de aanvrager en de gemachtigde controleren', state: 'current' },
      { label: 'Versturen', state: 'next' },
    ]
    await element.updateComplete
    await frames()
    const root = element.shadowRoot!
    const marker = root.querySelector('.lintje-stepper__marker')!.getBoundingClientRect()
    const range = document.createRange()
    range.selectNodeContents(root.querySelector('.lintje-stepper__name')!)
    const lines = [...range.getClientRects()]
    expect(lines.at(-1)!.top).toBeGreaterThan(lines[0].bottom - 4)
    const middle = (box: DOMRect): number => (box.top + box.bottom) / 2
    expect(Math.abs(middle(marker) - middle(lines[0]))).toBeLessThanOrEqual(2)
  })
})

it('lies down again for shorter steps in the same width', async () => {
  const element = await mount('480px')
  await expect.poll(() => layout(element)).toBe('column')
  element.steps = [
    { label: 'Een', state: 'current' },
    { label: 'Twee', state: 'next' },
  ]
  await expect.poll(() => layout(element)).toBe('row')
})
