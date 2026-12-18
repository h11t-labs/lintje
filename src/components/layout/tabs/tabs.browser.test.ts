/** The tabs in a browser: "Meer" for what does not fit, and the scroll shadows on a phone. */
import { afterEach, describe, expect, it } from 'vitest'
import { page, userEvent } from 'vitest/browser'
import { frames } from '../../../core/test-frames'
import './tabs'
import type { LintjeTabs, TabItem } from './tabs'
import type { LintjeMenuButton, MenuItem } from '../../actions/menu-button/menu-button'

const MANY: TabItem[] = [
  { value: 'overzicht', label: 'Overzicht' },
  { value: 'aanvragen', label: 'Aanvragen', count: 12 },
  { value: 'documenten', label: 'Documenten' },
  { value: 'berichten', label: 'Berichten' },
  { value: 'instellingen', label: 'Instellingen' },
  { value: 'geschiedenis', label: 'Geschiedenis' },
]

async function mount(tabs: TabItem[], variant: 'line' | 'panel' = 'line'): Promise<LintjeTabs> {
  const element = Object.assign(document.createElement('lintje-tabs'), {
    tabs,
    variant,
    label: 'Onderdelen',
  })
  document.body.append(element)
  await element.updateComplete
  return element
}

async function phone(): Promise<void> {
  await page.viewport(390, 844)
  // WebKit resizes the frame after `viewport()` resolves.
  await expect.poll(() => window.innerWidth).toBe(390)
}

const list = (element: LintjeTabs): HTMLElement =>
  element.shadowRoot!.querySelector<HTMLElement>('.lintje-tabs__list')!
const edges = (element: LintjeTabs): string =>
  ['is-scroll-start', 'is-scroll-end']
    .filter((name) => list(element).classList.contains(name))
    .join(' ')

const tab = (element: LintjeTabs, index: number): HTMLElement =>
  element.shadowRoot!.querySelector<HTMLElement>(`#tab-${index}`)!
const more = (element: LintjeTabs): LintjeMenuButton =>
  element.shadowRoot!.querySelector<LintjeMenuButton>('.lintje-tabs__more')!
/** The labels in "Meer", which are the tabs that are out of the row. */
const folded = (element: LintjeTabs): string[] => {
  const rows = more(element).items.map((item) => (item as MenuItem).label)
  const gone = MANY.filter((_, index) => tab(element, index)?.inert).map((item) => item.label)
  expect(gone).toEqual(rows)
  return rows
}

/** Mounts with a host that answers, in `width` px. */
async function mountIn(width: number, value?: string): Promise<LintjeTabs> {
  const element = await mount(MANY)
  element.style.width = `${width}px`
  element.value = value
  element.addEventListener('lintje-tab-change', (event) => {
    element.value = (event as CustomEvent<{ value: string }>).detail.value
  })
  await expect.poll(() => folded(element).length).toBeGreaterThan(1)
  return element
}

// WebKit keeps the media queries of a sheet that no connected element adopts as they were, so
// every resize happens with the element in place.
afterEach(async () => {
  await page.viewport(1440, 900)
  await expect.poll(() => window.innerWidth).toBe(1440)
  document.body.replaceChildren()
})

