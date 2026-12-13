/**
 * The single-handle slider: what the keyboard does, when the value leaves the
 * control, and what a screen reader hears. Then the two handles — whom they
 * tell — and the modified state on the label line.
 *
 * The three things a slider gets wrong most easily. **When** it commits is the
 * one that costs: a commit is a
 * URL change and a tile reload, so a drag may move the handle on every pixel
 * but must write the URL once, when the pointer is let go. The geometry — where
 * the handle stands in pixels, whether the tick labels collide — is measured in
 * headless Chrome; this is the arithmetic and the events.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import './range'
import type { LintjeRange } from './range'

const STEPS = [5, 10, 15, 20, 25, 30]

async function mount(value: number | null = 15): Promise<LintjeRange> {
  const element = document.createElement('lintje-range') as LintjeRange
  element.single = true
  element.name = 'p.drempel'
  element.label = 'Wachttijddrempel'
  element.unit = 'min'
  element.steps = STEPS
  element.value = value
  document.body.append(element)
  await element.updateComplete
  return element
}

/** The two-handle range, from step 10 to step 20. */
async function mountPair(props: Partial<LintjeRange> = {}): Promise<LintjeRange> {
  const element = document.createElement('lintje-range') as LintjeRange
  element.label = 'Wachttijd'
  element.steps = STEPS
  element.from = 1
  element.to = 3
  Object.assign(element, props)
  document.body.append(element)
  await element.updateComplete
  return element
}

/** One of the two handles: 0 the lower, 1 the upper. */
const handle = (element: LintjeRange, which: 0 | 1): HTMLInputElement =>
  element.renderRoot.querySelectorAll<HTMLInputElement>('input[type=range]')[which]

/** Drags a handle to an index and holds it there: the pointer is still down. */
function hold(element: LintjeRange, which: 0 | 1, index: number): void {
  const input = handle(element, which)
  input.value = String(index)
  input.dispatchEvent(new Event('input', { bubbles: true }))
}

/** Drags a handle to an index and lets it go, as a pointer does and as an arrow key does. */
function drag(element: LintjeRange, which: 0 | 1, index: number): void {
  hold(element, which, index)
  handle(element, which).dispatchEvent(new Event('change', { bubbles: true }))
}

/** Every pair the two handles committed, in order, as `lintje-values-change` carries them. */
function committedPairs(element: LintjeRange, seen: unknown[] = []): unknown[] {
  element.addEventListener('lintje-values-change', (event) => {
    seen.push((event as CustomEvent<Record<string, unknown>>).detail['p.bereik'])
  })
  return seen
}

/** Every step the control committed, in order, as `lintje-values-change` carries them. */
function committed(element: LintjeRange): number[] {
  const seen: number[] = []
  element.addEventListener('lintje-values-change', (event) => {
    seen.push((event as CustomEvent<Record<string, number>>).detail['p.drempel'])
  })
  return seen
}

/** The track of the two handles, six steps over 500 px: step n stands at n × 100 px. */
function trackOf(element: LintjeRange): HTMLElement {
  const track = element.renderRoot.querySelector<HTMLElement>('.lintje-range')!
  track.getBoundingClientRect = () => new DOMRect(0, 0, 500, 48)
  return track
}

function pointer(target: Element, type: string, clientX: number): void {
  target.dispatchEvent(
    new PointerEvent(type, { clientX, bubbles: true, composed: true, cancelable: true }),
  )
}

/** A press on the track let go where it began: down, up and the click that follows. */
function tap(track: HTMLElement, clientX: number, target: Element = track): void {
  pointer(target, 'pointerdown', clientX)
  pointer(target, 'pointerup', clientX)
  target.dispatchEvent(new MouseEvent('click', { clientX, bubbles: true, composed: true }))
}

const slider = (element: LintjeRange): HTMLInputElement =>
  element.renderRoot.querySelector('input[type=range]') as HTMLInputElement

const press = (element: LintjeRange, key: string): void => {
  slider(element).dispatchEvent(
    new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }),
  )
}

beforeEach(() => {
  document.body.innerHTML = ''
})

