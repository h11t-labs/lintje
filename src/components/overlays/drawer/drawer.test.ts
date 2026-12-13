/**
 * The drawer: closed it draws nothing; open it is a modal dialog that asks to be closed,
 * blocks that while busy, moves the focus in and gives it back. How Tab wraps and how two
 * dialogs stack is the focus trap's (`shared/focus-trap.test.ts`). happy-dom has no layout
 * or motion.
 */
import { afterEach, describe, expect, it, vi } from 'vitest'
import './drawer'
import '../../actions/button/button'
import type { LintjeButton } from '../../actions/button/button'
import type { LintjeDrawer } from './drawer'
import { deepActiveElement } from '../../shared/focus-trap'
import '../../inputs/multiselect/multiselect'
import '../../inputs/date-range/date-range'
import '../toggletip/toggletip'
import '../../feedback/toast/toast'

async function mount(props: Partial<LintjeDrawer> = {}, body = ''): Promise<LintjeDrawer> {
  const element = Object.assign(document.createElement('lintje-drawer'), {
    heading: 'Betrokkene',
    ...props,
  })
  element.innerHTML = body
  document.body.append(element)
  await element.updateComplete
  return element
}

function listen(element: LintjeDrawer): string[] {
  const reasons: string[] = []
  element.addEventListener('lintje-close', (event) =>
    reasons.push((event as CustomEvent<{ reason: string }>).detail.reason),
  )
  return reasons
}

