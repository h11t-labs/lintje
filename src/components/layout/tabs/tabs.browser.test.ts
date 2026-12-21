/** The tabs in a browser: "Meer" for what does not fit, and the scroll shadows on a phone. */
import { afterEach, describe, expect, it } from 'vitest'
import { page, userEvent } from 'vitest/browser'
import { frames } from '../../../core/test-frames'
import './tabs'
import type { LintjeTabs, TabItem } from './tabs'
import type { LintjeMenuButton, MenuItem } from '../../actions/menu-button/menu-button'
import type { LintjeTooltip } from '../../overlays/tooltip/tooltip'

const MANY: TabItem[] = [
  { value: 'overzicht', label: 'Overzicht' },
  { value: 'aanvragen', label: 'Aanvragen', count: 12 },
  { value: 'documenten', label: 'Documenten' },
  { value: 'berichten', label: 'Berichten' },
  { value: 'instellingen', label: 'Instellingen' },
  { value: 'geschiedenis', label: 'Geschiedenis' },
]
/** Drawn by Lintje itself, so no test waits for a file. */
const WITH_ICONS: TabItem[] = MANY.map((item) => ({ ...item, icon: 'functioneel-vinkje' }))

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
async function mountIn(width: number, value?: string, tabs = MANY): Promise<LintjeTabs> {
  const element = await mount(tabs)
  element.style.width = `${width}px`
  element.value = value
  element.addEventListener('lintje-tab-change', (event) => {
    element.value = (event as CustomEvent<{ value: string }>).detail.value
  })
  await expect.poll(() => list(element).parentElement!.classList.contains('is-short')).toBe(true)
  return element
}

/** The name above the content, where it shows. */
const named = (element: LintjeTabs): string[] =>
  [...element.shadowRoot!.querySelectorAll<HTMLElement>('.lintje-tabs__name')]
    .filter((name) => name.getClientRects().length > 0)
    .map((name) => name.textContent)
/** The tabs in the row that show their word. */
const words = (element: LintjeTabs): string[] =>
  MANY.filter((_, index) => {
    const label = tab(element, index).querySelector('.lintje-tabs__label')!
    return !tab(element, index).inert && label.getBoundingClientRect().width > 1
  }).map((item) => item.label)

// WebKit keeps the media queries of a sheet that no connected element adopts as they were, so
// every resize happens with the element in place.
afterEach(async () => {
  await page.viewport(1440, 900)
  await expect.poll(() => window.innerWidth).toBe(1440)
  document.body.replaceChildren()
})