describe('the single-handle slider', () => {
  it('commits the step itself, not its index', async () => {
    const element = await mount(15)
    const seen = committed(element)
    press(element, 'ArrowRight')
    expect(seen).toEqual([20])
  })

  it('commits the first step without a value once the handle is touched and left there', async () => {
    const element = await mount(null)
    const seen = committed(element)
    pointer(slider(element), 'pointerdown', 0)
    pointer(slider(element), 'pointerup', 0)
    await element.updateComplete
    expect(seen).toEqual([5])
    // Chosen once: a second touch where it stands is no change.
    pointer(slider(element), 'pointerup', 0)
    expect(seen).toEqual([5])
  })

  it('commits the first step without a value on Home, and nothing on Home with one', async () => {
    const element = await mount(null)
    const seen = committed(element)
    press(element, 'Home')
    await element.updateComplete
    press(element, 'Home')
    expect(seen).toEqual([5])
    const chosen = await mount(5)
    const more = committed(chosen)
    press(chosen, 'Home')
    pointer(slider(chosen), 'pointerup', 0)
    expect(more).toEqual([])
  })

  it('moves one step on an arrow and a tenth of the scale on a page key', async () => {
    const element = await mount(5)
    const seen = committed(element)
    // Six steps: a tenth of five gaps rounds to one, so a page key is one step
    // here — the arithmetic, not a second hardcoded number.
    press(element, 'PageUp')
    press(element, 'ArrowUp')
    expect(seen).toEqual([10, 15])
  })

  it('jumps to the ends with Home and End, and stops there', async () => {
    const element = await mount(15)
    const seen = committed(element)
    press(element, 'End')
    await element.updateComplete
    press(element, 'ArrowRight')
    press(element, 'Home')
    await element.updateComplete
    press(element, 'ArrowLeft')
    expect(seen).toEqual([30, 5])
  })

  it('stays put on a key it does not know, and lets that key through', async () => {
    const element = await mount(15)
    const seen = committed(element)
    const event = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true })
    slider(element).dispatchEvent(event)
    expect(seen).toEqual([])
    expect(event.defaultPrevented).toBe(false)
  })

  it('commits nothing while it is dragged and once when it is let go', async () => {
    const element = await mount(5)
    const seen = committed(element)
    const input = slider(element)
    for (const index of ['1', '2', '3']) {
      input.value = index
      input.dispatchEvent(new Event('input', { bubbles: true }))
    }
    await element.updateComplete
    // The handle has moved — the reader sees step 20 — but nothing is committed.
    expect(seen).toEqual([])
    expect(element.renderRoot.textContent).toContain('20 min')
    input.dispatchEvent(new Event('change', { bubbles: true }))
    expect(seen).toEqual([20])
  })

  it('is named by its label without the value, and says the value once, in words', async () => {
    const element = await mount(15)
    const input = slider(element)
    expect(input.getAttribute('aria-label')).toBe('Wachttijddrempel')
    expect(input.hasAttribute('aria-labelledby')).toBe(false)
    // The native range gives the index as its value; a step may be text, a value must be a number.
    for (const attribute of ['role', 'aria-valuemin', 'aria-valuemax', 'aria-valuenow']) {
      expect(input.hasAttribute(attribute)).toBe(false)
    }
    expect(input.getAttribute('aria-valuetext')).toBe('15 min')
    // The visible label keeps the value behind it.
    expect(element.renderRoot.querySelector('.lintje-field__value')?.textContent).toBe('15 min')
  })

  it('says "(niet verplicht)" in its name when it is optional', async () => {
    const element = await mount(15)
    element.optional = true
    await element.updateComplete
    expect(slider(element).getAttribute('aria-label')).toBe('Wachttijddrempel (niet verplicht)')
  })

  it('says a step that is text as its value, with no number for it', async () => {
    const element = document.createElement('lintje-range') as LintjeRange
    element.single = true
    element.label = 'Maand'
    element.steps = ['jan', 'feb', 'mrt']
    element.value = 'feb'
    document.body.append(element)
    await element.updateComplete
    const input = slider(element)
    expect(input.getAttribute('aria-label')).toBe('Maand')
    expect(input.getAttribute('aria-valuetext')).toBe('feb')
    expect(input.hasAttribute('aria-valuenow')).toBe(false)
    expect(input.value).toBe('1')
  })

  it('draws one handle, filled from the lowest step to it', async () => {
    const element = await mount(20)
    expect(element.renderRoot.querySelectorAll('input[type=range]')).toHaveLength(1)
    const fill = element.renderRoot.querySelector<HTMLElement>('.lintje-range__fill')
    expect(fill?.style.left).toBe('0%')
    expect(fill?.style.right).toBe('40%')
  })

  it('bolds the step it stands on, and only that one', async () => {
    const element = await mount(15)
    element.trackWidth = 600
    await element.updateComplete
    const active = [...element.renderRoot.querySelectorAll('.lintje-range__step.is-selected')]
    expect(active.map((step) => step.textContent?.trim())).toEqual(['15'])
  })

  it('commits nothing at all when it is disabled', async () => {
    const element = await mount(15)
    element.disabled = true
    await element.updateComplete
    const seen = committed(element)
    press(element, 'ArrowRight')
    expect(seen).toEqual([])
    expect(slider(element).disabled).toBe(true)
  })

  it('draws two handles when it is not single', async () => {
    const element = await mountPair()
    expect(element.renderRoot.querySelectorAll('input[type=range]')).toHaveLength(2)
    expect(element.renderRoot.textContent).toContain('10 – 20')
  })
})