describe('lintje-tabs "Meer"', () => {
  it('keeps one line and puts the last tabs in the menu, and takes them back with room', async () => {
    const element = await mountIn(480)
    expect(folded(element).at(-1)).toBe('Geschiedenis')
    expect(tab(element, 0).inert).toBe(false)
    const row = element.getBoundingClientRect()
    const button = more(element).getBoundingClientRect()
    expect(button.right).toBeLessThanOrEqual(row.right)
    expect(button.bottom).toBe(row.top + list(element).offsetHeight)
    expect(list(element).offsetHeight).toBe(48)

    element.style.width = '1200px'
    await expect.poll(() => folded(element)).toEqual([])
    expect(more(element).inert).toBe(true)
    expect(getComputedStyle(more(element)).visibility).toBe('hidden')
  })

  it('follows a parent as wide as its content, both ways', async () => {
    const outer = document.createElement('div')
    outer.style.cssText = 'display: flex; width: 1200px'
    document.body.append(outer)
    const element = await mount(MANY)
    outer.append(element)
    await expect.poll(() => folded(element)).toEqual([])
    outer.style.width = '480px'
    await expect.poll(() => folded(element).length).toBeGreaterThan(1)
    outer.style.width = '1200px'
    await expect.poll(() => folded(element)).toEqual([])
  })

  it('does not push a grid cell wider than its room', async () => {
    const outer = document.createElement('div')
    outer.style.cssText = 'display: grid; width: 1200px'
    outer.innerHTML = '<div></div>'
    document.body.append(outer)
    const element = await mount(MANY)
    outer.firstElementChild!.append(element)
    outer.style.width = '480px'
    await expect.poll(() => folded(element).length).toBeGreaterThan(1)
    await expect.poll(() => element.getBoundingClientRect().width).toBe(480)
  })

  it('never turns back and forth, at any width', async () => {
    const element = await mountIn(480)
    for (let width = 200; width <= 900; width += 7.3) {
      element.style.width = `${width}px`
      element.requestUpdate()
      await element.updateComplete
      const first = folded(element)
      element.requestUpdate()
      await element.updateComplete
      expect(folded(element)).toEqual(first)
      const tops = MANY.map((_, index) => tab(element, index))
        .filter((item) => !item.inert)
        .map((item) => item.getBoundingClientRect().top)
      expect(new Set(tops).size, `one line at ${width}px`).toBe(1)
    }
  })

  it('keeps the row as it is for a tab chosen in the menu, and names the button after it', async () => {
    const element = await mountIn(480, 'overzicht')
    const heard: string[] = []
    for (const name of ['lintje-action', 'lintje-tab-change'])
      element.addEventListener(name, () => heard.push(name))
    const before = folded(element)
    const place = (index: number): number => tab(element, index).getBoundingClientRect().left
    const places = MANY.map((_, index) => place(index))
    const trigger = more(element).shadowRoot!.querySelector('button')!
    const label = (): string => trigger.querySelector('.lintje-button__label')!.textContent
    expect(label()).toBe('Meer')
    await userEvent.click(trigger)
    await userEvent.keyboard('{End}{Enter}')
    await expect.poll(() => element.value).toBe('geschiedenis')
    await expect.poll(label).toBe('Geschiedenis')
    expect(heard).toEqual(['lintje-tab-change'])
    expect(trigger.getAttribute('aria-label')).toBe('Meer tabs, gekozen: Geschiedenis')
    expect(more(element).shadowRoot!.activeElement).toBe(trigger)
    expect(folded(element)).toEqual(before)
    const shown = MANY.map((_, index) => index).filter((index) => !tab(element, index).inert)
    expect(shown.map(place)).toEqual(shown.map((index) => places[index]))
    const checked = more(element).items.filter((item) => (item as MenuItem).checked)
    expect(checked.map((item) => (item as MenuItem).label)).toEqual(['Geschiedenis'])
    const row = more(element).shadowRoot!.querySelector('[aria-checked="true"]')!
    expect(row.getAttribute('role')).toBe('menuitemradio')

    element.value = 'overzicht'
    await expect.poll(label).toBe('Meer')
    expect(trigger.getAttribute('aria-label')).toBe('Meer tabs')
    expect(
      more(element).items.some(
        (item) => 'checked' in (item as object) && (item as MenuItem).checked !== undefined,
      ),
    ).toBe(false)
  })

  it('folds the same tabs whichever is chosen, with the whole name on the button', async () => {
    const element = await mountIn(480)
    for (let width = 260; width <= 800; width += 23.7) {
      element.style.width = `${width}px`
      const outcomes = new Set<string>()
      for (const { value } of MANY) {
        element.value = value
        await element.updateComplete
        await more(element).updateComplete
        element.requestUpdate()
        await element.updateComplete
        outcomes.add(folded(element).join())
        const label = more(element).shadowRoot!.querySelector('.lintje-button__label')!
        expect(label.scrollWidth, `${value} at ${width}px`).toBeLessThanOrEqual(label.clientWidth)
        if (!more(element).inert)
          expect(more(element).getBoundingClientRect().right).toBeLessThanOrEqual(
            element.getBoundingClientRect().right,
          )
      }
      expect(outcomes.size, `at ${width}px`).toBe(1)
    }
  })

  it('reaches the row at its first tab while the chosen one is in the menu', async () => {
    const element = await mountIn(480, 'geschiedenis')
    const stops = (): number[] =>
      MANY.map((_, index) => index).filter(
        (index) => !tab(element, index).inert && tab(element, index).tabIndex === 0,
      )
    expect(stops()).toEqual([0])
    element.style.width = '1200px'
    await expect.poll(stops).toEqual([5])
    expect(more(element).inert).toBe(true)
  })

  it('navigates once for a link in the menu', async () => {
    const element = await mount(MANY.map((item) => ({ ...item, href: `#${item.value}` })))
    element.style.width = '480px'
    await expect.poll(() => folded(element).length).toBeGreaterThan(1)
    const heard: string[] = []
    for (const name of ['lintje-action', 'lintje-tab-change', 'lintje-navigate'])
      element.addEventListener(name, (event) => {
        event.preventDefault()
        heard.push(name)
      })
    await userEvent.click(more(element).shadowRoot!.querySelector('button')!)
    await userEvent.keyboard('{End}{Enter}')
    await expect.poll(() => heard).toEqual(['lintje-tab-change', 'lintje-navigate'])

    element.value = 'geschiedenis'
    await element.updateComplete
    await more(element).updateComplete
    const current = more(element).shadowRoot!.querySelectorAll('[aria-current]')
    expect([...current].map((row) => row.getAttribute('href'))).toEqual(['#geschiedenis'])
  })

  it('walks the tabs in the row with the arrows, and passes the folded ones', async () => {
    const element = await mountIn(480, 'overzicht')
    const lastShown = MANY.findIndex((_, index) => tab(element, index).inert) - 1
    tab(element, 0).focus()
    await userEvent.keyboard('{ArrowLeft}')
    await expect.poll(() => element.value).toBe(MANY[lastShown]!.value)
    expect(element.shadowRoot!.activeElement).toBe(tab(element, lastShown))
    await userEvent.keyboard('{ArrowRight}')
    await expect.poll(() => element.value).toBe('overzicht')
  })

  it('leaves the large tabs of a panel alone', async () => {
    const element = await mount(MANY, 'panel')
    element.style.width = '320px'
    await element.updateComplete
    expect(element.shadowRoot!.querySelector('.lintje-tabs__more')).toBeNull()
    expect(MANY.some((_, index) => tab(element, index).inert)).toBe(false)
  })
})

