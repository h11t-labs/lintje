/**
 * The modal keeps the keyboard inside while it is open and gives the focus back.
 *
 * happy-dom moves no focus on Tab, so a Tab is a dispatched `keydown`: where the
 * trap wraps, it prevents the default and moves the focus itself; in the middle
 * it leaves the step to the browser.
 */
import { afterEach, describe, expect, it, vi } from 'vitest'
import './modal'
import type { LintjeModal } from './modal'
import { deepActiveElement, tabbables } from '../../../core/focus'

let opener: HTMLButtonElement
let modal: LintjeModal

async function open(): Promise<LintjeModal> {
  opener = document.createElement('button')
  opener.textContent = 'Vergroot'
  document.body.append(opener)
  opener.focus()
  modal = document.createElement('lintje-modal') as LintjeModal
  modal.heading = 'Aanvragen per uur'
  modal.csv = true
  modal.png = true
  modal.innerHTML = '<button id="inside">In de inhoud</button>'
  modal.addEventListener('lintje-close', () => {
    modal.open = false
  })
  document.body.append(modal)
  modal.open = true
  await modal.updateComplete
  // The footer buttons render their own shadow roots.
  await Promise.all(
    Array.from(
      modal.shadowRoot!.querySelectorAll<HTMLElement & { updateComplete: Promise<unknown> }>(
        'lintje-button',
      ),
      (button) => button.updateComplete,
    ),
  )
  return modal
}

afterEach(() => {
  modal.remove()
  opener.remove()
})

function tab(shiftKey = false): KeyboardEvent {
  const event = new KeyboardEvent('keydown', {
    key: 'Tab',
    shiftKey,
    bubbles: true,
    composed: true,
    cancelable: true,
  })
  ;(deepActiveElement() ?? document.body).dispatchEvent(event)
  return event
}

const closeButton = (): HTMLElement =>
  modal.shadowRoot!.querySelector('.lintje-modal__close') as HTMLElement
const lastButton = (): HTMLElement => {
  const buttons = modal.shadowRoot!.querySelectorAll('lintje-button')
  return buttons[buttons.length - 1]!.shadowRoot!.querySelector('button') as HTMLElement
}

describe('lintje-modal', () => {
  it('without a heading: named "Venster", no empty heading, and a warning', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    opener = document.createElement('button')
    try {
      modal = Object.assign(document.createElement('lintje-modal'), { open: true })
      document.body.append(modal)
      await modal.updateComplete
      const dialog = modal.shadowRoot!.querySelector('[role="dialog"]')!
      expect(dialog.getAttribute('aria-label')).toBe('Venster')
      expect(dialog.hasAttribute('aria-labelledby')).toBe(false)
      expect(modal.shadowRoot!.querySelector('h2')).toBeNull()
      expect(warn).toHaveBeenCalledOnce()
    } finally {
      warn.mockRestore()
    }
  })

  it('is named by its heading', async () => {
    await open()
    const root = modal.shadowRoot!
    const dialog = root.querySelector('[role="dialog"]')!
    expect(dialog.hasAttribute('aria-label')).toBe(false)
    expect(root.getElementById(dialog.getAttribute('aria-labelledby')!)!.textContent).toBe(
      'Aanvragen per uur',
    )
  })

  it('has no download buttons and no footer unless it is given them', async () => {
    opener = document.createElement('button')
    document.body.append(opener)
    modal = Object.assign(document.createElement('lintje-modal'), {
      heading: 'Over deze cijfers',
      open: true,
    })
    modal.innerHTML = '<p>Over deze cijfers</p>'
    document.body.append(modal)
    await modal.updateComplete
    expect(modal.shadowRoot!.querySelectorAll('lintje-button')).toHaveLength(0)
    expect(modal.shadowRoot!.querySelector<HTMLElement>('.lintje-modal__footer')!.hidden).toBe(true)
  })

  it('draws its title as a heading, and names each download by its word first', async () => {
    await open()
    expect(modal.shadowRoot!.querySelector('h2')?.textContent).toBe('Aanvragen per uur')
    const buttons = [...modal.shadowRoot!.querySelectorAll('lintje-button')]
    expect(buttons.map((button) => button.textContent?.trim())).toEqual(['CSV', 'PNG'])
    const names = buttons.map((button) =>
      button.shadowRoot!.querySelector('button')!.getAttribute('aria-label'),
    )
    expect(names).toEqual(['CSV downloaden', 'PNG downloaden'])
  })

  it('names its close button after what it closes', async () => {
    await open()
    expect(closeButton().getAttribute('aria-label')).toBe('Aanvragen per uur sluiten')
    modal.heading = ''
    await modal.updateComplete
    expect(closeButton().getAttribute('aria-label')).toBe('Venster sluiten')
  })
})

