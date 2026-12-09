/**
 * A row with `items` opens a submenu: beside the menu from 768 px, in its place below. The keys,
 * where the focus goes back to, and a real click and hover, which need layout and a pointer.
 */
import { afterEach, describe, expect, it } from 'vitest'
import { page, userEvent } from 'vitest/browser'
import { deepActiveElement } from '../../../core/focus'
import './menu-button'
import type { LintjeMenuButton, MenuEntry } from './menu-button'
import { frames } from '../../../core/test-frames'

const ITEMS: MenuEntry[] = [
  { value: 'kopie', label: 'Kopiëren' },
  {
    value: 'export',
    label: 'Exporteren',
    items: [
      { value: 'csv', label: 'CSV' },
      { value: 'pdf', label: 'PDF' },
    ],
  },
  {
    value: 'delen',
    label: 'Delen',
    items: [{ value: 'link', label: 'Link kopiëren' }],
  },
]

async function mount(style = ''): Promise<LintjeMenuButton> {
  const element = Object.assign(document.createElement('lintje-menu-button'), {
    label: 'Acties',
    items: ITEMS,
  })
  element.style.cssText = style
  document.body.append(element)
  await element.updateComplete
  return element
}

const q = (element: LintjeMenuButton, selector: string): HTMLElement | null =>
  element.shadowRoot!.querySelector<HTMLElement>(selector)
const trigger = (element: LintjeMenuButton): HTMLElement =>
  q(element, '.lintje-menu-button__trigger')!
const parentRow = (element: LintjeMenuButton, label = 'Exporteren'): HTMLElement =>
  [...element.shadowRoot!.querySelectorAll<HTMLElement>('[aria-haspopup="menu"]')].find((row) =>
    row.textContent?.includes(label),
  )!
const sub = (element: LintjeMenuButton): HTMLElement | null =>
  q(element, '.lintje-menu-button__sub')
const focused = (): string => deepActiveElement()?.textContent?.trim() ?? ''

async function settle(element: LintjeMenuButton): Promise<void> {
  await element.updateComplete
  await frames()
  await element.updateComplete
}

afterEach(async () => {
  document.body.replaceChildren()
  await page.viewport(1280, 800)
})