describe('the two handles', () => {
  it('tell their owner and, with a name, the host: the pair of indexes', async () => {
    const element = await mountPair({ name: 'p.bereik' })
    const local: unknown[] = []
    const host: CustomEvent[] = []
    element.addEventListener('lintje-change', (event) =>
      local.push((event as CustomEvent).detail.value),
    )
    element.addEventListener('lintje-values-change', (event) => host.push(event as CustomEvent))
    drag(element, 1, 4)
    expect(local).toEqual([[1, 4]])
    expect(host.map((event) => event.detail)).toEqual([{ 'p.bereik': [1, 4] }])
    // Composed, or a host outside the shadow root that holds the range never hears it.
    expect(host[0].composed).toBe(true)
  })

  it('commit nothing while one is dragged and once when it is let go', async () => {
    const element = await mountPair({ name: 'p.bereik' })
    const seen = committedPairs(element)
    for (const index of [4, 5, 4]) hold(element, 1, index)
    await element.updateComplete
    // The handle has moved — the reader sees 10 – 25, the stretch runs to it — but
    // nothing is committed.
    expect(seen).toEqual([])
    expect(element.renderRoot.textContent).toContain('10 – 25')
    expect(element.renderRoot.querySelector<HTMLElement>('.lintje-range__fill')?.style.right).toBe(
      '20%',
    )
    handle(element, 1).dispatchEvent(new Event('change', { bubbles: true }))
    expect(seen).toEqual([[1, 4]])
  })

  it('never cross: a handle stops at the other one, and so does the native input', async () => {
    const lower = await mountPair({ name: 'p.bereik' })
    const seen = committedPairs(lower)
    drag(lower, 0, 5)
    expect(handle(lower, 0).value).toBe('3')
    const upper = await mountPair({ name: 'p.bereik' })
    committedPairs(upper, seen)
    drag(upper, 1, 0)
    expect(handle(upper, 1).value).toBe('1')
    expect(seen).toEqual([
      [3, 3],
      [1, 1],
    ])
  })

  it('stand where they were let go until the owner says otherwise', async () => {
    const element = await mountPair()
    drag(element, 0, 2)
    await element.updateComplete
    expect(element.renderRoot.textContent).toContain('15 – 20')
    // The owner answers with another pair: its word ends the draft.
    element.from = 0
    await element.updateComplete
    expect(element.renderRoot.textContent).toContain('5 – 20')
    expect(handle(element, 0).value).toBe('0')
  })

  it('say nothing to the host without a name — the filter bar case', async () => {
    const element = await mountPair()
    const local: unknown[] = []
    const host: unknown[] = []
    element.addEventListener('lintje-change', (event) =>
      local.push((event as CustomEvent).detail.value),
    )
    element.addEventListener('lintje-values-change', (event) =>
      host.push((event as CustomEvent).detail),
    )
    drag(element, 0, 0)
    expect(local).toEqual([[0, 3]])
    expect(host).toEqual([])
  })

  it('say their step and unit, the hint and the error, not the index', async () => {
    const element = await mountPair({ unit: 'min', hint: 'In minuten', error: 'Te kort' })
    expect(handle(element, 0).getAttribute('aria-valuetext')).toBe('10 min')
    expect(handle(element, 1).getAttribute('aria-valuetext')).toBe('20 min')
    const message = element.renderRoot.querySelector('.lintje-field__error')!
    for (const which of [0, 1] as const) {
      expect(handle(element, which).getAttribute('aria-describedby')).toBe(message.id)
      expect(handle(element, which).getAttribute('aria-invalid')).toBe('true')
    }
  })

  it('move the nearer handle to a press on the track when it is let go, and focus it', async () => {
    const element = await mountPair({ name: 'p.bereik' })
    const seen = committedPairs(element)
    const track = trackOf(element)
    tap(track, 0)
    expect(seen).toEqual([[0, 3]])
    expect(element.shadowRoot!.activeElement).toBe(handle(element, 0))
    tap(track, 490)
    expect(seen).toEqual([
      [0, 3],
      [0, 5],
    ])
    expect(element.shadowRoot!.activeElement).toBe(handle(element, 1))
    // A press on a thumb is the native input's own drag.
    tap(track, 100, handle(element, 0))
    expect(seen).toHaveLength(2)
  })

  it('change nothing on a press on the track until it is let go there', async () => {
    const element = await mountPair({ name: 'p.bereik' })
    const seen = committedPairs(element)
    const track = trackOf(element)
    pointer(track, 'pointerdown', 0)
    await element.updateComplete
    expect(seen).toEqual([])
    expect(handle(element, 0).value).toBe('1')
    expect(element.shadowRoot!.activeElement).toBe(handle(element, 0))
    pointer(track, 'pointerup', 0)
    track.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    expect(seen).toEqual([[0, 3]])
  })

  it.each(['pointerup outside', 'pointercancel'])(
    'change nothing when a press on the track ends in a %s',
    async (end) => {
      const element = await mountPair({ name: 'p.bereik' })
      const seen = committedPairs(element)
      const track = trackOf(element)
      pointer(track, 'pointerdown', 490)
      if (end === 'pointercancel') {
        pointer(track, 'pointercancel', 490)
        // A click after a cancel is not that press's: it changes nothing either.
        track.dispatchEvent(new MouseEvent('click', { bubbles: true }))
      } else {
        pointer(document.body, 'pointerup', 490)
        document.body.dispatchEvent(new MouseEvent('click', { bubbles: true }))
      }
      await element.updateComplete
      expect(seen).toEqual([])
      expect([handle(element, 0).value, handle(element, 1).value]).toEqual(['1', '3'])
      // The next press counts.
      tap(track, 490)
      expect(seen).toEqual([[1, 5]])
    },
  )

  it('part stacked handles by the side of the press, and raise the lower one at the end', async () => {
    const element = await mountPair({ name: 'p.bereik', from: 2, to: 2 })
    const seen = committedPairs(element)
    const track = trackOf(element)
    tap(track, 100)
    tap(track, 400)
    expect(seen).toEqual([
      [1, 2],
      [1, 4],
    ])
    element.from = 5
    element.to = 5
    await element.updateComplete
    expect(handle(element, 0).classList.contains('is-raised')).toBe(true)
  })
})

