/** The list in a browser: the focus ring of its row. The title that wraps is in the truncate contract. */
import { afterEach, describe, expect, it } from 'vitest'
import { page, userEvent } from 'vitest/browser'
import { deepActiveElement } from '../../../core/focus'
import '../../layout/tile/tile'
import './list'
import type { LintjeList, ListItem } from './list'
import { TAB } from '../../../core/test-keys'

const ROWS: ListItem[] = [
  { id: 'a', title: 'Eerste', actions: [{ value: 'weg', label: 'Verwijderen' }] },
  { id: 'b', title: 'Tweede', actions: [{ value: 'weg', label: 'Verwijderen' }] },
  { id: 'c', title: 'Derde', actions: [{ value: 'weg', label: 'Verwijderen' }] },
]

async function mount(items: ListItem[]): Promise<LintjeList> {
  const element = Object.assign(document.createElement('lintje-list'), { items })
  document.body.append(element)
  await settle(element)
  return element
}

// The landing control may be new: its own first update comes after the list's.
async function settle(element: LintjeList): Promise<void> {
  await element.updateComplete
  for (let round = 0; round < 3; round += 1) await new Promise((done) => setTimeout(done))
}

const rows = (element: LintjeList): HTMLElement[] => [
  ...element.shadowRoot!.querySelectorAll<HTMLElement>('.lintje-list__row'),
]
const title = (row: HTMLElement): HTMLElement => row.querySelector('.lintje-list__title')!

/** One Tab from a field just before the list: WebKit sends the key only to a document that holds the focus. */
async function tabInto(element: LintjeList): Promise<void> {
  const start = Object.assign(document.createElement('input'), { ariaLabel: 'Zoeken' })
  element.before(start)
  start.focus()
  await userEvent.keyboard(TAB)
}

/** A token as the browser resolves it, in the notation `getComputedStyle` reports a colour. */
function resolvedColour(token: string): string {
  const probe = document.createElement('span')
  probe.style.color = `var(${token})`
  document.body.append(probe)
  const colour = getComputedStyle(probe).color
  probe.remove()
  return colour
}

afterEach(async () => {
  document.body.replaceChildren()
  await page.viewport(1440, 900)
})

describe('lintje-list rings the row whose title has the keyboard’s focus', () => {
  it('draws the focus outline on the row, inside it, and none on the title', async () => {
    const element = await mount(ROWS)
    const row = rows(element)[0]!
    expect(getComputedStyle(row).outlineStyle).toBe('none')
    await tabInto(element)
    expect(deepActiveElement()).toBe(title(row))
    expect(title(row).matches(':focus-visible')).toBe(true)
    const ring = getComputedStyle(row)
    expect(ring.outlineColor).toBe(resolvedColour('--color-focus'))
    expect(ring.outlineStyle).toBe('solid')
    expect(ring.outlineWidth).toBe('3px')
    expect(ring.outlineOffset).toBe('-3px')
    expect(getComputedStyle(title(row)).outlineStyle).toBe('none')
  })

  it('draws no ring when a pointer gave the title its focus', async () => {
    const element = await mount(ROWS)
    const row = rows(element)[0]!
    await userEvent.click(title(row))
    expect(getComputedStyle(row).outlineStyle).toBe('none')
  })
})

describe('a list in a scrolling tile', () => {
  // A row's hidden title is out of flow: only a row that is its containing block keeps it inside
  // the tile's clip, instead of under the page as extra height.
  it('adds nothing to the height of the page', async () => {
    const shell = Object.assign(document.createElement('div'), { style: 'position: relative' })
    const tile = Object.assign(document.createElement('lintje-tile'), {
      heading: 'Lopende zaken',
      contentScroll: true,
    })
    tile.style.height = '200px'
    const items: ListItem[] = Array.from({ length: 40 }, (_, index) => ({
      id: String(index),
      title: `Zaak ${index + 1}`,
      slot: `row-${index}`,
    }))
    const element = Object.assign(document.createElement('lintje-list'), { items })
    for (const item of items)
      element.append(
        Object.assign(document.createElement('span'), { slot: item.slot, textContent: item.title }),
      )
    tile.append(element)
    shell.append(tile)
    document.body.append(shell)
    await settle(element)
    const page = document.documentElement
    expect(page.scrollHeight).toBe(page.clientHeight)
  })
})

describe('selecting text in a row', () => {
  it('does not open the row; a click does', async () => {
    const element = Object.assign(document.createElement('lintje-list'), {
      items: [{ id: 'a', title: 'Aanvraag', sub: 'Zaak 2026-0415 in behandeling', href: '#a' }],
    })
    document.body.append(element)
    await element.updateComplete
    const opened: unknown[] = []
    element.addEventListener('lintje-row-click', (event) => {
      event.preventDefault()
      opened.push(event)
    })
    const sub = element.shadowRoot!.querySelector<HTMLElement>('.lintje-list__sub')!
    await userEvent.dragAndDrop(sub, sub, {
      sourcePosition: { x: 2, y: 8 },
      targetPosition: { x: 90, y: 8 },
    })
    expect(getSelection()!.toString()).not.toBe('')
    expect(opened).toHaveLength(0)
    await userEvent.click(sub)
    expect(opened).toHaveLength(1)
  })
})