describe('lintje-tabs scroll shadows', () => {
  it('draws no shadow on a wide screen', async () => {
    const element = await mount(MANY)
    element.style.width = '320px'
    await expect.poll(() => folded(element).length).toBeGreaterThan(0)
    expect(list(element).scrollWidth).toBe(list(element).clientWidth)
    expect(edges(element)).toBe('')
  })

  it('shades the side with more tabs behind it as the row scrolls on a phone', async () => {
    const element = await mount(MANY)
    await phone()
    const row = list(element)
    await expect.poll(() => row.scrollWidth > row.clientWidth).toBe(true)
    await expect.poll(() => edges(element)).toBe('is-scroll-end')
    expect(getComputedStyle(row).boxShadow).not.toBe('none')

    row.scrollLeft = 40
    await expect.poll(() => edges(element)).toBe('is-scroll-start is-scroll-end')

    row.scrollLeft = row.scrollWidth
    await expect.poll(() => edges(element)).toBe('is-scroll-start')
    expect(getComputedStyle(row).boxShadow).not.toBe('none')

    row.scrollLeft = 0
    await expect.poll(() => edges(element)).toBe('is-scroll-end')
  })

  it('scrolls the chosen tab into sight', async () => {
    const element = await mount(MANY)
    await phone()
    element.value = 'geschiedenis'
    await element.updateComplete
    const row = list(element).getBoundingClientRect()
    const tab = element.shadowRoot!.querySelector('#tab-5')!.getBoundingClientRect()
    expect(tab.right).toBeLessThanOrEqual(row.right + 1)
    await expect.poll(() => edges(element)).toBe('is-scroll-start')
  })
})