const PAIR: TabItem[] = [
  { value: 'a', label: 'Aanvragen in behandeling' },
  { value: 'b', label: 'Bezwaar en beroep' },
]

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

  it('settles in a parent as wide as its content, frame after frame', async () => {
    const outer = document.createElement('div')
    outer.style.cssText = 'display: flex; width: 1200px'
    document.body.append(outer)
    const element = await mount(MANY)
    outer.append(element)
    const seenNow = (): string =>
      [...element.shadowRoot!.querySelectorAll<HTMLElement>('.lintje-tabs__tab')]
        .map((item) => `${item.inert} ${item.classList.contains('is-bare')}`)
        .join()
    for (const tabs of [MANY, WITH_ICONS, PAIR]) {
      element.tabs = tabs
      for (const width of [700, 560, 480, 385, 330, 290]) {
        outer.style.width = `${width}px`
        await frames(4)
        const seen = new Set<string>()
        for (let frame = 0; frame < 6; frame += 1) {
          seen.add(seenNow())
          await frames(1)
        }
        expect([...seen], `${width}px`).toHaveLength(1)
      }
    }
  })

  it('keeps two tabs on one line too', async () => {
    const element = await mountIn(290, 'a', PAIR)
    expect(more(element).items.map((item) => (item as MenuItem).label)).toEqual([PAIR[1]!.label])
    expect(list(element).getBoundingClientRect().height).toBeLessThan(60)
    element.style.width = '600px'
    await expect.poll(() => more(element).items).toEqual([])
    // A second tab no wider than "Meer" gains nothing there.
    element.tabs = [PAIR[0]!, { value: 'b', label: 'Bij' }]
    element.style.width = '230px'
    await frames(4)
    expect(more(element).items).toEqual([])
  })

  it('shuts an open menu whose rows change, with the focus on "Meer"', async () => {
    const element = await mountIn(400, 'overzicht')
    const menu = more(element)
    menu.focus()
    const trigger = menu.shadowRoot!.activeElement
    await userEvent.keyboard('{Enter}')
    await expect
      .poll(() => menu.shadowRoot!.activeElement?.getAttribute('role'))
      .toMatch(/^menuitem/)
    await userEvent.keyboard('{End}')
    const before = menu.items.length
    element.style.width = '560px'
    await expect.poll(() => menu.items.length).toBeLessThan(before)
    expect(menu.items.length).toBeGreaterThan(0)
    expect(menu.open).toBe(false)
    expect(trigger).not.toBeNull()
    expect(menu.shadowRoot!.activeElement).toBe(trigger)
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

  it('keeps the row and the name of "Meer" for a tab chosen in the menu, and names its content', async () => {
    const element = await mountIn(480, 'overzicht')
    const heard: string[] = []
    for (const name of ['lintje-action', 'lintje-tab-change'])
      element.addEventListener(name, () => heard.push(name))
    const before = folded(element)
    const place = (index: number): number => tab(element, index).getBoundingClientRect().left
    const places = MANY.map((_, index) => place(index))
    const trigger = more(element).shadowRoot!.querySelector('button')!
    const label = (): string => trigger.querySelector('.lintje-button__label')!.textContent
    const wide = more(element).getBoundingClientRect().left
    expect(named(element)).toEqual([])
    await userEvent.click(trigger)
    await userEvent.keyboard('{End}{Enter}')
    await expect.poll(() => element.value).toBe('geschiedenis')
    await expect.poll(() => named(element)).toEqual(['Geschiedenis'])
    expect(label()).toBe('Meer')
    expect(more(element).classList.contains('is-selected')).toBe(true)
    expect(more(element).getBoundingClientRect().left).toBe(wide)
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
    await expect.poll(() => named(element)).toEqual([])
    expect(more(element).classList.contains('is-selected')).toBe(false)
    expect(trigger.getAttribute('aria-label')).toBe('Meer tabs')
    expect(
      more(element).items.some(
        (item) => 'checked' in (item as object) && (item as MenuItem).checked !== undefined,
      ),
    ).toBe(false)
  })

  it.each([
    ['words', MANY],
    ['icons', WITH_ICONS],
  ])('folds the same tabs whichever is chosen, on one line: %s', async (_, items) => {
    const element = await mountIn(480, undefined, items)
    for (let width = 260; width <= 900; width += 23.7) {
      element.style.width = `${width}px`
      const outcomes = new Set<string>()
      for (const { value } of MANY) {
        element.value = value
        await element.updateComplete
        await more(element).updateComplete
        element.requestUpdate()
        await element.updateComplete
        outcomes.add(folded(element).join())
        expect(list(element).offsetHeight, `${value} at ${width}px`).toBe(48)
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

describe('lintje-tabs with icons', () => {
  const icons = (element: LintjeTabs): number =>
    element.shadowRoot!.querySelectorAll('.lintje-tabs__icon').length
  const tips = (element: LintjeTabs): string[] =>
    [...element.shadowRoot!.querySelectorAll<LintjeTooltip>('.lintje-tabs__tip')].map(
      (tip) => tip.text,
    )

  it('drops the words first, then folds, and takes both back with room', async () => {
    const element = await mountIn(560, 'berichten', WITH_ICONS)
    expect(icons(element)).toBe(MANY.length)
    expect(folded(element)).toEqual([])
    expect(words(element)).toEqual(['Berichten'])
    expect(tips(element)).toEqual([
      'Overzicht',
      'Aanvragen',
      'Documenten',
      '',
      'Instellingen',
      'Geschiedenis',
    ])
    expect(tab(element, 1).querySelector('lintje-badge')!.getBoundingClientRect().width).not.toBe(0)
    expect(tab(element, 0).getBoundingClientRect().width).toBe(48)

    element.value = 'geschiedenis'
    element.style.width = '400px'
    await expect.poll(() => folded(element).length).toBeGreaterThan(1)
    expect(words(element)).toEqual([])
    expect(named(element)).toEqual(['Geschiedenis'])
    expect((more(element).items[0] as MenuItem).icon).toBe('functioneel-vinkje')

    element.style.width = '1200px'
    await expect.poll(() => words(element).length).toBe(MANY.length)
    expect(folded(element)).toEqual([])
    expect(tips(element).join('')).toBe('')
    expect(named(element)).toEqual([])
  })

  it('says the word of a tab without it in the tooltip on keyboard focus', async () => {
    const element = await mountIn(
      560,
      'berichten',
      WITH_ICONS.map((item) => ({ ...item, href: '#' })),
    )
    const tip = element.shadowRoot!.querySelector<LintjeTooltip>('.lintje-tabs__tip')!
    tab(element, 0).focus()
    await expect
      .poll(() => tip.shadowRoot!.querySelector('.lintje-tooltip')?.textContent)
      .toBe('Overzicht')
    // The tab says its name already, and a tablist holds tabs only.
    expect(tip.shadowRoot!.querySelector('[role="tooltip"]')).toBeNull()
  })

  it('follows a parent as wide as its content, both ways', async () => {
    const outer = document.createElement('div')
    outer.style.cssText = 'display: flex; width: 1200px'
    document.body.append(outer)
    const element = await mount(WITH_ICONS)
    outer.append(element)
    for (const [width, count] of [
      [1200, MANY.length],
      [560, 1],
      [1200, MANY.length],
    ] as const) {
      outer.style.width = `${width}px`
      await expect.poll(() => words(element).length).toBe(count)
    }
  })

  it('never turns back and forth, at any width', async () => {
    const element = await mountIn(480, undefined, WITH_ICONS)
    for (let width = 200; width <= 1000; width += 7.3) {
      element.style.width = `${width}px`
      element.requestUpdate()
      await element.updateComplete
      const first = [folded(element), words(element)]
      element.requestUpdate()
      await element.updateComplete
      expect([folded(element), words(element)]).toEqual(first)
    }
  })

  it('draws no icon where one tab has none, and folds as a row of words', async () => {
    const element = await mountIn(
      480,
      undefined,
      WITH_ICONS.map((item, index) => (index === 2 ? { ...item, icon: undefined } : item)),
    )
    expect(icons(element)).toBe(0)
    expect(more(element).items.some((item) => (item as MenuItem).icon)).toBe(false)
    expect(folded(element).length).toBeGreaterThan(1)
    expect(words(element).length).toBe(MANY.length - folded(element).length)
  })

  it('keeps every word on a phone, where a finger has no tooltip', async () => {
    const element = await mount(WITH_ICONS)
    await phone()
    await expect.poll(() => list(element).scrollWidth > list(element).clientWidth).toBe(true)
    expect(words(element).length).toBe(MANY.length)
    expect(tips(element).join('')).toBe('')
  })
})

describe('lintje-tabs moving to another choice', () => {
  const row = (element: LintjeTabs): HTMLElement => list(element).parentElement!
  const line = (element: LintjeTabs): HTMLElement =>
    element.shadowRoot!.querySelector<HTMLElement>('.lintje-tabs__line')!
  const lefts = (element: LintjeTabs): number[] =>
    [...MANY.map((_, index) => tab(element, index)), more(element)].map(
      (box) => box.getBoundingClientRect().left,
    )
  const motions = (element: LintjeTabs): Animation[] =>
    [...element.shadowRoot!.querySelectorAll('*')]
      .flatMap((box) => box.getAnimations())
      .filter((motion) => motion.id === 'lintje-tabs')
  /** Holds every motion at `time`, so a slow run measures the same. */
  const hold = (element: LintjeTabs, time: number): void => {
    for (const motion of motions(element)) {
      motion.pause()
      motion.currentTime = time
    }
  }
  const choose = async (element: LintjeTabs, value: string): Promise<void> => {
    element.value = value
    await element.updateComplete
  }
  /** The tests run with reduced motion, which takes the duration away. */
  const moving = async (width: number, value: string, tabs = WITH_ICONS): Promise<LintjeTabs> => {
    const element = await mountIn(width, value, tabs)
    element.style.setProperty('--dur-tabs', '200ms')
    return element
  }
  const near = (actual: number[], expected: number[]): void =>
    actual.forEach((left, index) => expect(Math.abs(left - expected[index]!)).toBeLessThan(1))

  it('starts every tab and the line where they stood, and leaves nothing behind', async () => {
    const element = await moving(560, 'aanvragen')
    const before = lefts(element)
    const old = tab(element, 1).getBoundingClientRect()
    await choose(element, 'berichten')
    hold(element, 0)
    near(lefts(element), before)
    const start = line(element).getBoundingClientRect()
    near([start.left, start.right], [old.left, old.right])
    expect(getComputedStyle(line(element)).visibility).toBe('visible')
    // The old word is there to close, the new one still shut.
    expect(words(element)).toEqual(['Aanvragen', 'Berichten'])

    for (const motion of motions(element)) motion.finish()
    await expect.poll(() => row(element).classList.contains('is-gliding')).toBe(false)
    expect(element.shadowRoot!.querySelectorAll('.is-closing')).toHaveLength(0)
    expect(getComputedStyle(line(element)).visibility).toBe('hidden')
    expect(line(element).getAttribute('style') ?? '').toBe('')
    expect(words(element)).toEqual(['Berichten'])
  })

  it('goes on from where it was when another choice comes halfway', async () => {
    const element = await moving(560, 'aanvragen')
    await choose(element, 'berichten')
    hold(element, 60)
    const before = lefts(element)
    const at = line(element).getBoundingClientRect().left
    await choose(element, 'overzicht')
    hold(element, 0)
    near([...lefts(element), line(element).getBoundingClientRect().left], [...before, at])
    // Both words that were on their way still close.
    expect(words(element)).toEqual(['Overzicht', 'Aanvragen', 'Berichten'])
  })

  it('moves the line to "Meer", and measures the same halfway', async () => {
    const element = await moving(400, 'overzicht')
    const before = folded(element)
    await choose(element, 'geschiedenis')
    hold(element, 60)
    element.requestUpdate()
    await element.updateComplete
    expect(folded(element)).toEqual(before)
    expect(motions(element).length).toBeGreaterThan(1)
    for (const motion of motions(element)) motion.finish()
    await expect.poll(() => row(element).classList.contains('is-gliding')).toBe(false)
    expect(named(element)).toEqual(['Geschiedenis'])
  })

  it('lets go of the motion when the row is laid out anew under it', async () => {
    const element = await moving(560, 'aanvragen')
    const halfway = async (value: string): Promise<void> => {
      await choose(element, value)
      hold(element, 60)
      // The words that went and came resize their tabs: that is no new layout.
      await frames(3)
      expect(row(element).classList.contains('is-gliding')).toBe(true)
    }
    await halfway('berichten')
    element.style.width = '400px'
    await expect.poll(() => row(element).classList.contains('is-gliding')).toBe(false)
    expect(motions(element)).toEqual([])
    await halfway('overzicht')
    element.tabs = WITH_ICONS.slice(0, 5)
    await element.updateComplete
    expect(row(element).classList.contains('is-gliding')).toBe(false)
    expect(motions(element)).toEqual([])
  })

  it('does not move out of the large tabs of a panel', async () => {
    const element = await moving(560, 'aanvragen')
    element.variant = 'panel'
    await element.updateComplete
    element.variant = 'line'
    await choose(element, 'berichten')
    expect(motions(element)).toEqual([])
  })

  it('stands at once for other tabs, another width and under reduced motion', async () => {
    const element = await moving(560, 'aanvragen')
    element.tabs = WITH_ICONS.slice(1)
    await choose(element, 'berichten')
    expect(motions(element)).toEqual([])
    element.tabs = WITH_ICONS
    await element.updateComplete
    element.style.width = '1200px'
    await expect.poll(() => words(element).length).toBe(MANY.length)
    expect(motions(element)).toEqual([])
    element.style.removeProperty('--dur-tabs')
    await choose(element, 'overzicht')
    expect(motions(element)).toEqual([])
    expect(row(element).classList.contains('is-gliding')).toBe(false)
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
