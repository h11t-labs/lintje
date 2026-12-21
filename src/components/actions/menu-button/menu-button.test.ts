/**
 * The menu button: the trigger's ARIA, the rows the arrows reach, and what choosing a row sends.
 * happy-dom has no layout, so the popover's place is not checked here (`popover.test.ts` is).
 */
import { describe, expect, it } from 'vitest'
import './menu-button'
import type { LintjeMenuButton, MenuEntry } from './menu-button'

const ITEMS: MenuEntry[] = [
  { value: 'dupliceren', label: 'Dupliceren', icon: 'functioneel-kopieren' },
  { value: 'exporteren', label: 'Exporteren', href: '/export?formaat=csv', hint: 'CSV' },
  { value: 'overdragen', label: 'Overdragen', disabled: true, reason: 'Alleen de eigenaar' },
  'separator',
  { value: 'verwijderen', label: 'Verwijderen', danger: true },
]

async function mount(props: Partial<LintjeMenuButton> = {}): Promise<LintjeMenuButton> {
  const element = Object.assign(document.createElement('lintje-menu-button'), {
    label: 'Acties',
    items: ITEMS,
    ...props,
  })
  document.body.append(element)
  await element.updateComplete
  return element
}

const trigger = (element: LintjeMenuButton): HTMLButtonElement =>
  element.shadowRoot!.querySelector('.lintje-menu-button__trigger')!
const rows = (element: LintjeMenuButton): HTMLElement[] => [
  ...element.shadowRoot!.querySelectorAll<HTMLElement>('[role="menuitem"]'),
]

