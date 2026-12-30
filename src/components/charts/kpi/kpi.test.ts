/**
 * `<lintje-kpi>`: the detail line.
 *
 * The detail explains the figure — "Norm 10 min", "3 van 29 posten" — and it is
 * drawn whenever it is given: under the trend sentence when there is one, under
 * the note when there is one, and straight under the figure when there is
 * neither.
 */
import { describe, expect, it } from 'vitest'
import { sparklineRuns } from './kpi'
import { fitsArc } from './gauge'
import '../kpi-row/kpi-row'
import type { KpiGauge, KpiSparkline, KpiState, KpiTrend } from '../../../types'

interface Kpi extends HTMLElement {
  renderRoot: DocumentFragment | HTMLElement
  label: string
  value?: string | number | null
  suffix?: string
  detail?: string
  note?: string
  message?: string
  lastKnown?: string
  trend?: KpiTrend
  sparkline?: KpiSparkline
  gauge?: KpiGauge
  state: KpiState
  emphasis: 'equal' | 'primary'
  items?: { value: string | null; suffix?: string; period?: string }[]
  level?: number
  updateComplete: Promise<unknown>
}

async function kpi(props: Partial<Kpi>): Promise<Kpi> {
  const element = document.createElement('lintje-kpi') as Kpi
  element.label = 'Gemiddelde wachttijd'
  Object.assign(element, props)
  document.body.append(element)
  await element.updateComplete
  return element
}

function details(element: Kpi): string[] {
  return [...element.renderRoot.querySelectorAll('.lintje-kpi__detail, .lintje-trend__detail')].map(
    (node) => node.textContent?.trim() ?? '',
  )
}

describe('lintje-kpi label', () => {
  it('is a heading, h3 as a tile title, at the level the host asks', async () => {
    const plain = await kpi({ value: '12 min' })
    const heading = plain.renderRoot.querySelector('.lintje-kpi__label')!
    expect(heading.localName).toBe('h3')
    expect(heading.textContent).toBe('Gemiddelde wachttijd')
    const deeper = await kpi({ value: '12 min', level: 4 })
    expect(deeper.renderRoot.querySelector('.lintje-kpi__label')!.localName).toBe('h4')
  })

  it('takes the level of its row, for a row that stands deeper', async () => {
    const row = document.createElement('lintje-kpi-row')
    row.data = {
      kpis: [
        { label: 'Aanvragen', value: '148' },
        { label: 'Bezwaren', value: '12' },
      ],
    }
    document.body.append(row)
    await row.updateComplete
    const levels = async () => {
      const kpis = [...row.shadowRoot!.querySelectorAll('lintje-kpi')]
      await Promise.all(kpis.map((child) => child.updateComplete))
      return kpis.map((child) => child.shadowRoot!.querySelector('.lintje-kpi__label')!.localName)
    }
    expect(await levels()).toEqual(['h3', 'h3'])
    row.level = 4
    await row.updateComplete
    expect(await levels()).toEqual(['h4', 'h4'])
  })
})

