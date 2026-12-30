/**
 * The sortable list: the reorder and drop arithmetic, the keyboard path with what the status
 * line says, and the events. happy-dom has no layout, so the pointer drag is checked on
 * `dropIndex()` and in the browser; a tap needs none.
 */
import { describe, expect, it } from 'vitest'
import './sortable-list'
import { dropIndex, moveItem, type LintjeSortableList, type SortableItem } from './sortable-list'

const ITEMS: SortableItem[] = [
  { id: 'titel', label: 'Titel' },
  { id: 'categorie', label: 'Categorie' },
  { id: 'ernst', label: 'Ernst' },
  { id: 'datum', label: 'Datum' },
]

async function mount(props: Partial<LintjeSortableList> = {}): Promise<LintjeSortableList> {
  const element = Object.assign(document.createElement('lintje-sortable-list'), {
    items: ITEMS,
    ...props,
  })
  document.body.append(element)
  await element.updateComplete
  return element
}

const grip = (element: LintjeSortableList, id: string): HTMLElement =>
  [...element.shadowRoot!.querySelectorAll<HTMLElement>('.lintje-sortable-list__grip')].find(
    (node) => node.dataset.id === id,
  )!
const labels = (element: LintjeSortableList): string[] =>
  [...element.shadowRoot!.querySelectorAll('.lintje-sortable-list__label')].map(
    (node) => node.textContent ?? '',
  )
const status = (element: LintjeSortableList): string =>
  element.shadowRoot!.querySelector('[role="status"]')!.textContent ?? ''
const frame = (): Promise<void> => new Promise((resolve) => requestAnimationFrame(() => resolve()))

/** What the status line says, after its fill frame. */
async function said(element: LintjeSortableList): Promise<string> {
  await frame()
  await element.updateComplete
  return status(element)
}

async function press(element: LintjeSortableList, id: string, key: string): Promise<void> {
  grip(element, id).dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }))
  await element.updateComplete
}

async function pointer(element: LintjeSortableList, target: Element, type: string): Promise<void> {
  target.dispatchEvent(
    new PointerEvent(type, {
      bubbles: true,
      composed: true,
      cancelable: true,
      button: 0,
      pointerId: 1,
      clientY: 10,
    }),
  )
  await element.updateComplete
}

/** A tap let go on the grip it pressed: down, up and the click that follows. */
async function tapGrip(element: LintjeSortableList, id: string): Promise<void> {
  await pointer(element, grip(element, id), 'pointerdown')
  await pointer(element, grip(element, id), 'pointerup')
  grip(element, id).dispatchEvent(new MouseEvent('click', { bubbles: true, composed: true }))
  await element.updateComplete
}

const rowOf = (element: LintjeSortableList, id: string): HTMLElement =>
  grip(element, id).closest('li')!
const lifted = (element: LintjeSortableList, id: string): boolean =>
  rowOf(element, id).classList.contains('is-lifted')

/** Gives the rows boxes, 48 px high every 52 px, so a drag can measure them. */
function lay(element: LintjeSortableList): void {
  element.shadowRoot!.querySelectorAll<HTMLElement>('li').forEach((row, index) => {
    row.getBoundingClientRect = () => new DOMRect(0, index * 52, 300, 48)
  })
}

async function drag(element: LintjeSortableList, id: string, type: string, clientY: number) {
  grip(element, id).dispatchEvent(
    new PointerEvent(type, { bubbles: true, cancelable: true, button: 0, pointerId: 2, clientY }),
  )
  await element.updateComplete
}

function collect(element: LintjeSortableList, name: string): unknown[] {
  const details: unknown[] = []
  element.addEventListener(name, (event) => details.push((event as CustomEvent).detail))
  return details
}

describe('moveItem() and dropIndex()', () => {
  it('moves one entry and keeps the rest in order', () => {
    expect(moveItem(['a', 'b', 'c', 'd'], 2, 1)).toEqual(['a', 'c', 'b', 'd'])
    expect(moveItem(['a', 'b', 'c', 'd'], 0, 3)).toEqual(['b', 'c', 'd', 'a'])
    expect(moveItem(['a', 'b'], 1, 9)).toEqual(['a', 'b'])
  })

  it('passes a row once the dragged row covers half of it, up and down alike', () => {
    // Rows 44 high, 4 apart; the second (top 48, bottom 92) is dragged past the others.
    const middles = [22, 118, 166]
    const at = (dy: number): number => dropIndex(middles, 1, 48 + dy, 92 + dy)
    expect(at(0)).toBe(1)
    expect(at(25)).toBe(1)
    expect(at(27)).toBe(2)
    expect(at(-25)).toBe(1)
    expect(at(-27)).toBe(0)
    expect(at(500)).toBe(3)
  })
})

