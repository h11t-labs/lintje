/** The card list: one list item and card per item, skeletons while loading, empty without. */
import { afterEach, describe, expect, it } from 'vitest'
import './card-list'
import type { LintjeCardList } from './card-list'
import type { LintjeCard } from '../card/card'

async function mount(props: Partial<LintjeCardList>): Promise<LintjeCardList> {
  const element = Object.assign(document.createElement('lintje-card-list'), props)
  document.body.append(element)
  await element.updateComplete
  return element
}

afterEach(() => document.body.replaceChildren())

const nextFrame = (): Promise<unknown> => new Promise((resolve) => requestAnimationFrame(resolve))

describe('lintje-card-list', () => {
  it('draws a real list with a card per item, at the heading level it is given', async () => {
    const element = await mount({
      label: 'Producten',
      headingLevel: 2,
      items: [
        { id: 'a', title: 'Vertalen' },
        { id: 'b', title: 'Transcriptie' },
      ],
    })
    const list = element.shadowRoot!.querySelector('ul')!
    expect(list.getAttribute('aria-label')).toBe('Producten')
    const cards = [...list.querySelectorAll<LintjeCard>('li > lintje-card')]
    expect(cards.map((card) => card.data!.title)).toEqual(['Vertalen', 'Transcriptie'])
    expect(cards[0]!.headingLevel).toBe(2)
  })

  it('hands level to every card', async () => {
    const element = await mount({ level: 2, items: [{ id: 'a', title: 'Vertalen' }] })
    expect(element.shadowRoot!.querySelector<LintjeCard>('lintje-card')!.level).toBe(2)
  })

  it('hands its layout to every card, and across it keeps to two columns', async () => {
    const element = await mount({ layout: 'horizontal', items: [{ id: 'a', title: 'Vertalen' }] })
    expect(element.shadowRoot!.querySelector<LintjeCard>('lintje-card')!.layout).toBe('horizontal')
    const list = element.shadowRoot!.querySelector<HTMLElement>('ul')!
    expect(list.style.getPropertyValue('--card-list-columns')).toBe('2')
  })

  it('keeps to two columns in a row layout', async () => {
    const element = await mount({ layout: 'row', items: [{ id: 'a', title: 'Vertalen' }] })
    expect(element.shadowRoot!.querySelector<LintjeCard>('lintje-card')!.layout).toBe('row')
    const list = element.shadowRoot!.querySelector<HTMLElement>('ul')!
    expect(list.style.getPropertyValue('--card-list-columns')).toBe('2')
  })

  it('holds skeleton cards while loading', async () => {
    const element = await mount({ loading: true, loadingCount: 4 })
    const list = element.shadowRoot!.querySelector('ul')!
    expect(list.getAttribute('aria-busy')).toBe('true')
    const cards = [...list.querySelectorAll<LintjeCard>('lintje-card')]
    expect(cards).toHaveLength(4)
    expect(cards.every((card) => card.loading)).toBe(true)
    // One status for the list; the skeleton cards are hidden so it is not said four times.
    expect(element.shadowRoot!.querySelectorAll('[role="status"]')).toHaveLength(1)
    expect(
      [...list.querySelectorAll('li')].every((item) => item.getAttribute('aria-hidden') === 'true'),
    ).toBe(true)
  })

  it('says it loads, and then how many it loaded, from a region that stays', async () => {
    const element = await mount({ loading: true })
    const region = element.shadowRoot!.querySelector('[role="status"]')!
    expect(region.textContent).toBe('')
    await nextFrame()
    await element.updateComplete
    expect(region.textContent).toBe('Gegevens laden…')

    element.items = [
      { id: 'a', title: 'Vertalen' },
      { id: 'b', title: 'Transcriptie' },
    ]
    element.loading = false
    await element.updateComplete
    await nextFrame()
    await element.updateComplete
    expect(element.shadowRoot!.querySelector('[role="status"]')).toBe(region)
    expect(region.textContent).toBe('Gegevens geladen: 2 items.')

    element.loading = true
    await element.updateComplete
    element.items = []
    element.loading = false
    await element.updateComplete
    await nextFrame()
    await element.updateComplete
    expect(element.shadowRoot!.querySelector('[role="status"]')).toBe(region)
    expect(region.textContent).toBe('Gegevens geladen. Er is hier nog niets.')
  })

  it('says nothing about a list that arrives whole', async () => {
    const element = await mount({ items: [{ id: 'a', title: 'Vertalen' }] })
    await nextFrame()
    expect(element.shadowRoot!.querySelector('[role="status"]')!.textContent).toBe('')
  })

  it('says it is empty in words when nothing is left', async () => {
    const element = await mount({ items: [], emptyText: 'Geen producten gevonden.' })
    const empty = element.shadowRoot!.querySelector('lintje-empty-state')!
    expect(empty.getAttribute('text')).toBe('Geen producten gevonden.')
    expect(element.shadowRoot!.querySelector('ul')).toBeNull()
  })

  it('draws the full empty state in a frame, at the cards heading level, when it has a heading', async () => {
    const element = await mount({
      items: [],
      emptyText: 'Geen product past bij je filters.',
      emptyHeading: 'Geen producten gevonden',
      emptyIcon: 'functioneel-zoek',
      headingLevel: 2,
    })
    const empty = element.shadowRoot!.querySelector('lintje-empty-state')!
    expect(empty.hasAttribute('compact')).toBe(false)
    expect(empty.getAttribute('heading')).toBe('Geen producten gevonden')
    expect(empty.getAttribute('icon')).toBe('functioneel-zoek')
    expect(empty.getAttribute('level')).toBe('2')
    expect(empty.hasAttribute('framed')).toBe(true)
  })

  it('hands level to the framed empty state', async () => {
    const element = await mount({ items: [], emptyHeading: 'Geen producten gevonden', level: 2 })
    const empty = element.shadowRoot!.querySelector('lintje-empty-state')!
    expect(empty.getAttribute('level')).toBe('2')
  })
})