describe('lintje-kpi detail', () => {
  it('receives message and lastKnown through a KPI row', async () => {
    const row = document.createElement('lintje-kpi-row')
    row.data = {
      kpis: [
        {
          label: 'Aanvragen',
          state: 'error',
          message: 'Bron niet bereikbaar',
          lastKnown: '21.542 op 8 sep',
        },
      ],
    }
    document.body.append(row)
    await row.updateComplete
    const child = row.shadowRoot!.querySelector('lintje-kpi')!
    await child.updateComplete
    expect(child.shadowRoot!.textContent).toContain('Bron niet bereikbaar')
    expect(child.shadowRoot!.querySelector('.lintje-kpi__last-known')?.textContent).toBe(
      '21.542 op 8 sep',
    )
  })

  it('shows the failure message and last known value', async () => {
    const element = await kpi({
      state: 'error',
      message: 'Bron niet bereikbaar',
      lastKnown: '21.542 op 8 sep',
    })
    expect(element.renderRoot.querySelector('.lintje-kpi__note--error')?.textContent).toContain(
      'Bron niet bereikbaar',
    )
    expect(element.renderRoot.querySelector('.lintje-kpi__last-known')?.textContent).toBe(
      '21.542 op 8 sep',
    )
  })

  it('marks the failure line with the error glyph, not a status dot', async () => {
    const element = await kpi({ state: 'error', message: 'Bron niet bereikbaar' })
    const note = element.renderRoot.querySelector('.lintje-kpi__note--error')
    expect(note?.querySelector('.lintje-kpi__error-icon')).not.toBeNull()
    expect(note?.querySelector('.lintje-status__dot')).toBeNull()
  })

  it('explains an empty result with the host message', async () => {
    const element = await kpi({ state: 'empty', message: 'Nog geen aanvragen vandaag' })
    expect(element.renderRoot.querySelector('.lintje-kpi__note')?.textContent).toBe(
      'Nog geen aanvragen vandaag',
    )
  })

  it('draws the detail of a figure that has neither trend nor note', async () => {
    const element = await kpi({ value: '11 min', detail: 'Norm 10 min' })
    expect(details(element)).toEqual(['Norm 10 min'])
  })

  it('draws the detail under a note', async () => {
    const element = await kpi({ value: '11 min', note: 'Boven de norm', detail: 'Norm 10 min' })
    expect(details(element)).toEqual(['Norm 10 min'])
    expect(element.renderRoot.querySelector('.lintje-kpi__note')?.textContent).toContain(
      'Boven de norm',
    )
  })

  it('draws the detail once under a trend sentence', async () => {
    const element = await kpi({
      value: '11 min',
      trend: { direction: 'down', sentence: '2 min korter dan vorige week' },
      detail: 'Norm 10 min',
    })
    expect(details(element)).toEqual(['Norm 10 min'])
  })

  it('keeps the detail in the empty state and leaves it out while loading', async () => {
    expect(details(await kpi({ state: 'empty', detail: 'Geen gemeten uren' }))).toEqual([
      'Geen gemeten uren',
    ])
    expect(details(await kpi({ state: 'loading', detail: 'Geen gemeten uren' }))).toEqual([])
  })

  it('draws the detail below the comparison figures of a primary group', async () => {
    const element = await kpi({
      emphasis: 'primary',
      items: [{ value: '11 min' }, { value: '13 min', period: 'vorige week' }],
      detail: 'Norm 10 min',
    })
    expect(details(element)).toEqual(['Norm 10 min'])
  })
})

describe('lintje-kpi dividers', () => {
  const lines = (element: Kpi): number =>
    element.renderRoot.querySelectorAll('.lintje-kpi__divider').length
  const items = [{ value: '11 min' }, { value: '13 min', period: 'vorige week' }]

  it('draws a line between the figures, and none with the no-dividers attribute', async () => {
    expect(lines(await kpi({ items }))).toBe(1)
    expect(lines(await kpi({ items, emphasis: 'primary' }))).toBe(1)
    const plain = document.createElement('lintje-kpi') as Kpi
    plain.setAttribute('no-dividers', '')
    plain.items = items
    document.body.append(plain)
    await plain.updateComplete
    expect(lines(plain)).toBe(0)
    plain.emphasis = 'primary'
    await plain.updateComplete
    expect(lines(plain)).toBe(0)
  })
})

describe('lintje-kpi trend', () => {
  const judged = (element: Kpi): string[] =>
    [...element.renderRoot.querySelectorAll('.lintje-trend__verdict')].map(
      (node) => node.textContent?.trim() ?? '',
    )
  const line = (element: Kpi): string =>
    element.renderRoot.querySelector('.lintje-trend')!.textContent!.replace(/\s+/g, ' ').trim()

  it('writes beside the arrow whether the direction is good, seen and heard once', async () => {
    const up = await kpi({ value: '96 %', trend: { direction: 'up', sentence: '2 punten hoger' } })
    expect(judged(up)).toEqual(['Gunstig'])
    // Not hidden: the word is seen, and the line holds it once.
    expect(
      up.renderRoot.querySelector('.lintje-trend__verdict')!.closest('.visually-hidden'),
    ).toBeNull()
    expect(line(up).match(/gunstig/gi)).toHaveLength(1)
    const worse = await kpi({
      value: '11 min',
      trend: { direction: 'up', sentence: '2 min langer', inverted: true },
    })
    expect(judged(worse)).toEqual(['Ongunstig'])
    expect(line(worse)).toContain('Ongunstig: 2 min langer')
    const flat = await kpi({ value: '11 min', trend: { direction: 'flat', sentence: 'Gelijk' } })
    expect(judged(flat)).toEqual([])
  })
})

describe('lintje-kpi on paper', () => {
  it('draws its value before the print is laid out, not the figure it counts from', async () => {
    const element = await kpi({ value: '148.230' })
    const live = () => element.renderRoot.querySelector('.lintje-kpi__count-live')
    expect(live()?.textContent?.trim()).toBe('0')
    // No await: the print layout follows the event at once.
    window.dispatchEvent(new Event('beforeprint'))
    expect(live()).toBeNull()
    expect(element.renderRoot.querySelector('.lintje-kpi__value')?.textContent).toContain('148.230')
    element.remove()
  })
})