describe('in a grid', () => {
  it('takes the columns of its span, as every grid item does', async () => {
    const element = await mountPair({ span: 4 })
    expect(element.getAttribute('span')).toBe('4')
    expect(element.style.getPropertyValue('--lintje-span')).toBe('4')
  })
})

describe('a value that differs from its default', () => {
  it('colours the label and puts the dot before the chosen values', async () => {
    const element = await mountPair({ modified: true })
    const label = element.renderRoot.querySelector('.lintje-label.is-modified')
    expect(label?.textContent).toContain('Wachttijd')
    const dot = label?.querySelector('.lintje-label__dot')
    expect(dot?.textContent?.trim()).toBe('afwijkend van standaard')
    expect(dot?.nextElementSibling?.textContent).toBe('10 – 20')
  })

  it('draws no dot at rest', async () => {
    const element = await mountPair()
    expect(element.renderRoot.querySelector('.lintje-label.is-modified')).toBeNull()
    expect(element.renderRoot.querySelector('.lintje-label__dot')).toBeNull()
  })

  it('leaves both to the field that carries the label when its own is hidden', async () => {
    const element = await mountPair({ modified: true, hideLabel: true })
    expect(element.renderRoot.querySelector('.lintje-label__dot')).toBeNull()
    expect(element.renderRoot.querySelector('.lintje-range__values')?.textContent).toBe('10 – 20')
  })
})