describe('lintje-sortable-list', () => {
  it('names every grip after its row and has a status line', async () => {
    const element = await mount()
    expect(grip(element, 'ernst').getAttribute('aria-label')).toBe('Ernst verplaatsen')
    expect(grip(element, 'ernst').getAttribute('aria-pressed')).toBe('false')
    expect(element.shadowRoot!.querySelector('[role="status"]')).not.toBeNull()
  })

  it('picks up, moves and puts down with the keyboard, saying every step', async () => {
    const element = await mount({ name: 'kolommen' })
    const local = collect(element, 'lintje-change')
    const values = collect(element, 'lintje-values-change')

    await press(element, 'ernst', ' ')
    expect(await said(element)).toBe('Ernst opgepakt. Plaats 3 van 4.')
    expect(grip(element, 'ernst').getAttribute('aria-pressed')).toBe('true')

    await press(element, 'ernst', 'ArrowUp')
    expect(await said(element)).toBe('Plaats 2 van 4.')
    expect(labels(element)).toEqual(['Titel', 'Ernst', 'Categorie', 'Datum'])
    // Nothing is told while the row is still in the hand.
    expect(local).toEqual([])

    await press(element, 'ernst', 'Enter')
    expect(await said(element)).toBe('Ernst neergelegd op plaats 2.')
    const order = ['titel', 'ernst', 'categorie', 'datum']
    expect(local).toEqual([{ value: order }])
    expect(values).toEqual([{ kolommen: order }])
  })

  it('puts the row back on Escape and tells nothing', async () => {
    const element = await mount({ name: 'kolommen' })
    const values = collect(element, 'lintje-values-change')
    await press(element, 'categorie', 'Enter')
    await press(element, 'categorie', 'ArrowDown')
    await press(element, 'categorie', 'ArrowDown')
    expect(labels(element)).toEqual(['Titel', 'Ernst', 'Datum', 'Categorie'])
    await press(element, 'categorie', 'Escape')
    expect(labels(element)).toEqual(['Titel', 'Categorie', 'Ernst', 'Datum'])
    expect(await said(element)).toBe('Categorie teruggezet op plaats 2.')
    expect(values).toEqual([])
  })

  it('says the place again on a second press at the edge, emptying the line first', async () => {
    const element = await mount()
    await press(element, 'titel', ' ')
    await press(element, 'titel', 'ArrowUp')
    expect(await said(element)).toBe('Plaats 1 van 4.')
    await press(element, 'titel', 'ArrowUp')
    expect(status(element)).toBe('')
    expect(await said(element)).toBe('Plaats 1 van 4.')
    expect(labels(element)).toEqual(['Titel', 'Categorie', 'Ernst', 'Datum'])
  })

  it('does not move a row that was not picked up', async () => {
    const element = await mount()
    await press(element, 'ernst', 'ArrowUp')
    expect(labels(element)).toEqual(['Titel', 'Categorie', 'Ernst', 'Datum'])
  })

  it('picks up on a tap and puts down on a tap on another grip, without a drag', async () => {
    const element = await mount({ name: 'kolommen' })
    const values = collect(element, 'lintje-values-change')
    const tap = (id: string): Promise<void> => tapGrip(element, id)

    await tap('datum')
    expect(await said(element)).toBe('Datum opgepakt. Plaats 4 van 4.')
    expect(grip(element, 'datum').getAttribute('aria-pressed')).toBe('true')
    expect(values).toEqual([])

    await tap('categorie')
    expect(labels(element)).toEqual(['Titel', 'Datum', 'Categorie', 'Ernst'])
    expect(await said(element)).toBe('Datum neergelegd op plaats 2.')
    expect(grip(element, 'datum').getAttribute('aria-pressed')).toBe('false')
    expect(values).toEqual([{ kolommen: ['titel', 'datum', 'categorie', 'ernst'] }])

    // A tap on the grip in the hand puts the row down where it is.
    await tap('ernst')
    await tap('ernst')
    expect(await said(element)).toBe('Ernst neergelegd op plaats 4.')
    expect(values).toHaveLength(1)
  })

  it('keeps the row in the hand until a tap on another grip is let go there', async () => {
    const element = await mount({ name: 'kolommen' })
    const values = collect(element, 'lintje-values-change')
    await tapGrip(element, 'datum')
    await pointer(element, grip(element, 'categorie'), 'pointerdown')
    // The press leaves the focus on the grip in the hand, also where a browser sends a mousedown.
    const down = new MouseEvent('mousedown', { bubbles: true, cancelable: true })
    grip(element, 'categorie').dispatchEvent(down)
    expect(down.defaultPrevented).toBe(true)
    expect(labels(element)).toEqual(['Titel', 'Categorie', 'Ernst', 'Datum'])
    expect(grip(element, 'datum').getAttribute('aria-pressed')).toBe('true')
    expect(values).toEqual([])
    await pointer(element, grip(element, 'categorie'), 'pointerup')
    grip(element, 'categorie').dispatchEvent(new MouseEvent('click', { bubbles: true }))
    await element.updateComplete
    expect(labels(element)).toEqual(['Titel', 'Datum', 'Categorie', 'Ernst'])
    expect(values).toEqual([{ kolommen: ['titel', 'datum', 'categorie', 'ernst'] }])
  })

  it('moves the row on the release, tells it once, and keeps it lifted until it has landed', async () => {
    const element = await mount({ name: 'kolommen' })
    const values = collect(element, 'lintje-values-change')
    await tapGrip(element, 'datum')
    await tapGrip(element, 'categorie')
    expect(labels(element)).toEqual(['Titel', 'Datum', 'Categorie', 'Ernst'])
    expect(values).toEqual([{ kolommen: ['titel', 'datum', 'categorie', 'ernst'] }])
    expect(grip(element, 'datum').getAttribute('aria-pressed')).toBe('false')
    expect(lifted(element, 'datum')).toBe(true)
    await new Promise((resolve) => setTimeout(resolve, 20))
    await element.updateComplete
    expect(lifted(element, 'datum')).toBe(false)
    expect(values).toHaveLength(1)
  })

  it.each(['pointerup outside', 'pointercancel'])(
    'keeps the row in the hand and the order when a tap on a grip ends in a %s',
    async (end) => {
      const element = await mount({ name: 'kolommen' })
      const local = collect(element, 'lintje-change')
      await tapGrip(element, 'datum')
      await pointer(element, grip(element, 'titel'), 'pointerdown')
      if (end === 'pointercancel') {
        await pointer(element, grip(element, 'titel'), 'pointercancel')
        // A click after a cancel is not that tap's: it puts nothing down either.
        grip(element, 'titel').dispatchEvent(new MouseEvent('click', { bubbles: true }))
      } else {
        await pointer(element, document.body, 'pointerup')
        document.body.dispatchEvent(new MouseEvent('click', { bubbles: true }))
      }
      await element.updateComplete
      expect(labels(element)).toEqual(['Titel', 'Categorie', 'Ernst', 'Datum'])
      expect(grip(element, 'datum').getAttribute('aria-pressed')).toBe('true')
      expect(local).toEqual([])
      // The next tap counts.
      await tapGrip(element, 'titel')
      expect(labels(element)).toEqual(['Datum', 'Titel', 'Categorie', 'Ernst'])
      expect(local).toEqual([{ value: ['datum', 'titel', 'categorie', 'ernst'] }])
    },
  )

  it.each(['Escape', 'pointercancel'])(
    'puts every row back and tells nothing when a drag ends in %s',
    async (end) => {
      const element = await mount({ name: 'kolommen' })
      const local = collect(element, 'lintje-change')
      lay(element)
      await drag(element, 'datum', 'pointerdown', 180)
      await drag(element, 'datum', 'pointermove', 10)
      expect(rowOf(element, 'titel').style.transform).not.toBe('')
      if (end === 'Escape') {
        // Wherever the focus is: here, on the page.
        const key = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })
        document.body.dispatchEvent(key)
        expect(key.defaultPrevented).toBe(true)
        await element.updateComplete
      } else await drag(element, 'datum', 'pointercancel', 10)
      await drag(element, 'datum', 'pointerup', 10)
      expect(labels(element)).toEqual(['Titel', 'Categorie', 'Ernst', 'Datum'])
      for (const id of ['titel', 'categorie', 'ernst', 'datum']) {
        expect(rowOf(element, id).style.transform).toBe('')
      }
      expect(local).toEqual([])
      // Once the drag is over, an Escape is the page's again.
      const later = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })
      document.body.dispatchEvent(later)
      expect(later.defaultPrevented).toBe(false)
    },
  )

  it('with checkable draws a box per row and tells the checked ids', async () => {
    const element = await mount({
      checkable: true,
      items: ITEMS.map((item) => ({ ...item, checked: item.id !== 'datum' })),
    })
    const checked = collect(element, 'lintje-checked-change')
    const local = collect(element, 'lintje-change')
    const boxes = [...element.shadowRoot!.querySelectorAll('lintje-checkbox')]
    expect(boxes.map((box) => box.getAttribute('label'))).toEqual([
      'Titel',
      'Categorie',
      'Ernst',
      'Datum',
    ])
    await boxes[0]!.updateComplete
    const input = boxes[0]!.shadowRoot!.querySelector('input')!
    input.checked = false
    input.dispatchEvent(new Event('change', { bubbles: true }))
    expect(checked).toEqual([{ ids: ['categorie', 'ernst'] }])
    // The box's own lintje-change stops at the list.
    expect(local).toEqual([])
  })
})