describe('lintje-kpi sparkline', () => {
  const requests: KpiSparkline = {
    values: [138, 141, 139, 144, 152, 168, 149],
    description: 'Aanvragen per dag, van 138 op maandag tot 149 op zondag',
  }
  const svg = (element: Kpi) => element.renderRoot.querySelector('.lintje-kpi__sparkline-svg')

  it('draws one line with its area under the figure, named by the description', async () => {
    const element = await kpi({ value: '149', sparkline: requests, detail: 'Norm 140' })
    const drawing = svg(element)!
    expect(drawing.getAttribute('role')).toBe('img')
    expect(drawing.getAttribute('aria-label')).toBe(requests.description)
    expect(drawing.querySelector('desc')?.textContent).toBe(requests.description)
    expect(drawing.querySelectorAll('.lintje-kpi__sparkline-line')).toHaveLength(1)
    expect(drawing.querySelectorAll('.lintje-kpi__sparkline-area')).toHaveLength(1)
    expect(drawing.querySelectorAll('.lintje-kpi__sparkline-end')).toHaveLength(1)
    // The figure comes first, then the line, then the detail.
    const value = element.renderRoot.querySelector('.lintje-kpi__value')!
    const line = element.renderRoot.querySelector('.lintje-kpi__sparkline')!
    const detail = element.renderRoot.querySelector('.lintje-kpi__detail')!
    expect(value.compareDocumentPosition(line) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(line.compareDocumentPosition(detail) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('breaks the line at a missing value instead of drawing it as 0 (rule 15)', async () => {
    const element = await kpi({
      value: '13',
      sparkline: { values: [12, 13, null, 14, 15, 13], description: 'Per dag' },
    })
    expect(svg(element)!.querySelectorAll('.lintje-kpi__sparkline-line')).toHaveLength(2)
    // A series that ends in a gap has no end point: the figure's own value is unknown.
    const open = await kpi({
      value: '13',
      sparkline: { values: [12, 13, 14, null], description: 'Per dag' },
    })
    expect(svg(open)!.querySelector('.lintje-kpi__sparkline-end')).toBeNull()
    expect(sparklineRuns([12, null, 14], 100, 32).map((run) => run.length)).toEqual([1, 1])
    expect(sparklineRuns([null, 5], 100, 32)).toEqual([])
  })

  it('scales from the lowest to the highest value; a flat series is a line in the middle', () => {
    const [run] = sparklineRuns([10, 20, 15], 104, 32)
    expect(run.map(([, y]) => y)).toEqual([28, 4, 16])
    const [flat] = sparklineRuns([7, 7, 7], 104, 32)
    expect(new Set(flat.map(([, y]) => y)).size).toBe(1)
  })

  it('shows a skeleton of its height while loading and nothing when empty or in error', async () => {
    const loading = await kpi({ state: 'loading', sparkline: requests })
    expect(loading.renderRoot.querySelector('.lintje-kpi__sparkline--loading')).not.toBeNull()
    expect(svg(loading)).toBeNull()
    for (const state of ['empty', 'error'] as const) {
      const element = await kpi({ state, sparkline: requests })
      expect(element.renderRoot.querySelector('.lintje-kpi__sparkline')).toBeNull()
    }
  })
})

describe('lintje-kpi without a value', () => {
  const figures = (element: Kpi): string[] =>
    [
      ...element.renderRoot.querySelectorAll('.lintje-kpi__value, .lintje-kpi__secondary-value'),
    ].map((node) => node.textContent?.replace(/\s+/g, ' ').trim() ?? '')

  it('shows a dash that says "geen gegevens", without the unit (rule 15)', async () => {
    for (const value of [null, undefined, '']) {
      const element = await kpi({ value, suffix: 'stuks' })
      expect(figures(element)).toEqual(['—geen gegevens'])
      expect(
        element.renderRoot.querySelector('.lintje-kpi__value [aria-hidden="true"]')?.textContent,
      ).toBe('—')
    }
  })

  it('writes a figure given as a number in Dutch', async () => {
    const shown = async (value: number | string) => {
      const root = (await kpi({ value })).renderRoot
      const final = root.querySelector('.lintje-kpi__count-final')
      return (final ?? root.querySelector('.lintje-kpi__value'))!.textContent!.trim()
    }
    expect(await shown(12.5)).toBe('12,5')
    expect(await shown(1234567)).toBe('1.234.567')
    expect(await shown(0.1 + 0.2)).toBe('0,3')
    expect(await shown('12.345')).toBe('12.345')
  })

  it('shows a real zero as 0', async () => {
    const element = await kpi({ value: 0, suffix: 'stuks' })
    expect(element.renderRoot.querySelector('.lintje-kpi__count-final')?.textContent).toBe('0')
    expect(figures(element)[0]).toContain('stuks')
  })

  it('marks only the missing figure of a group and keeps its period', async () => {
    const element = await kpi({
      items: [
        { value: null, suffix: 'min', period: 'Deze maand' },
        { value: 'twaalf', suffix: 'min', period: 'Vorige maand' },
      ],
    })
    expect(figures(element)).toEqual(['—geen gegevens', 'twaalfmin'])
    expect(
      [...element.renderRoot.querySelectorAll('.lintje-kpi__period')].map((p) => p.textContent),
    ).toEqual(['Deze maand', 'Vorige maand'])
  })
})

describe('lintje-kpi gauge', () => {
  const query = (element: Kpi, selector: string) => element.renderRoot.querySelector(selector)

  it('draws the arc with the value in its mouth and describes the scale', async () => {
    const element = await kpi({ value: '87%', gauge: { max: 100, target: 90 } })
    const arc = query(element, '.lintje-gauge--arc')
    const frame = query(element, '.lintje-gauge__frame')
    expect(frame?.querySelector(':scope > .lintje-kpi__value')?.textContent).toContain('87%')
    expect(frame?.classList.contains('is-figure-above')).toBe(false)
    expect(arc?.querySelector('.lintje-gauge__arc-fill')).not.toBeNull()
    expect(arc?.querySelector('.lintje-gauge__tick')).not.toBeNull()
    expect(arc?.querySelector('desc')?.textContent).toBe('87 op een schaal van 0 tot 100, doel 90')
  })

  it('draws the bar under the value with the target as a share of the scale', async () => {
    const element = await kpi({
      value: 11,
      suffix: 'min',
      gauge: { shape: 'linear', max: 30, value: 11, target: 15, targetLabel: 'norm' },
    })
    const bar = query(element, '.lintje-gauge--linear')
    expect(bar?.getAttribute('aria-label')).toBe('11 op een schaal van 0 tot 30, norm 15')
    expect((query(element, '.lintje-gauge__bar-fill') as HTMLElement).style.width).toMatch(/^36\.6/)
    expect((query(element, '.lintje-gauge__mark') as HTMLElement).style.left).toBe('50%')
    expect(query(element, '.lintje-gauge__target-label')?.textContent).toBe('norm 15')
  })

  it('puts the target above the bar beside its mark, on the side with more room', async () => {
    const element = await kpi({
      value: '71%',
      gauge: { shape: 'linear', max: 100, target: 80, targetLabel: 'norm' },
    })
    expect(query(element, '.lintje-gauge__scale')?.textContent).not.toContain('norm')
    const target = query(element, '.lintje-gauge__target-label') as HTMLElement
    expect(target.style.marginLeft).toBe('80%')
    expect(target.classList.contains('lintje-gauge__target-label--end')).toBe(true)
  })

  it('leaves out the limit of the end the target stands on', async () => {
    const limits = (element: Kpi) =>
      [...element.renderRoot.querySelectorAll('.lintje-gauge__label--limit')].map(
        (label) => label.textContent,
      )
    const atMax = await kpi({ value: 900, gauge: { max: 1240, target: 1240, targetLabel: 'norm' } })
    expect(limits(atMax)).toEqual(['0'])
    expect(query(atMax, '.lintje-gauge__label--target')?.textContent?.trim()).toBe('norm 1.240')
    const inside = await kpi({ value: 900, gauge: { max: 1240, target: 620 } })
    expect(limits(inside)).toEqual(['0', '1.240'])
    const atMin = await kpi({ value: 900, gauge: { max: 1240, target: 0 } })
    expect(limits(atMin)).toEqual(['1.240'])
  })

  it('keeps the scale and the target but draws no fill without data', async () => {
    const empty = await kpi({ state: 'empty', gauge: { max: 100, target: 90 } })
    expect(query(empty, '.lintje-gauge__arc-fill')).toBeNull()
    expect(query(empty, '.lintje-gauge__tick')).not.toBeNull()
    expect(query(empty, '.lintje-kpi__note')?.textContent).toContain('Geen gegevens')
    const missing = await kpi({ value: '—', gauge: { max: 100, value: null } })
    expect(query(missing, '.lintje-gauge__arc-fill')).toBeNull()
  })

  it('draws the track alone while loading', async () => {
    const element = await kpi({ state: 'loading', gauge: { max: 100, target: 90 } })
    expect(query(element, '.lintje-gauge__track')).not.toBeNull()
    expect(query(element, '.lintje-gauge__tick')).toBeNull()
    expect(query(element, '.lintje-gauge__skeleton')).not.toBeNull()
  })

  it('fits a figure in the mouth only inside the band', () => {
    // The full arc is 168 px wide with a mouth of 52 px around the centre of its base line.
    expect(fitsArc(168, 75, 35)).toBe(true)
    expect(fitsArc(168, 190, 35)).toBe(false)
    expect(fitsArc(168, 75, 53)).toBe(false)
    expect(fitsArc(84, 75, 35)).toBe(false)
  })

  it('clamps a figure past the end of the scale', async () => {
    const element = await kpi({ value: 140, gauge: { shape: 'linear', max: 120 } })
    expect((query(element, '.lintje-gauge__bar-fill') as HTMLElement).style.width).toBe('100%')
  })

  it('reads a figure below zero, or one given as a number, as it is', async () => {
    const width = async (value: number | string, gauge: KpiGauge) =>
      (query(await kpi({ value, gauge }), '.lintje-gauge__bar-fill') as HTMLElement).style.width
    const both: KpiGauge = { shape: 'linear', min: -10, max: 10 }
    expect(await width(-5, both)).toBe('25%')
    expect(await width('-5', both)).toBe('25%')
    expect(await width('\u22125 punten', both)).toBe('25%')
    // A range is no figure below zero.
    expect(await width('fase-5', both)).toBe('75%')
    expect(parseFloat(await width(4.567, { shape: 'linear', max: 10 }))).toBeCloseTo(45.67, 1)
  })

  it('writes a target with its own decimals', async () => {
    const element = await kpi({ value: 12.5, gauge: { shape: 'linear', max: 20, target: 13.5 } })
    expect(query(element, '.lintje-gauge__target-label')!.textContent).toBe('doel 13,5')
    expect(query(element, '.lintje-gauge')!.getAttribute('aria-label')).toBe(
      '12,5 op een schaal van 0 tot 20, doel 13,5',
    )
  })
})

describe('what a KPI says of its state', () => {
  const frame = (): Promise<void> =>
    new Promise((resolve) => requestAnimationFrame(() => resolve()))
  const region = (element: Element): string =>
    element.shadowRoot!.querySelector('[role="status"]')?.textContent?.trim() ?? 'geen regio'
  async function said(element: HTMLElement & { updateComplete: Promise<unknown> }) {
    await element.updateComplete
    await frame()
    await element.updateComplete
    return region(element)
  }

  it('says loading, empty and failed once they come, silent on the first drawing', async () => {
    const element = Object.assign(document.createElement('lintje-kpi'), {
      label: 'Aanvragen',
      value: '1.204',
    })
    element.state = 'loading'
    document.body.append(element)
    await element.updateComplete
    expect(region(element)).toBe('')
    element.state = 'error'
    expect(await said(element)).toBe('Laden mislukt.')
    element.state = 'loading'
    expect(await said(element)).toBe('Gegevens laden…')
    element.message = 'Geen aanvragen deze week'
    element.state = 'empty'
    expect(await said(element)).toBe('Geen aanvragen deze week')
    // The same state twice is said twice: the region empties first.
    element.state = 'loading'
    expect(await said(element)).toBe('Gegevens laden…')
    element.state = 'ready'
    await element.updateComplete
    element.state = 'loading'
    expect(await said(element)).toBe('Gegevens laden…')
  })

  it('leaves the speaking to its row, which says "Gegevens laden…" once for all', async () => {
    const row = document.createElement('lintje-kpi-row')
    const kpi = (label: string, state?: 'loading' | 'error') => ({ label, value: '12', state })
    row.data = { kpis: [kpi('Aanvragen'), kpi('Bezwaren'), kpi('Wachttijd')] }
    document.body.append(row)
    await row.updateComplete
    const kpis = [...row.shadowRoot!.querySelectorAll('lintje-kpi')]
    await Promise.all(kpis.map((each) => each.updateComplete))
    expect(kpis.every((each) => !each.shadowRoot!.querySelector('[role="status"]'))).toBe(true)
    expect(row.shadowRoot!.querySelectorAll('[role="status"]')).toHaveLength(1)
    row.data = {
      kpis: [kpi('Aanvragen', 'loading'), kpi('Bezwaren', 'loading'), kpi('Wachttijd', 'loading')],
    }
    expect(await said(row)).toBe('Gegevens laden…')
    row.data = {
      kpis: [kpi('Aanvragen'), kpi('Bezwaren', 'error'), kpi('Wachttijd')],
    }
    expect(await said(row)).toBe('Bezwaren: Laden mislukt.')
  })
})