describe('lintje-drawer', () => {
  afterEach(() => {
    document.body.innerHTML = ''
    document.body.style.overflow = ''
  })

  it('names the dialog "Zijpaneel" without a heading, and warns', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const element = await mount({ heading: '', open: true })
    const dialog = element.shadowRoot!.querySelector('[role="dialog"]')!
    expect(dialog.getAttribute('aria-label')).toBe('Zijpaneel')
    expect(dialog.hasAttribute('aria-labelledby')).toBe(false)
    expect(dialog.querySelector('h2')).toBeNull()
    expect(warn).toHaveBeenCalledOnce()
    warn.mockRestore()

    const named = await mount({ open: true })
    const titled = named.shadowRoot!.querySelector('[role="dialog"]')!
    expect(titled.getAttribute('aria-labelledby')).toBe('lintje-drawer-title')
    expect(titled.hasAttribute('aria-label')).toBe(false)
  })

  it('draws nothing while closed and a labelled modal dialog while open', async () => {
    const closed = await mount()
    expect(closed.shadowRoot!.querySelector('[role="dialog"]')).toBeNull()

    const open = await mount({ open: true })
    const dialog = open.shadowRoot!.querySelector('[role="dialog"]')!
    expect(dialog.getAttribute('aria-modal')).toBe('true')
    const title = open.shadowRoot!.getElementById(dialog.getAttribute('aria-labelledby')!)!
    expect(title.textContent).toBe('Betrokkene')
    expect(document.body.style.overflow).toBe('hidden')
  })

  it('asks to be closed on Escape, the close button and the scrim', async () => {
    const element = await mount({ open: true })
    const reasons = listen(element)
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    element.shadowRoot!.querySelector<HTMLElement>('.lintje-drawer__close')!.click()
    element.shadowRoot!.querySelector<HTMLElement>('.lintje-drawer__scrim')!.click()
    expect(reasons).toEqual(['escape', 'button', 'scrim'])
    expect(element.open).toBe(true)
  })

  it('does not ask while busy, and disables its close button', async () => {
    const element = await mount({ open: true, busy: true })
    const reasons = listen(element)
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    element.shadowRoot!.querySelector<HTMLElement>('.lintje-drawer__scrim')!.click()
    element.shadowRoot!.querySelector<HTMLElement>('.lintje-drawer__close')!.click()
    expect(reasons).toEqual([])
    const close = element.shadowRoot!.querySelector('.lintje-drawer__close')!
    expect(close.getAttribute('aria-disabled')).toBe('true')
    expect(close.hasAttribute('disabled')).toBe(false)
    expect(element.shadowRoot!.querySelector('[role="dialog"]')!.getAttribute('aria-busy')).toBe(
      'true',
    )
  })

  it('while busy: the answer turns busy, the rest disabled, and all comes back', async () => {
    const element = await mount(
      { open: true },
      '<lintje-button slot="footer" variant="tertiary">Annuleren</lintje-button>' +
        '<lintje-button slot="footer" variant="primary">Opslaan</lintje-button>',
    )
    const [cancel, save] = element.querySelectorAll<LintjeButton>('lintje-button')
    element.busy = true
    await element.updateComplete
    expect(save!.busy).toBe(true)
    expect(cancel!.disabled).toBe(true)
    element.busy = false
    await element.updateComplete
    expect(save!.busy).toBe(false)
    expect(cancel!.disabled).toBe(false)
  })

  it('leaves a button the host set busy or disabled itself to the host', async () => {
    const element = await mount(
      { open: true },
      '<lintje-button slot="footer" variant="tertiary">Annuleren</lintje-button>' +
        '<lintje-button slot="footer" variant="primary">Opslaan</lintje-button>',
    )
    const [cancel, save] = element.querySelectorAll<LintjeButton>('lintje-button')
    element.busy = save!.busy = cancel!.disabled = true
    await element.updateComplete
    element.busy = save!.busy = cancel!.disabled = false
    await element.updateComplete
    expect(save!.busy).toBe(false)
    expect(cancel!.disabled).toBe(false)
  })

  it('shows the subtitle under the title only when there is one', async () => {
    const without = await mount({ open: true })
    expect(without.shadowRoot!.querySelector('.lintje-drawer__subtitle')).toBeNull()
    const withLine = await mount({ open: true, subtitle: 'Melding 2026-0412' })
    expect(withLine.shadowRoot!.querySelector('.lintje-drawer__subtitle')!.textContent).toBe(
      'Melding 2026-0412',
    )
  })

  it('hides the footer until something is slotted into it', async () => {
    const empty = await mount({ open: true })
    expect(empty.shadowRoot!.querySelector<HTMLElement>('.lintje-drawer__footer')!.hidden).toBe(
      true,
    )
    const full = await mount({ open: true }, '<button slot="footer">Opslaan</button>')
    await new Promise((resolve) => setTimeout(resolve))
    await full.updateComplete
    expect(full.shadowRoot!.querySelector<HTMLElement>('.lintje-drawer__footer')!.hidden).toBe(
      false,
    )
  })

  it('puts buttons in `actions` in the button row, and holds them while busy', async () => {
    const element = await mount(
      { open: true },
      '<lintje-button slot="actions" variant="tertiary">Annuleren</lintje-button>' +
        '<lintje-button slot="actions" variant="primary">Opslaan</lintje-button>',
    )
    await new Promise((resolve) => setTimeout(resolve))
    await element.updateComplete
    const actions = element.shadowRoot!.querySelector<HTMLElement>(
      '.lintje-drawer__actions:has(slot[name="actions"])',
    )!
    expect(actions.hidden).toBe(false)
    expect(element.shadowRoot!.querySelector('slot[name="actions"]')!.parentElement).toBe(actions)
    const [cancel, save] = element.querySelectorAll<LintjeButton>('lintje-button')
    element.busy = true
    await element.updateComplete
    expect(save!.busy).toBe(true)
    expect(cancel!.disabled).toBe(true)
  })

  it('shows a sentence in `footer` as the note, and hides an empty button row', async () => {
    const element = await mount({ open: true }, '<span slot="footer">Bron: zaaksysteem</span>')
    await new Promise((resolve) => setTimeout(resolve))
    await element.updateComplete
    const root = element.shadowRoot!
    const note = root.querySelector('slot[name="footer"]')!.parentElement!
    expect(note.classList.contains('lintje-drawer__note')).toBe(true)
    expect(note.hidden).toBe(false)
    expect(root.querySelector('slot[name="actions"]')!.parentElement!.hidden).toBe(true)
    expect(root.querySelector<HTMLElement>('.lintje-drawer__footer')!.hidden).toBe(false)
  })

  it('keeps buttons in `footer` in the button row from the first paint, and warns once', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const element = await mount(
      { open: true },
      '<lintje-button slot="footer" variant="tertiary">Annuleren</lintje-button>' +
        '<lintje-button slot="footer" variant="primary">Opslaan</lintje-button>',
    )
    const box = () => element.shadowRoot!.querySelector('slot[name="footer"]')!.parentElement!
    expect(box().classList.contains('lintje-drawer__actions')).toBe(true)
    expect(box().classList.contains('lintje-drawer__note')).toBe(false)
    await new Promise((resolve) => setTimeout(resolve))
    await element.updateComplete
    element.innerHTML += '<lintje-button slot="footer" variant="secondary">Later</lintje-button>'
    await new Promise((resolve) => setTimeout(resolve))
    await element.updateComplete
    expect(box().classList.contains('lintje-drawer__actions')).toBe(true)
    const footerWarnings = warn.mock.calls.filter((call) => String(call[0]).includes('"footer"'))
    expect(footerWarnings).toHaveLength(1)
    warn.mockRestore()
  })

  it('shows a note and buttons side by side', async () => {
    const element = await mount(
      { open: true },
      '<span slot="footer">Wordt bewaard in het zaaksysteem.</span>' +
        '<lintje-button slot="actions" variant="primary">Opslaan</lintje-button>',
    )
    await new Promise((resolve) => setTimeout(resolve))
    await element.updateComplete
    const root = element.shadowRoot!
    const note = root.querySelector('slot[name="footer"]')!.parentElement!
    const actions = root.querySelector('slot[name="actions"]')!.parentElement!
    expect(note.classList.contains('lintje-drawer__note')).toBe(true)
    expect(note.hidden).toBe(false)
    expect(actions.hidden).toBe(false)
  })

  it('names its close button after what it closes', async () => {
    const named = await mount({ open: true })
    expect(
      named.shadowRoot!.querySelector('.lintje-drawer__close')!.getAttribute('aria-label'),
    ).toBe('Betrokkene sluiten')
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const unnamed = await mount({ open: true, heading: '' })
    warn.mockRestore()
    expect(
      unnamed.shadowRoot!.querySelector('.lintje-drawer__close')!.getAttribute('aria-label'),
    ).toBe('Zijpaneel sluiten')
  })

  it('unlocks the page when it closes', async () => {
    const element = await mount({ open: true })
    element.open = false
    await element.updateComplete
    expect(document.body.style.overflow).toBe('')
  })
})