describe('in a native form', () => {
  /** What each element last gave its form. */
  const posted = new Map<Element, FormData | null>()
  const prototype = HTMLElement.prototype as unknown as { attachInternals?: () => unknown }
  const original = prototype.attachInternals

  beforeEach(() => {
    posted.clear()
    prototype.attachInternals = function (this: Element) {
      return {
        form: null,
        setFormValue: (value: FormData | null) => posted.set(this, value),
        setValidity: () => {},
      }
    }
  })
  afterEach(() => {
    prototype.attachInternals = original
  })

  const entries = (element: Element) => [...(posted.get(element)?.entries() ?? [])]

  it('posts the step the single handle shows when it has no value, also a step as text', async () => {
    const element = await mount(null)
    expect(entries(element)).toEqual([['p.drempel', '5']])
    element.steps = ['laag', 'midden', 'hoog']
    await element.updateComplete
    expect(entries(element)).toEqual([['p.drempel', 'laag']])
    element.value = 'hoog'
    await element.updateComplete
    expect(entries(element)).toEqual([['p.drempel', 'hoog']])
  })

  it('has no value again after a reset, and posts the first of the steps it has then', async () => {
    const element = await mount(null)
    const seen = committed(element)
    element.steps = ['laag', 'midden', 'hoog']
    await element.updateComplete
    element.formResetCallback()
    await element.updateComplete
    // The host that keeps the value has null as well: nothing drifts, and nothing is told.
    expect(element.value).toBeNull()
    expect(seen).toEqual([])
    expect(entries(element)).toEqual([['p.drempel', 'laag']])
    expect(slider(element).value).toBe('0')
  })

  it('takes a first touch after a reset as the first time', async () => {
    const element = await mount(null)
    const seen = committed(element)
    pointer(slider(element), 'pointerup', 0)
    element.formResetCallback()
    await element.updateComplete
    pointer(slider(element), 'pointerup', 0)
    expect(seen).toEqual([5, 5])
  })

  it('posts both indexes of two handles, as before', async () => {
    const element = await mountPair({ name: 'p.bereik' })
    expect(entries(element)).toEqual([
      ['p.bereik', '1'],
      ['p.bereik', '3'],
    ])
  })
})

