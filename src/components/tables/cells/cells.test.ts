/** The cells: the facts of one thing, each a label above its value, with the meter in its words. */
import { afterEach, describe, expect, it, vi } from 'vitest'
import './cells'
import { aloneOfTwo, fillSpans, type LintjeCells } from './cells'
import type { LintjeLevelMeter } from '../../feedback/level-meter/level-meter'

async function mount(props: Partial<LintjeCells>): Promise<LintjeCells> {
  const element = Object.assign(document.createElement('lintje-cells'), props)
  document.body.append(element)
  await element.updateComplete
  return element
}

afterEach(() => document.body.replaceChildren())

const frame = (): Promise<void> => new Promise((resolve) => requestAnimationFrame(() => resolve()))

/** What the status region says, after its fill frame. */
async function said(element: LintjeCells): Promise<string> {
  await element.updateComplete
  await frame()
  await element.updateComplete
  return element.shadowRoot!.querySelector('[role="status"]')!.textContent ?? ''
}

describe('lintje-cells', () => {
  it('sets each fact as a label above its value, the key figure large', async () => {
    const element = await mount({
      items: [
        { label: 'Looptijd', value: '12:04', large: true, icon: 'functioneel-klok' },
        { label: 'Zaaknummer', value: '2026-04812' },
      ],
    })
    const root = element.shadowRoot!
    const cells = root.querySelectorAll('.lintje-cells__cell')
    expect(cells).toHaveLength(2)
    expect(cells[0]!.querySelector('dt')!.textContent).toContain('Looptijd')
    expect(cells[0]!.querySelector('dd')!.textContent).toContain('12:04')
    expect(cells[0]!.classList.contains('is-large')).toBe(true)
    expect(root.querySelector('.lintje-cells--grid')).toBeNull()
  })

  it('aligns the cells in a grid with columns, a wide one over two', async () => {
    const element = await mount({
      columns: 3,
      items: [
        { label: 'Naam', value: 'Uit het gesprek', span: 2 },
        { label: 'Taal', value: 'NL' },
      ],
    })
    const list = element.shadowRoot!.querySelector<HTMLElement>('.lintje-cells--grid')!
    expect(list.style.getPropertyValue('--lintje-columns')).toBe('3')
    expect(list.querySelector('.lintje-cells__cell.is-wide')).not.toBeNull()
    expect(element.getAttribute('columns')).toBe('3')
  })

  it('shows a dash for what it lacks, never zero, and says so, also beside a meter without a measure', async () => {
    const element = await mount({
      items: [
        { label: 'Resterend', value: null },
        { label: 'Geluid', value: null, meter: { level: null } },
      ],
    })
    const missing = element.shadowRoot!.querySelectorAll('.lintje-cells__missing')
    expect(missing).toHaveLength(2)
    expect(missing[1]!.textContent).toContain('—')
    expect(missing[1]!.textContent).toContain('geen waarde')
  })

  it('draws a meter before the word, hidden from the reader, and counts its steps in words', async () => {
    const element = await mount({
      items: [
        {
          label: 'Verbinding',
          value: 'Zwak',
          detail: '3 seconden achter',
          meter: { level: 0.5, steps: 4, tone: 'warning' },
        },
      ],
    })
    const dd = element.shadowRoot!.querySelector('dd')!
    const meter = dd.querySelector<LintjeLevelMeter>('lintje-level-meter')!
    expect(meter.getAttribute('aria-hidden')).toBe('true')
    expect(meter.steps).toBe(4)
    expect(meter.tone).toBe('warning')
    expect(meter.noWords).toBe(true)
    expect(dd.textContent!.replace(/\s+/g, ' ')).toContain('Zwak, 2 van 4')
    expect(dd.querySelector('.lintje-cells__detail')!.textContent).toBe('3 seconden achter')
  })

  it('says the voice meter’s own word when the host gives none', async () => {
    const element = await mount({ items: [{ label: 'Geluid', meter: { level: 0.6 } }] })
    const dd = element.shadowRoot!.querySelector('dd')!
    expect(dd.querySelector('.visually-hidden')!.textContent).toBe('Goed')
  })

  it('carries a tone as a glyph, and what changed as "Aangepast" with its way back', async () => {
    const element = await mount({
      items: [
        { label: 'Termijn', value: 'Nog 3 dagen', tone: 'warning' },
        {
          label: 'Sprekers',
          value: '3, vast',
          tone: 'changed',
          action: { href: '#terug', label: 'Terugzetten' },
        },
        { label: 'Woordenlijsten', tags: ['Afkortingen', 'Namen'] },
      ],
    })
    const cells = element.shadowRoot!.querySelectorAll('.lintje-cells__cell')
    expect(cells[0]!.classList.contains('lintje-cells__cell--warning')).toBe(true)
    expect(cells[0]!.querySelector('dd .lintje-icon')).not.toBeNull()
    expect(cells[1]!.textContent).toContain('Aangepast')
    const action = cells[1]!.querySelector<HTMLAnchorElement>('.lintje-cells__action')!
    expect(action.textContent).toBe('Terugzetten')
    expect(action.getAttribute('aria-label')).toBe('Sprekers terugzetten')
    expect(cells[2]!.querySelectorAll('.lintje-tags__tag')).toHaveLength(2)
  })

  it('sends a plain click on a link as lintje-navigate and lets the host cancel it', async () => {
    const element = await mount({
      items: [{ label: 'Behandelaar', value: 'S. de Vries', href: '/mensen/1' }],
    })
    const seen = vi.fn((event: Event) => event.preventDefault())
    element.addEventListener('lintje-navigate', seen)
    const link = element.shadowRoot!.querySelector<HTMLAnchorElement>('.lintje-cells__link')!
    const click = new MouseEvent('click', { bubbles: true, cancelable: true })
    link.dispatchEvent(click)
    expect(seen).toHaveBeenCalledOnce()
    expect((seen.mock.calls[0]![0] as CustomEvent).detail).toEqual({ href: '/mensen/1' })
    expect(click.defaultPrevented).toBe(true)
  })

  it('draws a slot under the value for what a string cannot say', async () => {
    const element = await mount({
      items: [{ label: 'Microfoon', value: 'We horen niets', tone: 'warning', slot: 'mic' }],
    })
    expect(
      element.shadowRoot!.querySelector('.lintje-cells__extra slot[name="mic"]'),
    ).not.toBeNull()
  })

  it('gives a cell alone on its row of two the whole row, wherever it stands', () => {
    const cells = (...spans: (1 | 2 | 'fill' | undefined)[]) =>
      aloneOfTwo(spans.map((span, i) => ({ label: `Feit ${i}`, value: 'x', span })))
    expect(cells(2, 1, 1)).toEqual([false, false, false])
    expect(cells(2, undefined)).toEqual([false, true])
    expect(cells(undefined, 2, undefined, 'fill')).toEqual([true, false, false, false])
    expect(cells(undefined, undefined, undefined)).toEqual([false, false, true])
  })

  it('lets a cell fill the rest of its row, counted at the columns and at two', async () => {
    const items = [
      { label: 'Naam', value: 'Uit het gesprek', span: 2 as const },
      { label: 'Taal', value: 'NL' },
      { label: 'Adres', value: 'Turfmarkt 147', span: 'fill' as const },
      { label: 'Kosten', value: '€ 120' },
      { label: 'Bijlagen', value: '3', span: 'fill' as const },
    ]
    expect(fillSpans(items, 4).map((fill) => fill && [fill.wide, fill.narrow])).toEqual([
      undefined,
      undefined,
      [1, 1],
      undefined,
      [3, 1],
    ])
    const element = await mount({ columns: 4, items })
    const cell = element.shadowRoot!.querySelectorAll<HTMLElement>('.lintje-cells__cell')[4]!
    expect(cell.classList.contains('is-fill')).toBe(true)
    expect(cell.style.getPropertyValue('--lintje-fill')).toBe('3')
    expect(cell.style.getPropertyValue('--lintje-fill-narrow')).toBe('1')
  })

  it("reads a tone's word before the value, hidden, and none for changed or no tone", async () => {
    const root = (
      await mount({
        items: [
          { label: 'Termijn', value: 'Nog 3 dagen', tone: 'warning' },
          { label: 'Sprekers', value: '3, vast', tone: 'changed' },
          { label: 'Taal', value: 'Nederlands' },
        ],
      })
    ).shadowRoot!
    const [due, speakers, language] = [...root.querySelectorAll('.lintje-cells__value')]
    expect(due!.querySelector('.visually-hidden')!.textContent!.trim()).toBe('let op')
    expect(due!.textContent!.replace(/\s+/g, ' ').trim()).toBe('let op Nog 3 dagen')
    expect(due!.querySelector('svg')!.closest('[aria-hidden="true"]')).not.toBeNull()
    expect(speakers!.querySelector('.visually-hidden')).toBeNull()
    expect(language!.querySelector('.visually-hidden')).toBeNull()
  })

  it('draws the status dot for a tone without a glyph, with its word, and the glyph otherwise', async () => {
    const root = (
      await mount({
        items: [
          { label: 'Opname', value: 'Loopt', tone: 'live' },
          { label: 'Upload', value: 'Bezig', tone: 'busy' },
          { label: 'Bron', value: 'Onbekend', tone: 'neutral' },
          { label: 'Resultaat', value: 'In orde', tone: 'success' },
        ],
      })
    ).shadowRoot!
    const [live, busy, neutral, success] = [...root.querySelectorAll('.lintje-cells__value')]
    const word = (value: Element) => value.querySelector('.visually-hidden')!.textContent!.trim()
    expect(live!.querySelector('.lintje-status__dot--live')).not.toBeNull()
    expect(word(live!)).toBe('live')
    expect(busy!.querySelector('.lintje-status__dot--busy')).not.toBeNull()
    expect(word(busy!)).toBe('bezig')
    expect(neutral!.querySelector('.lintje-status__dot--neutral')).not.toBeNull()
    expect(word(neutral!)).toBe('onbekend')
    expect(neutral!.querySelector('.lintje-status__dot')!.getAttribute('aria-hidden')).toBe('true')
    expect(success!.querySelector('.lintje-icon')).not.toBeNull()
    expect(success!.querySelector('.lintje-status__dot')).toBeNull()
  })

  it('draws keys as lintje-key, one per string, and "Geen" without any', async () => {
    const element = await mount({
      items: [
        { label: 'Opslaan', keys: ['Ctrl', 'S'] },
        { label: 'Niets', keys: [] },
      ],
    })
    const [save, none] = [...element.shadowRoot!.querySelectorAll('.lintje-cells__cell')]
    const keys = [...save!.querySelectorAll('.lintje-cells__keys lintje-key')]
    expect(keys.map((key) => key.getAttribute('key'))).toEqual(['Ctrl', 'S'])
    expect(none!.querySelector('lintje-key')).toBeNull()
    expect(none!.textContent).toContain('Geen')
  })

  it('says a change of a live cell, never the first draw, a value that comes, or another cell', async () => {
    const cells = (connection: string | null, elapsed: string) => [
      { label: 'Looptijd', value: elapsed },
      { label: 'Verbinding', value: connection, live: true },
    ]
    const element = await mount({ items: cells('Goed', '0:05') })
    expect(await said(element)).toBe('')
    element.items = cells('Goed', '0:06')
    expect(await said(element)).toBe('')
    element.items = cells('Verbroken', '0:07')
    expect(await said(element)).toBe('Verbinding: Verbroken')
    element.items = cells(null, '0:08')
    await element.updateComplete
    // A connection that comes back after none is not a change: the region keeps what it said.
    element.items = cells('Zwak', '0:09')
    expect(await said(element)).toBe('Verbinding: Verbroken')
    element.items = cells('Goed', '0:10')
    expect(await said(element)).toBe('Verbinding: Goed')
  })
})
