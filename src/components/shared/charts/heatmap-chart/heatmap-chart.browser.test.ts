/**
 * The heatmap's columns in a browser: every value column is as wide as the others, whatever
 * stands in it, and its figures and labels stay inside it. A narrow column says nothing of a day.
 */
import { afterEach, describe, expect, it } from 'vitest'
import { page } from 'vitest/browser'
import '../../../charts/chart/chart'
import type { ChartSpec } from '../shared/types'

type HeatmapSpec = Extract<ChartSpec, { kind: 'heatmap' }>

const HOURS = Array.from({ length: 24 }, (_, hour) => `${hour}:00`)

const CASES: { name: string; viewport?: number; width: number; spec: HeatmapSpec }[] = [
  {
    name: 'figures of one to four digits and an empty column',
    width: 700,
    spec: {
      kind: 'heatmap',
      columnLabels: ['ma', 'di', 'wo', 'do', 'vr'],
      rowLabels: ['ochtend', 'middag'],
      values: [
        [1240, 9, 131, null, 8],
        [120, 8, 1105, null, 74],
      ],
    },
  },
  {
    name: 'long and short column labels in a narrow tile',
    width: 360,
    spec: {
      kind: 'heatmap',
      columnLabels: ['Aanvraag paspoort', 'Vergunningverlening', 'Bezwaar', 'ID'],
      rowLabels: ['Noord', 'Zuid'],
      values: [
        [1, 2, 3, 4],
        [900, 12, 7, 1001],
      ],
    },
  },
  {
    name: 'the hours of a day',
    width: 1000,
    spec: {
      kind: 'heatmap',
      columnLabels: HOURS,
      rowLabels: ['ma', 'di'],
      values: [HOURS.map((_, hour) => hour * 7), HOURS.map((_, hour) => hour)],
    },
  },
  {
    name: 'the days as columns on a phone',
    viewport: 390,
    width: 358,
    spec: {
      kind: 'heatmap',
      columnLabels: HOURS,
      rowLabels: ['maandag', 'dinsdag', 'woensdag', 'donderdag', 'vrijdag', 'zaterdag', 'zondag'],
      values: Array.from({ length: 7 }, (_, day) => HOURS.map((__, hour) => hour * day * 3)),
    },
  },
]

afterEach(async () => {
  document.body.replaceChildren()
  await page.viewport(1280, 900)
})

describe('the columns of a heatmap', () => {
  it.each(CASES)('are equally wide: $name', async ({ viewport, width, spec }) => {
    await page.viewport(viewport ?? 1280, 900)
    const tile = document.createElement('lintje-chart')
    tile.style.display = 'block'
    tile.style.width = `${width}px`
    tile.data = { title: 'Drukte', description: 'Aanvragen per dag.', chart: spec }
    document.body.append(tile)
    await tile.updateComplete
    const all = (selector: string) => [...tile.shadowRoot!.querySelectorAll<HTMLElement>(selector)]
    const columns = viewport ? spec.rowLabels.length : spec.columnLabels.length
    await expect.poll(() => all('.lintje-heatmap__column-label').length).toBe(columns)
    await document.fonts.ready

    const widths = all('.lintje-heatmap__column-label').map(
      (label) => label.getBoundingClientRect().width,
    )
    // The browser hands out whole pixels: a column may have the rest of the division.
    expect(Math.max(...widths) - Math.min(...widths)).toBeLessThanOrEqual(1)

    const grid = all('.lintje-heatmap__grid')[0]
    expect(grid.offsetWidth).toBeLessThanOrEqual(grid.parentElement!.offsetWidth)
    // Up to the space between two columns: WebKit lets a hyphen stand just past its box.
    const spacing = Number.parseFloat(getComputedStyle(grid).borderSpacing)
    const text = document.createRange()
    for (const box of all('.lintje-heatmap__column-label, button.lintje-heatmap__cell')) {
      text.selectNodeContents(box)
      expect(text.getBoundingClientRect().width, box.textContent).toBeLessThanOrEqual(
        box.getBoundingClientRect().width + spacing,
      )
    }
  })
})
