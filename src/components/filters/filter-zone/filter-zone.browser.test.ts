/**
 * The filter zone and the focus: the row is drawn with another template open and closed, and a
 * reset leaves with its count, so where the focus goes needs a real browser. And pinning, which
 * changes the height of the page.
 */
import { afterEach, describe, expect, it } from 'vitest'
import { page } from 'vitest/browser'
import { deepActiveElement } from '../../../core/focus'
import './filter-zone'
import type { LintjeFilterZone } from './filter-zone'
import { frames } from '../../../core/test-frames'

/** A zone whose owner answers every request, as the filter bar does. */
async function mount(open: boolean, modified = 0): Promise<LintjeFilterZone> {
  const element = document.createElement('lintje-filter-zone') as LintjeFilterZone
  element.total = 4
  element.open = open
  element.modified = modified
  element.sentence = [{ text: 'Je ziet: alles', emphasis: false }]
  element.innerHTML = '<input aria-label="Periode" />'
  element.addEventListener('lintje-zone-open-change', (event) => {
    element.open = (event as CustomEvent<{ open: boolean }>).detail.open
  })
  element.addEventListener('lintje-filters-reset', () => {
    element.modified = 0
  })
  document.body.append(element)
  await element.updateComplete
  return element
}

const toggle = (element: LintjeFilterZone): HTMLButtonElement =>
  element.shadowRoot!.querySelector<HTMLButtonElement>('.lintje-filter-toggle')!

afterEach(() => {
  document.body.replaceChildren()
  document.body.style.height = ''
  window.scrollTo(0, 0)
})

describe('the focus in the filter zone', () => {
  it('stays on the toggle when it opens and closes the zone', async () => {
    const element = await mount(false)
    toggle(element).focus()
    toggle(element).click()
    await frames()
    expect(deepActiveElement()).toBe(toggle(element))
    expect(toggle(element).getAttribute('aria-expanded')).toBe('true')
    toggle(element).click()
    await frames()
    expect(deepActiveElement()).toBe(toggle(element))
    expect(toggle(element).getAttribute('aria-expanded')).toBe('false')
  })

  it('goes from "Standaard herstellen" to the toggle when the reset leaves', async () => {
    const element = await mount(true, 2)
    const reset = element.shadowRoot!.querySelector<HTMLButtonElement>('.lintje-filter-bar__reset')!
    reset.focus()
    reset.click()
    await frames()
    expect(element.shadowRoot!.querySelector('.lintje-filter-bar__reset')).toBeNull()
    expect(deepActiveElement()).toBe(toggle(element))
  })

  it('keeps the controls open while the page scrolls under a focused control', async () => {
    document.body.style.height = '4000px'
    const element = await mount(true)
    const asked: boolean[] = []
    element.addEventListener('lintje-zone-open-change', (event) =>
      asked.push((event as CustomEvent<{ open: boolean }>).detail.open),
    )
    element.querySelector('input')!.focus()
    window.scrollTo(0, 200)
    await frames()
    expect(asked).toEqual([])

    toggle(element).focus()
    window.scrollTo(0, 400)
    await frames()
    expect(asked).toEqual([false])
  })
})

describe('the zone on a page without a shell', () => {
  afterEach(() => page.viewport(1440, 900))

  // A phone has a sticking rule of its own.
  for (const width of [1280, 390]) {
    it(`sticks to the top of the window at ${width} px`, async () => {
      await page.viewport(width, 800)
      const above = document.createElement('div')
      above.style.height = '100px'
      document.body.append(above)
      document.body.style.height = '4000px'
      const element = await mount(false)
      element.stick = 'fixed'
      element.addEventListener('lintje-zone-scrolled-change', (event) => {
        element.scrolled = (event as CustomEvent<{ scrolled: boolean }>).detail.scrolled
      })
      await frames()
      window.scrollTo(0, 50)
      await frames()
      expect(element.scrolled).toBe(false)
      window.scrollTo(0, 400)
      const bar = element.shadowRoot!.querySelector('.lintje-filter-bar')!
      await expect.poll(() => Math.round(bar.getBoundingClientRect().top)).toBe(0)
    })
  }
})

describe('pinning the zone', () => {
  /** A pinned zone as the filter bar owns it, `gap` px below the top, on a page `extra` px
   *  taller than the window; the reader works in the open controls, so they stay open. */
  async function pinnable(gap: number, extra: number): Promise<boolean[]> {
    const above = document.createElement('div')
    above.style.height = `${gap}px`
    document.body.append(above)
    const element = await mount(true)
    element.stick = 'fixed'
    const reports: boolean[] = []
    element.addEventListener('lintje-zone-scrolled-change', (event) => {
      reports.push((event as CustomEvent<{ scrolled: boolean }>).detail.scrolled)
      element.scrolled = (event as CustomEvent<{ scrolled: boolean }>).detail.scrolled
    })
    const below = document.createElement('div')
    document.body.append(below)
    await frames()
    below.style.height = `${window.innerHeight + extra - below.getBoundingClientRect().top}px`
    element.querySelector('input')!.focus()
    await frames()
    reports.length = 0
    window.scrollTo(0, extra)
    for (let i = 0; i < 6; i++) await frames()
    return reports
  }

  afterEach(() => {
    document.body.style.margin = ''
  })

  it('stays in the page where pinning would take the page back above the threshold', async () => {
    document.body.style.margin = '0'
    const reports = await pinnable(200, 200)
    // Pinned, the open zone would leave 48 px of its height: the page could scroll only to 110.
    expect(reports).not.toContain(true)
    expect(window.scrollY).toBe(200)
  })

  it('pins on a page that keeps the reader past the threshold', async () => {
    document.body.style.margin = '0'
    const reports = await pinnable(200, 2000)
    expect(reports).toEqual([true])
  })
})