describe('lintje-sortable-list with a slot', () => {
  it('draws the slot in place of the label, and the label still names the grip', async () => {
    const element = await mount({ items: [{ id: 'foto', label: 'Foto 1', slot: 'foto' }] })
    const row = element.shadowRoot!.querySelector('.lintje-sortable-list__row')!
    expect(row.querySelector('slot[name="foto"]')).not.toBeNull()
    expect(row.querySelector('.lintje-sortable-list__label')).toBeNull()
    expect(grip(element, 'foto').getAttribute('aria-label')).toBe('Foto 1 verplaatsen')
    element.remove()
  })

  it('keeps the checkbox with its label and puts the slot after it', async () => {
    const element = await mount({
      checkable: true,
      items: [{ id: 'foto', label: 'Foto 1', slot: 'foto' }],
    })
    const row = element.shadowRoot!.querySelector('.lintje-sortable-list__row')!
    expect(row.querySelector('lintje-checkbox')?.getAttribute('label')).toBe('Foto 1')
    expect(row.querySelector('slot[name="foto"]')).not.toBeNull()
    element.remove()
  })

  it('says its empty text without items, and draws no empty list', async () => {
    const element = await mount({ items: [], emptyText: 'Nog geen kolommen.' })
    const empty = element.shadowRoot!.querySelector('lintje-empty-state')!
    expect(empty.hasAttribute('compact')).toBe(true)
    expect(empty.getAttribute('text')).toBe('Nog geen kolommen.')
    expect(element.shadowRoot!.querySelector('[role="list"]')).toBeNull()
    element.items = ITEMS
    await element.updateComplete
    expect(element.shadowRoot!.querySelector('lintje-empty-state')).toBeNull()
    expect(element.shadowRoot!.querySelector('[role="list"]')).not.toBeNull()
    element.remove()
  })

  it('has a Dutch empty text of its own', async () => {
    const element = await mount({ items: [] })
    expect(element.shadowRoot!.querySelector('lintje-empty-state')!.getAttribute('text')).toBe(
      'Er is nog niets om te ordenen.',
    )
    element.remove()
  })
})