describe('lintje-range with a distribution', () => {
  const chart = (element: LintjeRange): SVGSVGElement | null =>
    element.renderRoot.querySelector('.lintje-range__distribution')
  const bars = (element: LintjeRange): SVGRectElement[] => [
    ...element.renderRoot.querySelectorAll<SVGRectElement>('.lintje-range__bar'),
  ]
  const figures = (element: LintjeRange): string[] =>
    [...element.renderRoot.querySelectorAll('.lintje-range__figure')].map(
      (text) => text.textContent ?? '',
    )
  const chosen = (element: LintjeRange): boolean[] =>
    bars(element).map((bar) => bar.classList.contains('is-selected'))

  it('draws one bar per stretch, across that stretch, with its figure', async () => {
    const element = await mountPair({ distribution: [2, 2, 3, 2, 3] })
    expect(bars(element).map((bar) => [bar.getAttribute('x'), bar.getAttribute('width')])).toEqual([
      ['0%', '20%'],
      ['20%', '20%'],
      ['40%', '20%'],
      ['60%', '20%'],
      ['80%', '20%'],
    ])
    expect(figures(element)).toEqual(['2', '2', '3', '2', '3'])
    const centres = [...element.renderRoot.querySelectorAll('.lintje-range__figure')].map((text) =>
      text.getAttribute('x'),
    )
    expect(centres).toEqual(['10%', '30%', '50%', '70%', '90%'])
  })

  it('makes the bars as high as their figures, the largest the full height', async () => {
    const element = await mountPair({ distribution: [100, 50, 1, 25, 0] })
    const heights = bars(element).map((bar) => Number(bar.getAttribute('height')))
    expect(heights).toEqual([24, 12, 2, 6])
    // Every bar stands on the same foot.
    const feet = bars(element).map(
      (bar) => Number(bar.getAttribute('y')) + Number(bar.getAttribute('height')),
    )
    expect(new Set(feet).size).toBe(1)
  })

  it('draws no bar for 0 but says its figure; null draws neither', async () => {
    const element = await mountPair({ distribution: [4, 0, null, 2, 1] })
    expect(bars(element)).toHaveLength(3)
    expect(figures(element)).toEqual(['4', '0', '2', '1'])
  })

  it('draws nothing with the wrong number of figures or without steps', async () => {
    const short = await mountPair({ distribution: [1, 2, 3] })
    expect(chart(short)).toBeNull()
    const long = await mountPair({ distribution: [1, 2, 3, 4, 5, 6] })
    expect(chart(long)).toBeNull()
    const bare = await mountPair({ steps: undefined, distribution: [1] })
    expect(chart(bare)).toBeNull()
  })

  it('takes nothing amiss when every figure is 0 or null', async () => {
    const element = await mountPair({ distribution: [0, null, 0, 0, null] })
    expect(bars(element)).toHaveLength(0)
    expect(figures(element)).toEqual(['0', '0', '0'])
  })

  it('colours the stretches between the two handles, and follows them', async () => {
    const element = await mountPair({ distribution: [1, 1, 1, 1, 1] })
    expect(chosen(element)).toEqual([false, true, true, false, false])
    // While a handle is dragged the bars follow, as the fill does.
    hold(element, 1, 4)
    await element.updateComplete
    expect(chosen(element)).toEqual([false, true, true, true, false])
    element.from = 2
    element.to = 2
    await element.updateComplete
    expect(chosen(element)).toEqual([false, false, false, false, false])
  })

  it('with one handle, colours the stretches up to the handle', async () => {
    const element = await mount(20)
    element.distribution = [1, 1, 1, 1, 1]
    await element.updateComplete
    expect(chosen(element)).toEqual([true, true, true, false, false])
    element.value = null
    await element.updateComplete
    expect(chosen(element)).toEqual([false, false, false, false, false])
  })

  it('keeps the same height whatever the handles do', async () => {
    const element = await mountPair({ distribution: [3, 1, 2, 5, 4] })
    const height = chart(element)!.getAttribute('height')
    element.from = 0
    element.to = 5
    await element.updateComplete
    expect(chart(element)!.getAttribute('height')).toBe(height)
  })

  it('says the figures in words, once, from the steps', async () => {
    const element = await mountPair({ distribution: [1200, 0, null, 2, 3] })
    const svg = chart(element)!
    expect(svg.getAttribute('role')).toBe('img')
    // A short name, the figures as its description: nothing is said twice.
    expect(svg.getAttribute('aria-label')).toBe('Verdeling')
    expect(svg.querySelector('desc')?.textContent).toBe(
      '5 – 10: 1.200; 10 – 15: 0; 15 – 20: onbekend; 20 – 25: 2; 25 – 30: 3',
    )
    const drawn = [...svg.querySelectorAll('.lintje-range__figure')]
    expect(drawn.every((figure) => figure.getAttribute('aria-hidden') === 'true')).toBe(true)
  })

  it('names what is counted, with the unit behind each stretch', async () => {
    const element = await mountPair({
      distribution: [1, 2, 3, 4, 5],
      distributionLabel: 'Aantal loketten',
      unit: 'min',
    })
    expect(chart(element)!.getAttribute('aria-label')).toBe('Aantal loketten')
    expect(chart(element)!.querySelector('desc')?.textContent).toBe(
      '5 – 10 min: 1; 10 – 15 min: 2; 15 – 20 min: 3; 20 – 25 min: 4; 25 – 30 min: 5',
    )
  })

  it('leaves the figures out when they do not fit their stretch', async () => {
    const element = await mountPair({ distribution: [12000, 1, 1, 1, 1] })
    element.trackWidth = 100
    await element.updateComplete
    expect(figures(element)).toEqual([])
    expect(bars(element)).toHaveLength(5)
  })
})