describe('lintje-card-list with tone="wash"', () => {
  const items = [
    {
      id: 'a',
      title: 'Bomen',
      href: '#bomen',
      icon: 'functioneel-zoek',
      description: 'Een boom aanvragen.',
      media: { src: 'data:,', alt: '' },
    },
  ]

  it('draws its cards without a frame: only the title is the link, without a picture', async () => {
    const element = await mount({ tone: 'wash', items })
    expect(element.shadowRoot!.querySelector('.lintje-card-list--wash')).not.toBeNull()
    const card = element.shadowRoot!.querySelector<LintjeCard>('lintje-card')!
    await card.updateComplete
    const root = card.shadowRoot!
    const frame = root.querySelector('article')!
    expect(frame.classList.contains('is-plain')).toBe(true)
    expect(frame.classList.contains('is-link')).toBe(false)
    expect(root.querySelector('img, .lintje-card__chevron')).toBeNull()
    const sent: unknown[] = []
    element.addEventListener('lintje-navigate', (event) => {
      event.preventDefault()
      sent.push((event as CustomEvent).detail)
    })
    root.querySelector<HTMLElement>('.lintje-card__description')!.click()
    expect(sent).toEqual([])
    root.querySelector<HTMLElement>('.lintje-card__link')!.click()
    expect(sent).toEqual([{ href: '#bomen' }])
  })

  it('keeps the frame off its skeletons too', async () => {
    const element = await mount({ tone: 'wash', loading: true, loadingCount: 1 })
    const card = element.shadowRoot!.querySelector<LintjeCard>('lintje-card')!
    await card.updateComplete
    expect(card.shadowRoot!.querySelector('.lintje-card.is-plain.is-loading')).not.toBeNull()
  })

  it('lets a card narrow with four columns, so four fit in the content column', async () => {
    const list = await mount({ items: [{ id: 'a', title: 'A' }], maxColumns: 4 })
    const grid = list.shadowRoot!.querySelector<HTMLElement>('.lintje-card-list')!
    expect(grid.style.getPropertyValue('--card-list-min')).toBe('var(--w-card-narrow)')
    list.maxColumns = 3
    await list.updateComplete
    expect(grid.style.getPropertyValue('--card-list-min')).toBe('')
  })
})
