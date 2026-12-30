/** The count in a browser: it starts once the tile is in view, which happy-dom never says. */
import { afterEach, expect, it, vi } from 'vitest'
import './kpi'
import type { LintjeKpi } from './kpi'

afterEach(() => {
  document.body.replaceChildren()
  vi.restoreAllMocks()
})

it('shows the value when the tile moves while its figure counts', async () => {
  // The browser of the tests asks for less motion, and then nothing counts.
  const real = window.matchMedia.bind(window)
  vi.spyOn(window, 'matchMedia').mockImplementation((query) =>
    real(query.includes('prefers-reduced-motion') ? 'not all' : query),
  )
  const element = Object.assign(document.createElement('lintje-kpi'), {
    label: 'Aanvragen',
    value: '12.345',
  }) as LintjeKpi
  element.style.setProperty('--dur-draw', '2000ms')
  document.body.append(element)
  const live = (): string | null | undefined =>
    element.renderRoot.querySelector('.lintje-kpi__count-live')?.textContent
  await expect.poll(() => Number(live()?.replace('.', ''))).toBeGreaterThan(0)
  const elsewhere = document.createElement('div')
  document.body.append(elsewhere)
  elsewhere.append(element)
  await element.updateComplete
  expect(live()).toBeUndefined()
  expect(element.renderRoot.textContent).toContain('12.345')
})

it('fills the gauge by the value, not by the rounded figure', async () => {
  const draw = async (value: number, max: number): Promise<string | undefined> => {
    const element = Object.assign(document.createElement('lintje-kpi'), {
      label: 'Aandeel',
      value,
      gauge: { shape: 'linear', max },
    }) as LintjeKpi
    document.body.append(element)
    await element.updateComplete
    return element.renderRoot.querySelector('.lintje-gauge')?.outerHTML.replace(/<!--.*?-->/g, '')
  }
  const fill = (markup: string | undefined): string[] =>
    markup?.match(/[\d.]+%|scaleX\([^)]*\)/g) ?? []
  const half = fill(await draw(1, 2))
  expect(half.length).toBeGreaterThan(0)
  expect(fill(await draw(0.0000001, 0.0000002))).toEqual(half)
})