describe('lintje-tabs whose words grow after the first draw, as when the font arrives', () => {
  const grow = (element: LintjeTabs): void =>
    element.style.setProperty('--text-ui', '400 1.375rem/1.4 sans-serif')
  /** How far the chosen tab stands out of the list, at either side. */
  const out = (element: LintjeTabs): number => {
    const box = list(element).getBoundingClientRect()
    const chosen = element
      .shadowRoot!.querySelector('.lintje-tabs__tab.is-selected')!
      .getBoundingClientRect()
    return Math.max(0, box.left - chosen.left, chosen.right - box.right)
  }
  const mountChosen = async (): Promise<LintjeTabs> => {
    const element = await mount(MANY)
    await phone()
    element.style.width = '320px'
    element.value = 'berichten'
    await element.updateComplete
    await expect.poll(() => list(element).scrollLeft).toBeGreaterThan(0)
    await expect.poll(() => out(element)).toBeLessThanOrEqual(1)
    return element
  }

  it('keeps the chosen tab in sight', async () => {
    const element = await mountChosen()
    const before = list(element).scrollWidth
    grow(element)
    expect(list(element).scrollWidth).toBeGreaterThan(before)
    await expect.poll(() => out(element)).toBeLessThanOrEqual(1)
  })

  it('keeps it in sight after a move in the page', async () => {
    const element = await mountChosen()
    const place = document.createElement('div')
    document.body.append(place)
    place.append(element)
    await expect.poll(() => out(element)).toBeLessThanOrEqual(1)
  })

  it('leaves the row where the reader scrolled it', async () => {
    const element = await mountChosen()
    list(element).scrollLeft = 0
    await frames(2)
    grow(element)
    await frames(4)
    expect(list(element).scrollLeft).toBe(0)
    expect(out(element)).toBeGreaterThan(1)
  })
})

describe('lintje-tabs moved in the page', () => {
  /** Counts the observers that watch something, to see a move leaves one, not two. */
  function countObservers(): { live: () => number; restore: () => void } {
    const Original = window.ResizeObserver
    let live = 0
    window.ResizeObserver = class extends Original {
      #watching = 0
      override observe(target: Element, options?: ResizeObserverOptions): void {
        this.#watching++
        live++
        super.observe(target, options)
      }
      override disconnect(): void {
        live -= this.#watching
        this.#watching = 0
        super.disconnect()
      }
    }
    return { live: () => live, restore: () => (window.ResizeObserver = Original) }
  }

  it('follows the width of its new parent, with no observer left behind after two moves', async () => {
    const observers = countObservers()
    try {
      const wide = document.createElement('div')
      const narrow = document.createElement('div')
      wide.style.width = narrow.style.width = '2000px'
      document.body.append(wide, narrow)
      const element = Object.assign(document.createElement('lintje-tabs'), {
        tabs: MANY,
        label: 'Onderdelen',
      })
      wide.append(element)
      await element.updateComplete
      await phone()
      await expect.poll(() => edges(element)).toBe('')
      const watched = observers.live()

      narrow.append(element)
      wide.append(element)
      narrow.append(element)
      expect(observers.live()).toBe(watched)
      narrow.style.width = '200px'
      await expect.poll(() => edges(element)).toBe('is-scroll-end')
    } finally {
      observers.restore()
    }
  })
})

describe('lintje-tabs of links only', () => {
  const PAGES: TabItem[] = [
    { value: 'transcript', label: 'Transcript', href: '?tab=transcript' },
    { value: 'samenvatting', label: 'Samenvatting', href: '?tab=samenvatting' },
  ]

  it('takes no room under the row without content, and shows content the host adds later', async () => {
    const element = await mount(PAGES)
    await expect
      .poll(() => element.getBoundingClientRect().height)
      .toBe(list(element).getBoundingClientRect().height)

    await new Promise((resolve) => setTimeout(resolve))
    element.insertAdjacentHTML('beforeend', '<p slot="transcript">Het transcript.</p>')
    const content = element.querySelector('p')!
    await expect.poll(() => content.getBoundingClientRect().height).toBeGreaterThan(0)
    expect(element.getBoundingClientRect().bottom).toBeGreaterThanOrEqual(
      content.getBoundingClientRect().bottom,
    )
  })
})

describe('lintje-tabs panel labels', () => {
  it('stands every label at the same height, with a count or without', async () => {
    const element = await mount(
      [
        { value: 'a', label: 'Overzicht' },
        { value: 'b', label: 'Aanvragen', count: 12 },
        { value: 'c', label: 'Documenten', count: null },
      ],
      'panel',
    )
    const tops = [...element.shadowRoot!.querySelectorAll('.lintje-tabs__label')].map(
      (label) => label.getBoundingClientRect().top,
    )
    expect(new Set(tops).size).toBe(1)
    element.remove()
  })
})