describe('lintje-sortable-list with rows that open', () => {
  const OPENING: SortableItem[] = [
    { id: 'brief', label: 'Brief', content: 'brief', open: true, sub: '2 pagina’s' },
    {
      id: 'tekening',
      label: 'Tekening',
      content: 'tekening',
      status: { label: 'Concept', tone: 'warning' },
      action: { label: 'Bekijken', value: 'view' },
    },
    { id: 'foto', label: 'Foto' },
  ]
  const toggle = (element: LintjeSortableList, id: string): HTMLButtonElement =>
    rowOf(element, id).querySelector<HTMLButtonElement>('.lintje-sortable-list__toggle')!
  const opened = (element: LintjeSortableList, id: string): boolean =>
    toggle(element, id).getAttribute('aria-expanded') === 'true'

  it('heads the row with the grip, then one button with chevron, title, sub and status, then the action', async () => {
    const element = await mount({ items: OPENING, checkable: true })
    const head = rowOf(element, 'tekening').querySelector('.lintje-sortable-list__head')!
    expect([...head.children].map((child) => child.className.split(' ')[0])).toEqual([
      'lintje-sortable-list__grip',
      'lintje-sortable-list__toggle',
      'lintje-sortable-list__actions',
    ])
    const button = toggle(element, 'tekening')
    expect(button.querySelector('.lintje-disclosure__chevron')).not.toBeNull()
    expect(button.querySelector('.lintje-sortable-list__title')!.textContent).toBe('Tekening')
    expect(button.querySelector('lintje-badge')!.getAttribute('tone')).toBe('warning')
    expect(toggle(element, 'brief').querySelector('.lintje-sortable-list__sub')!.textContent).toBe(
      '2 pagina’s',
    )
    // A row that opens has no checkbox; a plain row keeps its own.
    expect(rowOf(element, 'brief').querySelector('lintje-checkbox')).toBeNull()
    expect(rowOf(element, 'foto').querySelector('lintje-checkbox')).not.toBeNull()
    expect(rowOf(element, 'foto').querySelector('.lintje-sortable-list__toggle')).toBeNull()
    // The button names the body it opens; the body holds the host's slot.
    const body = element.shadowRoot!.getElementById(button.getAttribute('aria-controls')!)!
    expect(body.querySelector('slot[name="tekening"]')).not.toBeNull()
    expect(grip(element, 'tekening').getAttribute('aria-label')).toBe('Tekening verplaatsen')
  })

  it('opens and closes its own copy, tells each change once, and takes new data from the host', async () => {
    const element = await mount({ items: OPENING })
    const toggles = collect(element, 'lintje-row-toggle')
    expect(opened(element, 'brief')).toBe(true)
    expect(opened(element, 'tekening')).toBe(false)
    expect(rowOf(element, 'brief').classList.contains('is-open')).toBe(true)
    toggle(element, 'tekening').click()
    await element.updateComplete
    toggle(element, 'brief').click()
    await element.updateComplete
    expect(opened(element, 'tekening')).toBe(true)
    expect(opened(element, 'brief')).toBe(false)
    expect(toggles).toEqual([
      { id: 'tekening', open: true },
      { id: 'brief', open: false },
    ])
    element.items = OPENING.map((item) => ({ ...item, open: item.id === 'tekening' }))
    await element.updateComplete
    expect(opened(element, 'brief')).toBe(false)
    expect(opened(element, 'tekening')).toBe(true)
    expect(toggles).toHaveLength(2)
  })

  it('sends its own action as a row action, not as a toggle', async () => {
    const element = await mount({ items: OPENING })
    const actions = collect(element, 'lintje-row-action')
    const toggles = collect(element, 'lintje-row-toggle')
    rowOf(element, 'tekening').querySelector('lintje-button')!.click()
    expect(actions).toEqual([{ id: 'tekening', label: 'Tekening', action: 'view' }])
    expect(toggles).toEqual([])
  })

  it('folds a lifted row with the keyboard and opens it where it is put down or back, telling nothing', async () => {
    const element = await mount({ items: OPENING })
    const toggles = collect(element, 'lintje-row-toggle')
    await press(element, 'brief', ' ')
    expect(opened(element, 'brief')).toBe(false)
    await press(element, 'brief', 'ArrowDown')
    expect(opened(element, 'brief')).toBe(false)
    await press(element, 'brief', ' ')
    expect(labels(element)).toEqual(['Foto'])
    expect(rowOf(element, 'brief').previousElementSibling?.getAttribute('data-id')).toBe('tekening')
    expect(opened(element, 'brief')).toBe(true)
    await press(element, 'brief', ' ')
    expect(opened(element, 'brief')).toBe(false)
    await press(element, 'brief', 'Escape')
    expect(opened(element, 'brief')).toBe(true)
    expect(toggles).toEqual([])
  })

  it('folds a row lifted by a tap and opens it on the tap that puts it down, telling nothing', async () => {
    const element = await mount({ items: OPENING })
    const toggles = collect(element, 'lintje-row-toggle')
    await tapGrip(element, 'brief')
    expect(opened(element, 'brief')).toBe(false)
    await tapGrip(element, 'foto')
    expect(rowOf(element, 'brief').nextElementSibling).toBeNull()
    expect(opened(element, 'brief')).toBe(true)
    expect(toggles).toEqual([])
  })

  it('folds a dragged row, makes room by its header alone, and opens it where it lands', async () => {
    const element = await mount({ items: OPENING, name: 'stukken' })
    const toggles = collect(element, 'lintje-row-toggle')
    const values = collect(element, 'lintje-values-change')
    // An open first row 148 px high, its body 100 of it; the others 48, all 4 px apart.
    const tops = [0, 152, 204]
    element.shadowRoot!.querySelectorAll<HTMLElement>('li').forEach((row, index) => {
      const height = index === 0 ? 148 : 48
      row.getBoundingClientRect = () => new DOMRect(0, tops[index]!, 300, height)
    })
    rowOf(element, 'brief').querySelector<HTMLElement>(
      '.lintje-disclosure__body',
    )!.getBoundingClientRect = () => new DOMRect(0, 48, 300, 100)
    await drag(element, 'brief', 'pointerdown', 20)
    expect(opened(element, 'brief')).toBe(false)
    // Folded, the rows under it stand at 52 and 104: past the middle of the second, not the third.
    await drag(element, 'brief', 'pointermove', 50)
    expect(rowOf(element, 'tekening').style.transform).toBe('translateY(-52px)')
    expect(rowOf(element, 'foto').style.transform).toBe('')
    await drag(element, 'brief', 'pointerup', 50)
    expect(values).toEqual([{ stukken: ['tekening', 'brief', 'foto'] }])
    expect(opened(element, 'brief')).toBe(true)
    expect(toggles).toEqual([])
  })

  it('opens a lifted row that shows closed when its title is pressed, and puts it down', async () => {
    const element = await mount({ items: OPENING })
    const toggles = collect(element, 'lintje-row-toggle')
    await press(element, 'brief', ' ')
    expect(opened(element, 'brief')).toBe(false)
    toggle(element, 'brief').click()
    await element.updateComplete
    expect(grip(element, 'brief').getAttribute('aria-pressed')).toBe('false')
    expect(opened(element, 'brief')).toBe(true)
    expect(toggles).toEqual([{ id: 'brief', open: true }])
  })

  it('moves the focus from a field in the content to the grip when the row is dragged', async () => {
    const element = await mount({ items: OPENING })
    const field = Object.assign(document.createElement('input'), { ariaLabel: 'Vraag' })
    const content = Object.assign(document.createElement('div'), { slot: 'brief' })
    content.append(field)
    element.append(content)
    field.focus()
    expect(document.activeElement).toBe(field)
    lay(element)
    rowOf(element, 'brief').querySelector<HTMLElement>(
      '.lintje-disclosure__body',
    )!.getBoundingClientRect = () => new DOMRect(0, 48, 300, 100)
    await drag(element, 'brief', 'pointerdown', 20)
    expect(element.shadowRoot!.activeElement).toBe(grip(element, 'brief'))
  })
})