describe('lintje-menu-button with a submenu, from 768 px', () => {
  it('opens and closes one level with the keys, the focus back on the row', async () => {
    const element = await mount()
    trigger(element).focus()
    await userEvent.keyboard('{Enter}')
    await expect.poll(focused).toBe('Kopiëren')
    await userEvent.keyboard('{ArrowDown}')
    await expect.poll(focused).toBe('Exporteren')
    expect(parentRow(element).getAttribute('aria-expanded')).toBe('false')

    await userEvent.keyboard('{ArrowRight}')
    await expect.poll(focused).toBe('CSV')
    expect(parentRow(element).getAttribute('aria-expanded')).toBe('true')
    await userEvent.keyboard('{ArrowDown}')
    await expect.poll(focused).toBe('PDF')

    await userEvent.keyboard('{ArrowLeft}')
    await expect.poll(focused).toBe('Exporteren')
    expect(sub(element)).toBeNull()

    await userEvent.keyboard('{Enter}')
    await expect.poll(focused).toBe('CSV')
    await userEvent.keyboard('{Escape}')
    await expect.poll(focused).toBe('Exporteren')
    expect(sub(element)).toBeNull()
    expect(element.open).toBe(true)

    await userEvent.keyboard('{Escape}')
    await expect.poll(() => element.open).toBe(false)
    expect(deepActiveElement()).toBe(trigger(element))
  })

  it('sends the chosen row of a submenu and gives the focus back to the trigger', async () => {
    const element = await mount()
    const values: string[] = []
    element.addEventListener('lintje-action', (event) =>
      values.push((event as CustomEvent<{ value: string }>).detail.value),
    )
    trigger(element).focus()
    await userEvent.keyboard('{ArrowDown}{ArrowDown}{ArrowRight}')
    await expect.poll(focused).toBe('CSV')
    await userEvent.keyboard('{ArrowDown}{Enter}')
    await expect.poll(() => element.open).toBe(false)
    expect(values).toEqual(['pdf'])
    expect(deepActiveElement()).toBe(trigger(element))
  })

  it('opens with a click, and a click in the submenu chooses without the menu closing first', async () => {
    const element = await mount()
    const values: string[] = []
    element.addEventListener('lintje-action', (event) =>
      values.push((event as CustomEvent<{ value: string }>).detail.value),
    )
    await userEvent.click(trigger(element))
    await settle(element)
    await userEvent.click(parentRow(element))
    await settle(element)
    expect(sub(element)).not.toBeNull()
    // A row is never an action itself.
    expect(values).toEqual([])
    const csv = [...sub(element)!.querySelectorAll<HTMLElement>('.lintje-menu__row')][0]!
    await userEvent.click(csv)
    expect(values).toEqual(['csv'])
    expect(element.open).toBe(false)
  })

  it('opens under the pointer and closes when the pointer rests on another row', async () => {
    const element = await mount()
    await userEvent.click(trigger(element))
    await settle(element)
    await userEvent.hover(parentRow(element))
    await expect.poll(() => sub(element)).not.toBeNull()
    expect(parentRow(element).getAttribute('aria-expanded')).toBe('true')
    await userEvent.hover(parentRow(element, 'Delen'))
    await expect.poll(() => sub(element)?.textContent?.includes('Link kopiëren')).toBe(true)
    const plain = [...element.shadowRoot!.querySelectorAll<HTMLElement>('.lintje-menu__row')][0]!
    await userEvent.hover(plain)
    await expect.poll(() => sub(element)).toBeNull()
    expect(element.open).toBe(true)
  })

  it('stays open while the pointer crosses another row on its way into the submenu', async () => {
    const element = await mount()
    await userEvent.click(trigger(element))
    await settle(element)
    await userEvent.hover(parentRow(element))
    await expect.poll(() => sub(element)).not.toBeNull()
    // A plain row on the way: its hover starts the close, the submenu stops it.
    await userEvent.hover(element.shadowRoot!.querySelector<HTMLElement>('.lintje-menu__row')!)
    const into = sub(element)!.querySelector<HTMLElement>('.lintje-menu__row')!
    await userEvent.hover(into)
    await new Promise((resolve) => setTimeout(resolve, 500))
    expect(sub(element)).not.toBeNull()
  })

  it('leaves a submenu the keyboard is in when the pointer rests on another row', async () => {
    const element = await mount()
    trigger(element).focus()
    await userEvent.keyboard('{ArrowDown}{ArrowDown}{ArrowRight}')
    await expect.poll(focused).toBe('CSV')
    await userEvent.hover(parentRow(element, 'Delen'))
    await new Promise((resolve) => setTimeout(resolve, 300))
    expect(sub(element)?.textContent).toContain('CSV')
    expect(focused()).toBe('CSV')
  })

  it('toggles with a tap, which brings no hover', async () => {
    const element = await mount()
    element.open = true
    await settle(element)
    const row = parentRow(element)
    const tap = (): void => {
      row.dispatchEvent(new PointerEvent('pointerdown', { pointerType: 'touch', bubbles: true }))
      row.dispatchEvent(new MouseEvent('click', { detail: 1, bubbles: true }))
    }
    tap()
    await settle(element)
    expect(sub(element)).not.toBeNull()
    tap()
    await settle(element)
    expect(sub(element)).toBeNull()
  })

  it('stands beside its row, and on the left without room on the right', async () => {
    const right = await mount()
    right.open = true
    await settle(right)
    parentRow(right).click()
    await settle(right)
    const panel = (): DOMRect =>
      sub(right)!.shadowRoot!.querySelector('.lintje-popover')!.getBoundingClientRect()
    // Both panels slide in from 6 px higher: measure where they stand, not on the way.
    const roots = [right.shadowRoot!, sub(right)!.shadowRoot!]
    await Promise.all(roots.flatMap((root) => root.getAnimations().map((run) => run.finished)))
    const row = parentRow(right).getBoundingClientRect()
    await expect.poll(() => Math.round(panel().left)).toBe(Math.round(row.right))
    // Its first row is level with the row it opened from.
    const first = sub(right)!.querySelector('.lintje-menu__row')!.getBoundingClientRect()
    expect(Math.abs(first.top - row.top)).toBeLessThanOrEqual(1.5)
    document.body.replaceChildren()

    const left = await mount('position: fixed; top: 8px; right: 8px')
    left.placement = 'bottom-end'
    left.open = true
    await settle(left)
    parentRow(left).click()
    await settle(left)
    const flipped = sub(left)!.shadowRoot!.querySelector('.lintje-popover')!
    const leftRow = parentRow(left).getBoundingClientRect()
    await expect.poll(() => flipped.getBoundingClientRect().right).toBeLessThanOrEqual(leftRow.left)
    // Its rows' arrows point to where it stands.
    await expect.poll(() => parentRow(left).querySelector('.lintje-icon--flip-x')).not.toBeNull()
  })

  it('keeps off the viewport’s top edge when it lifts level with its row', async () => {
    const element = await mount('position: fixed; top: -96px; left: 8px')
    element.open = true
    await settle(element)
    // The row stands closer to the edge than the lift.
    expect(parentRow(element).getBoundingClientRect().top).toBeLessThan(13)
    parentRow(element).click()
    await settle(element)
    const panel = (): number =>
      sub(element)!.shadowRoot!.querySelector('.lintje-popover')!.getBoundingClientRect().top
    await expect.poll(panel).toBeGreaterThanOrEqual(8)
  })
})

describe('lintje-menu-button with a submenu, below 768 px', () => {
  it('takes the menu’s place under "Terug", which goes back to the row', async () => {
    await page.viewport(390, 844)
    await expect.poll(() => window.innerWidth).toBe(390)
    const element = await mount()
    trigger(element).focus()
    await userEvent.keyboard('{ArrowDown}{ArrowDown}{Enter}')
    await expect.poll(focused).toBe('Terug')
    expect(sub(element)).toBeNull()
    expect(q(element, '.lintje-menu__heading')?.textContent).toBe('Exporteren')
    await userEvent.keyboard('{ArrowDown}')
    await expect.poll(focused).toBe('CSV')

    await userEvent.keyboard('{Escape}')
    await expect.poll(focused).toBe('Exporteren')
    expect(element.open).toBe(true)

    await userEvent.click(parentRow(element))
    await expect.poll(focused).toBe('Terug')
    await userEvent.click(q(element, '.lintje-menu__back')!)
    await expect.poll(focused).toBe('Exporteren')
  })
})

describe('lintje-menu-button with a submenu, across 768 px', () => {
  it('keeps the submenu open, beside its row and with the focus in it', async () => {
    const element = await mount()
    trigger(element).focus()
    await userEvent.keyboard('{ArrowDown}{ArrowDown}{ArrowRight}')
    await expect.poll(focused).toBe('CSV')

    await page.viewport(390, 844)
    await expect.poll(focused).toBe('Terug')
    expect(element.open).toBe(true)

    await page.viewport(1280, 800)
    await expect.poll(focused).toBe('CSV')
    const panel = sub(element)!.shadowRoot!.querySelector('.lintje-popover')!
    await expect
      .poll(() => Math.round(panel.getBoundingClientRect().left))
      .toBe(Math.round(parentRow(element).getBoundingClientRect().right))
  })
})