describe('focus', () => {
  afterEach(() => {
    document.body.innerHTML = ''
  })

  const settle = (): Promise<void> => new Promise((resolve) => setTimeout(resolve))

  it('moves to the first field, and back to the opener on close', async () => {
    const opener = document.createElement('button')
    document.body.append(opener)
    opener.focus()
    const element = await mount(
      { open: true },
      '<p>Gegevens</p><button id="help">Uitleg</button><input id="naam"><select id="rol"></select>',
    )
    await settle()
    expect(deepActiveElement()?.id).toBe('naam')
    element.open = false
    await element.updateComplete
    expect(deepActiveElement()).toBe(opener)
  })

  it('passes a checkbox and a radio for the first field, as the dialog does', async () => {
    await mount(
      { open: true },
      '<input type="checkbox" id="vink"><input type="radio" id="keuze"><input id="naam">',
    )
    await settle()
    expect(deepActiveElement()?.id).toBe('naam')
  })

  it('puts the focus on the element with autofocus, as the dialog does', async () => {
    await mount(
      { open: true },
      '<input id="naam"><button slot="footer" id="opslaan" autofocus>Opslaan</button>',
    )
    await settle()
    expect(deepActiveElement()?.id).toBe('opslaan')
  })

  it('moves to the close button when the body holds no field', async () => {
    const element = await mount({ open: true }, '<p>Alleen tekst</p>')
    await settle()
    expect(deepActiveElement()).toBe(element.shadowRoot!.querySelector('.lintje-drawer__close'))
  })

  it('keeps Tab inside the panel, the slotted footer included', async () => {
    const element = await mount(
      { open: true },
      '<input id="naam"><button slot="footer" id="opslaan">Opslaan</button>',
    )
    await settle()
    ;(element.querySelector('#opslaan') as HTMLElement).focus()
    const tab = new KeyboardEvent('keydown', {
      key: 'Tab',
      bubbles: true,
      composed: true,
      cancelable: true,
    })
    deepActiveElement()!.dispatchEvent(tab)
    expect(tab.defaultPrevented).toBe(true)
    expect(deepActiveElement()).toBe(element.shadowRoot!.querySelector('.lintje-drawer__close'))
  })
})