describe('the closed bar on a narrow host', () => {
  afterEach(async () => {
    await page.viewport(1440, 900)
  })

  // The reset wraps under the sentence, so the bar is taller than `--h-contextbar`.
  it('reports its two lines, and its placeholder keeps them when it pins', async () => {
    await page.viewport(800, 900)
    await expect.poll(() => window.innerWidth).toBe(800)
    const element = await mount(false, 2)
    const heights: number[] = []
    element.addEventListener('lintje-zone-bar-height', (event) =>
      heights.push((event as CustomEvent<{ height: number }>).detail.height),
    )
    element.stick = 'fixed'
    element.scrolled = true
    await element.updateComplete
    await frames(2)
    const bar = element.shadowRoot!.querySelector<HTMLElement>('.lintje-filter-bar')!
    const placeholder = element.shadowRoot!.querySelector<HTMLElement>(
      '.lintje-filter-bar__placeholder',
    )!
    const height = bar.getBoundingClientRect().height
    expect(height).toBeGreaterThan(60)
    expect(heights.at(-1)).toBeCloseTo(height, 0)
    expect(placeholder.getBoundingClientRect().height).toBeCloseTo(height, 0)
  })
})

describe('a zone moved in the page', () => {
  /** Moves the zone from one parent to another and back: each move disconnects and reconnects. */
  async function moveTwice(element: LintjeFilterZone): Promise<void> {
    const first = document.createElement('div')
    const second = document.createElement('div')
    element.before(first, second)
    second.append(element)
    first.append(element)
    await element.updateComplete
    await frames()
  }

  it('sticks again, reporting each crossing once', async () => {
    document.body.style.height = '4000px'
    const above = document.createElement('div')
    above.style.height = '300px'
    document.body.append(above)
    const element = await mount(false)
    const reports: boolean[] = []
    element.addEventListener('lintje-zone-scrolled-change', (event) => {
      reports.push((event as CustomEvent<{ scrolled: boolean }>).detail.scrolled)
      element.scrolled = (event as CustomEvent<{ scrolled: boolean }>).detail.scrolled
    })
    await moveTwice(element)
    reports.length = 0
    window.scrollTo(0, 1000)
    await expect.poll(() => reports).toEqual([true])
    window.scrollTo(0, 0)
    await expect.poll(() => reports).toEqual([true, false])
  })

  it('stands open, popovers unclipped, when it moves while still opening', async () => {
    const element = await mount(true)
    // Mid-opening, as the timer of a height transition leaves it; reduced motion has none.
    ;(element as unknown as { settled: boolean }).settled = false
    await element.updateComplete
    const bar = (): Element => element.shadowRoot!.querySelector('.lintje-filter-bar')!
    expect(bar().classList.contains('is-settled')).toBe(false)
    await moveTwice(element)
    await expect.poll(() => bar().classList.contains('is-settled')).toBe(true)
  })

  it('closes its open controls once as the page scrolls on', async () => {
    document.body.style.height = '4000px'
    const element = await mount(true)
    await moveTwice(element)
    const asked: boolean[] = []
    element.addEventListener('lintje-zone-open-change', (event) =>
      asked.push((event as CustomEvent<{ open: boolean }>).detail.open),
    )
    window.scrollTo(0, 200)
    await expect.poll(() => asked).toEqual([false])
    await frames()
    expect(asked).toEqual([false])
  })
})

describe('a report that arrives late', () => {
  // The observer's first entry is taken before the page jumps and delivered after it; Chromium
  // then need not report again, so the zone reads where its sentinel stands when it hears.
  it('pins after a jump past the line, though the entry says the sentinel was in sight', async () => {
    const Original = window.IntersectionObserver
    const heard: IntersectionObserverCallback[] = []
    window.IntersectionObserver = class extends Original {
      constructor(callback: IntersectionObserverCallback, options?: IntersectionObserverInit) {
        super(() => {}, options)
        heard.push(callback)
      }
    }
    try {
      document.body.style.height = '4000px'
      const above = document.createElement('div')
      above.style.height = '300px'
      document.body.append(above)
      const element = await mount(false)
      const reports: boolean[] = []
      element.addEventListener('lintje-zone-scrolled-change', (event) =>
        reports.push((event as CustomEvent<{ scrolled: boolean }>).detail.scrolled),
      )
      expect(heard.length).toBeGreaterThan(0)
      window.scrollTo(0, 1000)
      const stale = { isIntersecting: true } as IntersectionObserverEntry
      heard.at(-1)!([stale], {} as IntersectionObserver)
      expect(reports).toEqual([true])
    } finally {
      window.IntersectionObserver = Original
    }
  })
})