describe('new items while a row is in the hand', () => {
  const pick = (...ids: string[]): SortableItem[] =>
    ids.map((id) => ITEMS.find((item) => item.id === id) ?? { id, label: id })
  const changes = (element: LintjeSortableList): unknown[] => {
    const sent: unknown[] = []
    element.addEventListener('lintje-change', (event) => sent.push((event as CustomEvent).detail))
    return sent
  }

  it('lets go of a row that is gone, and tells nothing', async () => {
    const element = await mount()
    const sent = changes(element)
    await tapGrip(element, 'categorie')
    expect(lifted(element, 'categorie')).toBe(true)
    element.items = pick('titel', 'ernst', 'datum')
    await element.updateComplete
    await frame()
    await frame()
    expect(sent).toEqual([])
    expect(status(element)).toBe('')
    // The next row is picked up, not the drop of the last.
    await tapGrip(element, 'ernst')
    expect(lifted(element, 'ernst')).toBe(true)
    await press(element, 'ernst', 'Escape')
  })

  it('keeps the row in the hand among other rows, and drops it where it stands', async () => {
    const element = await mount()
    const sent = changes(element)
    await press(element, 'categorie', ' ')
    element.items = pick('nieuw', 'titel', 'categorie', 'ernst', 'datum')
    await element.updateComplete
    expect(await said(element)).toBe('Plaats 3 van 5.')
    await press(element, 'categorie', 'Escape')
    expect(sent).toEqual([])
    expect(labels(element)).toEqual(['nieuw', 'Titel', 'Categorie', 'Ernst', 'Datum'])
  })

  it('keeps the place the reader moved it to when the host sends the same rows', async () => {
    const element = await mount()
    const sent = changes(element)
    await press(element, 'titel', ' ')
    await press(element, 'titel', 'ArrowDown')
    element.items = ITEMS.map((item) => ({ ...item }))
    await element.updateComplete
    await press(element, 'titel', ' ')
    expect(sent).toEqual([{ value: ['categorie', 'titel', 'ernst', 'datum'] }])
  })
})