/**
 * Escape in a popup that stands in the drawer closes the popup only; the next Escape is the drawer's. Something outside the drawer — a
 * toast — does not answer an Escape the drawer holds.
 */
describe('Escape inside the drawer', () => {
  afterEach(() => {
    document.body.innerHTML = ''
    document.body.style.overflow = ''
  })

  const settle = (): Promise<void> => new Promise((resolve) => setTimeout(resolve))

  function escape(): void {
    ;(deepActiveElement() ?? document.body).dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, composed: true }),
    )
  }

  async function popupIn(tag: string): Promise<{
    drawer: LintjeDrawer
    popup: HTMLElement & { open: boolean; updateComplete: Promise<unknown> }
    reasons: string[]
  }> {
    const drawer = await mount({ open: true }, `<${tag} label="Veld"></${tag}>`)
    const reasons = listen(drawer)
    await settle()
    const popup = drawer.querySelector(tag) as HTMLElement & {
      open: boolean
      updateComplete: Promise<unknown>
    }
    // A click on the field focuses it and opens the popup; the focus then stands in the popup.
    popup.shadowRoot!.querySelector<HTMLElement>('button')!.focus()
    popup.open = true
    await popup.updateComplete
    const inside = popup.shadowRoot!.querySelector<HTMLElement>(
      '.lintje-multiselect__search-input, .lintje-month-head__nav',
    )!
    inside.focus()
    return { drawer, popup, reasons }
  }

  for (const tag of ['lintje-multiselect', 'lintje-date-range']) {
    it(`closes an open ${tag} first, and the drawer on the next Escape`, async () => {
      const { popup, reasons } = await popupIn(tag)
      escape()
      await popup.updateComplete
      expect(popup.open).toBe(false)
      expect(reasons).toEqual([])
      escape()
      expect(reasons).toEqual(['escape'])
    })
  }

  it('closes an open toggletip in it, and leaves the drawer open', async () => {
    const drawer = await mount({ open: true }, '<lintje-toggletip>Uitleg</lintje-toggletip>')
    const reasons = listen(drawer)
    await settle()
    const tip = drawer.querySelector('lintje-toggletip')!
    const trigger = tip.shadowRoot!.querySelector<HTMLButtonElement>('.lintje-toggletip__trigger')!
    trigger.focus()
    trigger.click()
    await tip.updateComplete
    expect(tip.open).toBe(true)
    escape()
    await tip.updateComplete
    expect(tip.open).toBe(false)
    expect(reasons).toEqual([])
  })

  it('is not a toast’s to answer from outside the toast', async () => {
    const toast = document.createElement('lintje-toast')
    let closed = 0
    toast.addEventListener('lintje-close', () => closed++)
    document.body.append(toast)
    const drawer = await mount({ open: true }, '<input id="naam">')
    const reasons = listen(drawer)
    await settle()
    escape()
    expect(reasons).toEqual(['escape'])
    expect(closed).toBe(0)
    drawer.open = false
    await drawer.updateComplete
    escape()
    expect(closed).toBe(0)
  })
})