describe('lintje-menu-button', () => {
  it('still draws only its icon without a label, named by accessible-name (deprecated)', async () => {
    const element = await mount({
      label: '',
      leadingIcon: 'functioneel-filters',
      accessibleName: 'Weergave',
      variant: 'tertiary',
    })
    const trigger = element.shadowRoot!.querySelector('button')!
    expect(trigger.classList.contains('lintje-menu-button__trigger--square')).toBe(true)
    expect(trigger.getAttribute('aria-label')).toBe('Weergave')
    expect(trigger.querySelector('.lintje-button__label')).toBeNull()
  })

  it('still takes its name from the old `accessible-label`, and `accessible-name` wins', async () => {
    const element = await mount({ label: '1×' })
    element.setAttribute('accessible-label', 'Afspeelsnelheid 1×')
    await element.updateComplete
    const trigger = element.shadowRoot!.querySelector('button')!
    expect(trigger.getAttribute('aria-label')).toBe('Afspeelsnelheid 1×')
    element.accessibleName = 'Snelheid 1×'
    await element.updateComplete
    expect(trigger.getAttribute('aria-label')).toBe('Snelheid 1×')
  })

  it('names its menu on the trigger and opens it on a click', async () => {
    const element = await mount()
    const button = trigger(element)
    expect(button.getAttribute('aria-haspopup')).toBe('menu')
    expect(button.getAttribute('aria-expanded')).toBe('false')
    const popover = element.shadowRoot!.querySelector('lintje-popover')!
    expect(button.getAttribute('aria-controls')).toBe(popover.id)

    button.click()
    await element.updateComplete
    expect(element.open).toBe(true)
    expect(button.getAttribute('aria-expanded')).toBe('true')
    expect(popover.getAttribute('panel-role')).toBe('menu')
  })

  it('draws rows, a link row, a disabled row and the separator', async () => {
    const element = await mount({ open: true })
    const all = rows(element)
    expect(all.map((row) => row.querySelector('.lintje-menu__label')!.textContent)).toEqual([
      'Dupliceren',
      'Exporteren',
      'Overdragen',
      'Verwijderen',
    ])
    expect(all[1]!.querySelector('.lintje-menu__hint')!.textContent).toBe('CSV')
    expect(all[1]!.tagName).toBe('A')
    expect(all[1]!.getAttribute('href')).toBe('/export?formaat=csv')
    expect(all[2]!.getAttribute('aria-disabled')).toBe('true')
    expect(all[3]!.classList.contains('is-danger')).toBe(true)
    expect(element.shadowRoot!.querySelectorAll('[role="separator"]')).toHaveLength(1)
  })

  it('draws a shortcut as framed keys at the end of the row', async () => {
    const element = await mount({
      open: true,
      items: [{ value: 'opslaan', label: 'Opslaan', keys: ['Ctrl', 'S'] }],
    })
    const keys = [...rows(element)[0]!.querySelectorAll('.lintje-menu__keys kbd.lintje-key')]
    expect(keys.map((key) => key.textContent)).toEqual(['Ctrl', 'S'])
  })

  it('sends the value and closes when a row is chosen', async () => {
    const element = await mount({ open: true })
    const actions: string[] = []
    element.addEventListener('lintje-action', (event) =>
      actions.push((event as CustomEvent<{ value: string }>).detail.value),
    )
    rows(element)[0]!.click()
    await element.updateComplete
    expect(actions).toEqual(['dupliceren'])
    expect(element.open).toBe(false)
  })

  it('sends lintje-navigate for a plain click on a link row, nothing for a disabled row', async () => {
    const element = await mount({ open: true })
    const heard: string[] = []
    element.addEventListener('lintje-navigate', (event) =>
      heard.push((event as CustomEvent<{ href: string }>).detail.href),
    )
    element.addEventListener('lintje-action', (event) =>
      heard.push((event as CustomEvent<{ value: string }>).detail.value),
    )
    const click = new MouseEvent('click', { bubbles: true, cancelable: true, button: 0 })
    rows(element)[1]!.dispatchEvent(click)
    expect(click.defaultPrevented).toBe(false)
    expect(heard).toEqual(['exporteren', '/export?formaat=csv'])

    element.open = true
    await element.updateComplete
    heard.length = 0
    rows(element)[2]!.click()
    expect(heard).toEqual([])
  })

  it('closes on the popover’s Escape and keeps that event inside', async () => {
    const element = await mount({ open: true })
    let escaped = 0
    document.addEventListener('lintje-close', () => escaped++, { once: true })
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await element.updateComplete
    expect(element.open).toBe(false)
    expect(escaped).toBe(0)
  })

  it('keeps a disabled trigger in the tab order and refuses to open', async () => {
    const element = await mount({ disabled: true })
    const button = trigger(element)
    expect(button.disabled).toBe(false)
    expect(button.getAttribute('aria-disabled')).toBe('true')
    expect(button.classList.contains('is-disabled')).toBe(true)
    button.click()
    button.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }))
    await element.updateComplete
    expect(element.open).toBe(false)
  })

  it('reads why the trigger is disabled with it, only while disabled and not busy', async () => {
    const element = await mount({ disabled: true, reason: 'Kies eerst een zaak.' })
    const why = () => trigger(element).getAttribute('aria-describedby')
    expect(element.shadowRoot!.getElementById(why()!)?.textContent).toBe('Kies eerst een zaak.')
    element.busyLabel = 'Bezig'
    await element.updateComplete
    expect(why()).toBeNull()
    element.busyLabel = ''
    element.disabled = false
    await element.updateComplete
    expect(why()).toBeNull()
  })

  it('takes a focus on the host on its first button: the trigger, or a split own half', async () => {
    const plain = await mount()
    plain.focus()
    expect(plain.shadowRoot!.activeElement).toBe(trigger(plain))
    const split = await mount({ split: true, label: 'Downloaden', action: 'docx' })
    split.focus()
    expect(split.shadowRoot!.activeElement).toBe(
      split.shadowRoot!.querySelector('.lintje-menu-button__main'),
    )
  })

  it('puts the disabled row with its reason in a tooltip the arrows reach', async () => {
    const element = await mount({ open: true })
    const disabled = rows(element)[2]!
    expect(disabled.closest('lintje-tooltip')?.getAttribute('text')).toBe('Alleen de eigenaar')
    rows(element)[1]!.focus()
    const menu = element.shadowRoot!.querySelector('.lintje-menu')!
    menu.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }))
    expect(element.shadowRoot!.activeElement).toBe(disabled)
  })

  const classes = (element: LintjeMenuButton): string[] => [...trigger(element).classList]
  // One icon and no arrow: the square holds only what names it.
  const icons = (element: LintjeMenuButton): number =>
    trigger(element).querySelectorAll('.lintje-button__icon').length

  it.each(['primary', 'secondary', 'tertiary'] as const)(
    'draws %s as the same look with text and as an icon',
    async (variant) => {
      const text = await mount({ variant })
      const square = await mount({ variant, iconOnly: true })
      expect(classes(text)).toContain(`lintje-button--${variant}`)
      expect(classes(square)).toContain(`lintje-button--${variant}`)
    },
  )

  it('draws the three dots alone with icon-only, named by its label', async () => {
    const element = await mount({ iconOnly: true, label: 'Meer acties' })
    expect(classes(element)).toContain('lintje-menu-button__trigger--square')
    expect(trigger(element).getAttribute('aria-label')).toBe('Meer acties')
    expect(trigger(element).hasAttribute('title')).toBe(false)
    expect(trigger(element).closest('lintje-tooltip')!.getAttribute('text')).toBe('Meer acties')
    expect(trigger(element).querySelector('.lintje-button__label')).toBeNull()
    expect(icons(element)).toBe(1)
  })

  it('draws its leading icon alone with icon-only, named by its label', async () => {
    const element = await mount({
      iconOnly: true,
      label: 'Weergave',
      leadingIcon: 'functioneel-filters',
    })
    expect(trigger(element).getAttribute('aria-label')).toBe('Weergave')
    expect(icons(element)).toBe(1)
  })

  it('takes a regular size, and compact with size', async () => {
    const regular = await mount({ iconOnly: true })
    const compact = await mount({ iconOnly: true, size: 'compact' })
    expect(classes(regular)).not.toContain('lintje-button--compact')
    expect(classes(compact)).toContain('lintje-button--compact')
  })

  it('draws both halves of a split button compact with size', async () => {
    const element = await mount({ split: true, size: 'compact', action: 'csv' })
    const buttons = [...element.shadowRoot!.querySelectorAll('.lintje-menu-button__split > button')]
    expect(buttons.every((button) => button.classList.contains('lintje-button--compact'))).toBe(
      true,
    )
  })

  it('keeps the label of a split button with icon-only but no icon of its own', async () => {
    const element = await mount({ split: true, iconOnly: true, action: 'csv', label: 'Exporteren' })
    const main = element.shadowRoot!.querySelector('.lintje-menu-button__main')!
    expect(main.classList.contains('lintje-menu-button__main--square')).toBe(false)
    expect(main.querySelector('.lintje-button__label')?.textContent).toBe('Exporteren')
  })

  it('still draws the deprecated `icon` as icon-only', async () => {
    const element = await mount({ icon: true, label: 'Meer acties' })
    expect(classes(element)).toContain('lintje-menu-button__trigger--square')
    expect(classes(element)).toContain('lintje-button--secondary')
    expect(trigger(element).getAttribute('aria-label')).toBe('Meer acties')
    expect(icons(element)).toBe(1)
  })

  it('still draws the deprecated `flat` as a compact tertiary', async () => {
    const element = await mount({ variant: 'flat' })
    expect(classes(element)).toContain('lintje-button--tertiary')
    expect(classes(element)).toContain('lintje-button--compact')
    expect(trigger(element).querySelector('.lintje-button__label')?.textContent).toBe('Acties')
  })

  it('draws the deprecated `icon variant="flat"` as the tertiary, no longer outlined', async () => {
    const element = await mount({ icon: true, variant: 'flat', label: 'Meer acties' })
    expect(classes(element)).toContain('lintje-button--tertiary')
    expect(classes(element)).toContain('lintje-button--compact')
    expect(classes(element)).toContain('lintje-menu-button__trigger--square')
  })

  it('places the menu by the trigger, not by the busy sentence beside it', async () => {
    const element = await mount()
    const popover = element.shadowRoot!.querySelector('lintje-popover')!
    expect(popover.previousElementSibling).toBe(trigger(element))
  })

  it('draws switches and a choice under a heading as a named group', async () => {
    const element = await mount({
      open: true,
      items: [
        { value: 'ondertiteling', label: 'Ondertiteling', checked: false, hint: 'C' },
        'separator',
        { heading: 'Afspeelsnelheid' },
        { value: '1', label: '1×', checked: true, radio: true },
        { value: '2', label: '2×', checked: false, radio: true },
      ],
    })
    const root = element.shadowRoot!
    const box = root.querySelector('[role="menuitemcheckbox"]')!
    expect(box.getAttribute('aria-checked')).toBe('false')
    // Unchecked keeps the slot, so the labels stay in line.
    expect(box.querySelector('.lintje-menu__slot')).not.toBeNull()
    const group = root.querySelector('[role="group"]')!
    const heading = root.getElementById(group.getAttribute('aria-labelledby')!)!
    expect(heading.textContent!.trim()).toBe('Afspeelsnelheid')
    const radios = [...group.querySelectorAll('[role="menuitemradio"]')]
    expect(radios.map((row) => row.getAttribute('aria-checked'))).toEqual(['true', 'false'])
    // One of a choice is a radio's circle, filled when chosen; a switch is a check.
    expect(
      radios.map((row) =>
        row.querySelector('.lintje-menu__radio')!.classList.contains('is-checked'),
      ),
    ).toEqual([true, false])

    const sent: string[] = []
    element.addEventListener('lintje-action', (event) =>
      sent.push((event as CustomEvent<{ value: string }>).detail.value),
    )
    ;(radios[1] as HTMLElement).click()
    expect(sent).toEqual(['2'])
  })

  it('keeps the icon of a choice and marks the chosen one with a check at the end', async () => {
    const element = await mount({
      open: true,
      items: [
        { value: 'a', label: 'Lijst', icon: 'functioneel-vinkje', checked: true, radio: true },
        { value: 'b', label: 'Kaart', icon: 'functioneel-vinkje', checked: false, radio: true },
      ],
    })
    const rows = [...element.shadowRoot!.querySelectorAll('[role="menuitemradio"]')]
    expect(rows.map((row) => row.getAttribute('aria-checked'))).toEqual(['true', 'false'])
    expect(rows.map((row) => row.querySelector('.lintje-menu__radio'))).toEqual([null, null])
    expect(rows[0]!.lastElementChild!.classList.contains('lintje-menu__check')).toBe(true)
    // Nothing stands in line behind it, so the other rows keep no room for a check.
    expect(rows[1]!.lastElementChild!.classList.contains('lintje-menu__label')).toBe(true)
  })

  it("sends its action from a split button's own half, and only turns its icon while busy", async () => {
    const element = await mount({
      split: true,
      label: 'Downloaden',
      action: 'docx',
      leadingIcon: 'functioneel-downloaden',
    })
    const sent: string[] = []
    element.addEventListener('lintje-action', (event) =>
      sent.push((event as CustomEvent<{ value: string }>).detail.value),
    )
    const main = element.shadowRoot!.querySelector<HTMLButtonElement>('.lintje-menu-button__main')!
    main.click()
    expect(sent).toEqual(['docx'])
    element.busyLabel = 'Het Word-document wordt gemaakt'
    await element.updateComplete
    expect(main.querySelector('.lintje-menu-button__busy')).not.toBeNull()
    expect(main.getAttribute('aria-busy')).toBe('true')
    // The sentence is for the screen reader; the button keeps its colours and nothing moves.
    expect(
      element.shadowRoot!.querySelector('[role="status"]')!.classList.contains('visually-hidden'),
    ).toBe(true)
    expect(main.classList.contains('is-disabled')).toBe(false)
    main.click()
    expect(sent).toEqual(['docx'])
  })

  it('makes both halves of a split button aria-disabled while busy, and neither otherwise', async () => {
    const element = await mount({ split: true, label: 'Downloaden', action: 'docx' })
    const halves = (): HTMLButtonElement[] => [
      ...element.shadowRoot!.querySelectorAll<HTMLButtonElement>(
        '.lintje-menu-button__split > button',
      ),
    ]
    expect(halves()).toHaveLength(2)
    expect(halves().map((half) => half.hasAttribute('aria-disabled'))).toEqual([false, false])
    element.busyLabel = 'Het Word-document wordt gemaakt'
    await element.updateComplete
    expect(halves().map((half) => half.getAttribute('aria-disabled'))).toEqual(['true', 'true'])
    expect(halves().map((half) => half.classList.contains('is-disabled'))).toEqual([false, false])
    element.busyLabel = ''
    await element.updateComplete
    expect(halves().map((half) => half.hasAttribute('aria-disabled'))).toEqual([false, false])
  })

  it("turns off only a split button's own half with action-disabled", async () => {
    const element = await mount({
      split: true,
      variant: 'primary',
      label: 'Versturen',
      action: 'send',
      actionDisabled: true,
    })
    const sent: string[] = []
    element.addEventListener('lintje-action', (event) =>
      sent.push((event as CustomEvent<{ value: string }>).detail.value),
    )
    const main = element.shadowRoot!.querySelector<HTMLButtonElement>('.lintje-menu-button__main')!
    main.click()
    expect(sent).toEqual([])
    expect(main.getAttribute('aria-disabled')).toBe('true')
    const arrow = trigger(element)
    expect(arrow.hasAttribute('aria-disabled')).toBe(false)
    // Beside the grey half the arrow is no longer the strongest fill.
    expect(arrow.classList.contains('lintje-button--secondary')).toBe(true)
    arrow.click()
    await element.updateComplete
    expect(element.open).toBe(true)
  })

  it("draws a split button's own half as its icon alone with icon-only, named by the label", async () => {
    const element = await mount({
      split: true,
      label: 'Versturen',
      action: 'send',
      leadingIcon: 'functioneel-verzenden',
      iconOnly: true,
    })
    const main = element.shadowRoot!.querySelector<HTMLButtonElement>('.lintje-menu-button__main')!
    expect(main.classList.contains('lintje-menu-button__main--square')).toBe(true)
    expect(main.getAttribute('aria-label')).toBe('Versturen')
    expect(main.querySelector('.lintje-button__label')).toBeNull()
    expect(trigger(element).getAttribute('aria-label')).toBe('Meer bij Versturen')
  })

  it('opens its own content as a panel without items, and gives it the focus', async () => {
    const element = await mount({
      split: true,
      label: 'Versturen',
      action: 'send',
      accessibleName: 'Opties bij versturen',
      items: [],
    })
    const panel = Object.assign(document.createElement('div'), { tabIndex: -1 })
    element.append(panel)
    const arrow = trigger(element)
    expect(arrow.getAttribute('aria-haspopup')).toBe('dialog')
    // The arrow keys belong to a menu: on a panel's button they open nothing.
    arrow.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }))
    await element.updateComplete
    expect(element.open).toBe(false)
    arrow.click()
    await element.updateComplete
    const popover = element.shadowRoot!.querySelector('lintje-popover')!
    await popover.updateComplete
    await element.updateComplete
    expect(popover.getAttribute('panel-role')).toBe('dialog')
    expect(element.shadowRoot!.querySelector('.lintje-menu')).toBeNull()
    expect(element.shadowRoot!.querySelector('lintje-popover > slot')).not.toBeNull()
    expect(document.activeElement).toBe(panel)
  })

  it('shows the spinner and the sentence in a status beside a disabled trigger while busy', async () => {
    const element = await mount({ open: true })
    const status = element.shadowRoot!.querySelector('[role="status"]')!
    expect(status.textContent!.trim()).toBe('')
    element.busyLabel = 'Het Word-document wordt gemaakt'
    await element.updateComplete
    expect(status.querySelector('lintje-spinner')).not.toBeNull()
    expect(status.textContent!.trim()).toBe('Het Word-document wordt gemaakt')
    expect(trigger(element).getAttribute('aria-disabled')).toBe('true')
    expect(element.open).toBe(false)
    trigger(element).click()
    await element.updateComplete
    expect(element.open).toBe(false)
  })

  it('is busy with busy alone: aria-busy, refuses to open, the ring without a sentence', async () => {
    const element = await mount({ open: true })
    element.busy = true
    await element.updateComplete
    expect(element.open).toBe(false)
    expect(trigger(element).getAttribute('aria-disabled')).toBe('true')
    expect(trigger(element).getAttribute('aria-busy')).toBe('true')
    const status = element.shadowRoot!.querySelector('[role="status"]')!
    expect(status.querySelector('lintje-spinner')).not.toBeNull()
    expect(status.textContent!.trim()).toBe('')
    trigger(element).click()
    await element.updateComplete
    expect(element.open).toBe(false)
    element.busyLabel = 'Het Word-document wordt gemaakt'
    await element.updateComplete
    expect(status.textContent!.trim()).toBe('Het Word-document wordt gemaakt')
  })

  it('keeps the colours of a busy trigger, and greys it only when disabled', async () => {
    for (const props of [{ busyLabel: 'Bezig' }, { busy: true }]) {
      const element = await mount(props)
      const button = trigger(element)
      expect(button.classList.contains('is-working')).toBe(true)
      expect(button.classList.contains('is-disabled')).toBe(false)
      expect(button.getAttribute('aria-disabled')).toBe('true')
      expect(button.getAttribute('aria-busy')).toBe('true')
      button.click()
      await element.updateComplete
      expect(element.open).toBe(false)
    }
    const both = trigger(await mount({ busy: true, disabled: true }))
    expect(both.classList.contains('is-disabled')).toBe(true)
    expect(both.classList.contains('is-working')).toBe(false)
  })

  it("turns a split button's icon into the ring with busy alone", async () => {
    const element = await mount({ split: true, label: 'Downloaden', action: 'docx', busy: true })
    const main = element.shadowRoot!.querySelector('.lintje-menu-button__main')!
    expect(main.querySelector('.lintje-menu-button__busy')).not.toBeNull()
    expect(main.getAttribute('aria-busy')).toBe('true')
  })
})

describe('a row with items', () => {
  it('draws a row with items as a menuitem that opens a submenu, never an action', async () => {
    const element = await mount({
      items: [
        { value: 'export', label: 'Exporteren', items: [{ value: 'csv', label: 'CSV' }] },
        { value: 'leeg', label: 'Leeg', items: ['separator'] },
      ],
    })
    const sent: string[] = []
    element.addEventListener('lintje-action', (event) =>
      sent.push((event as CustomEvent<{ value: string }>).detail.value),
    )
    element.open = true
    await element.updateComplete
    const [parent, empty] = rows(element)
    expect(parent!.getAttribute('aria-haspopup')).toBe('menu')
    expect(parent!.getAttribute('aria-expanded')).toBe('false')
    // Without a row to open, `items` is no submenu.
    expect(empty!.hasAttribute('aria-haspopup')).toBe(false)
    parent!.click()
    await element.updateComplete
    expect(parent!.getAttribute('aria-expanded')).toBe('true')
    expect(sent).toEqual([])
  })
})