describe('lintje-modal clicks', () => {
  it('lets a click inside reach the host, and closes only on the scrim', async () => {
    await open()
    const closes: unknown[] = []
    modal.addEventListener('lintje-close', (event) => closes.push((event as CustomEvent).detail))
    const heard: EventTarget[] = []
    const listen = (event: Event): number => heard.push(event.target!)
    document.addEventListener('click', listen)
    try {
      const inside = modal.querySelector<HTMLElement>('#inside')!
      inside.click()
      expect(heard).toEqual([inside])
      expect(closes).toEqual([])
      // Pressed in the window, let go on the scrim: the click lands on the scrim.
      const scrim = modal.shadowRoot!.querySelector<HTMLElement>('.lintje-modal__scrim')!
      modal
        .shadowRoot!.querySelector('.lintje-modal')!
        .dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, composed: true }))
      scrim.click()
      expect(closes).toEqual([])
      scrim.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, composed: true }))
      scrim.click()
      expect(closes).toEqual([{ reason: 'scrim' }])
    } finally {
      document.removeEventListener('click', listen)
    }
  })

  it('asks to close from its close button, with the reason', async () => {
    await open()
    const closes: unknown[] = []
    modal.addEventListener('lintje-close', (event) => closes.push((event as CustomEvent).detail))
    closeButton().click()
    expect(closes).toEqual([{ reason: 'button' }])
  })
})

describe('lintje-modal focus', () => {
  it('moves the focus in when it opens', async () => {
    await open()
    expect(deepActiveElement()).toBe(modal.shadowRoot!.querySelector('.lintje-modal'))
  })

  it('gives the focus to a slotted element with autofocus', async () => {
    opener = document.createElement('button')
    document.body.append(opener)
    modal = document.createElement('lintje-modal') as LintjeModal
    modal.heading = 'Aanvragen per uur'
    modal.innerHTML = '<input id="field"><button id="chosen" autofocus>Kies</button>'
    document.body.append(modal)
    modal.open = true
    await modal.updateComplete
    await new Promise((resolve) => setTimeout(resolve))
    expect(deepActiveElement()).toBe(modal.querySelector('#chosen'))
  })

  it('counts the slotted content and the buttons inside shadow roots, in reading order', async () => {
    await open()
    const order = tabbables(modal.shadowRoot!.querySelector('.lintje-modal')!)
    expect(order).toEqual([
      closeButton(),
      modal.querySelector('#inside'),
      ...Array.from(modal.shadowRoot!.querySelectorAll('lintje-button'), (button) =>
        button.shadowRoot!.querySelector('button'),
      ),
    ])
    expect(order).toHaveLength(4)
  })

  it('wraps Tab from the last control to the first', async () => {
    await open()
    lastButton().focus()
    const event = tab()
    expect(event.defaultPrevented).toBe(true)
    expect(deepActiveElement()).toBe(closeButton())
  })

  it('wraps Shift+Tab from the first control to the last', async () => {
    await open()
    closeButton().focus()
    const event = tab(true)
    expect(event.defaultPrevented).toBe(true)
    expect(deepActiveElement()).toBe(lastButton())
  })

  it('leaves a step in the middle — into the slotted content — to the browser', async () => {
    await open()
    closeButton().focus()
    expect(tab().defaultPrevented).toBe(false)
  })

  it('pulls focus that lands outside back in', async () => {
    await open()
    opener.focus()
    expect(modal.shadowRoot!.contains(deepActiveElement())).toBe(true)
  })

  it('closes with Escape and gives the focus back to the opener', async () => {
    await open()
    const reasons: unknown[] = []
    modal.addEventListener('lintje-close', (event) =>
      reasons.push((event as CustomEvent<{ reason: string }>).detail.reason),
    )
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await modal.updateComplete
    expect(reasons).toEqual(['escape'])
    expect(modal.open).toBe(false)
    expect(deepActiveElement()).toBe(opener)
  })
})
