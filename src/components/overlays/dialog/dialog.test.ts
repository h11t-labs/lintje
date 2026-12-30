/**
 * The small dialog: named by its heading, every way out a request to the owner, the focus on
 * what the host chose or on the safe place, and its buttons waiting while it is busy.
 */
import { afterEach, describe, expect, it, vi } from 'vitest'
import './dialog'
import '../../actions/button/button'
import '../../inputs/text-input/text-input'
import type { LintjeDialog } from './dialog'
import type { LintjeButton } from '../../actions/button/button'
import { deepActiveElement } from '../../../core/focus'

const QUESTION = `
  “Onbeheerde tas” en de 2 bijlagen worden verwijderd.
  <lintje-button slot="actions" variant="secondary" autofocus>Annuleren</lintje-button>
  <lintje-button slot="actions" variant="danger">Verwijderen</lintje-button>`

async function mount(props: Partial<LintjeDialog> = {}, content = QUESTION): Promise<LintjeDialog> {
  const element = Object.assign(document.createElement('lintje-dialog'), {
    open: true,
    heading: 'Melding verwijderen?',
    ...props,
  })
  element.innerHTML = content
  document.body.append(element)
  await element.updateComplete
  await new Promise((resolve) => setTimeout(resolve))
  return element
}

const part = <T extends HTMLElement = HTMLElement>(element: LintjeDialog, selector: string): T =>
  element.shadowRoot!.querySelector<T>(selector)!

const button = (element: LintjeDialog, label: string): LintjeButton =>
  Array.from(element.querySelectorAll<LintjeButton>('lintje-button')).find(
    (candidate) => candidate.textContent!.trim() === label,
  )!

function closes(element: LintjeDialog): string[] {
  const reasons: string[] = []
  element.addEventListener('lintje-close', (event) =>
    reasons.push((event as CustomEvent<{ reason: string }>).detail.reason),
  )
  return reasons
}

const escape = (): boolean =>
  document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))

describe('lintje-dialog', () => {
  afterEach(() => {
    document.body.replaceChildren()
  })

  it('draws nothing while closed', async () => {
    const element = await mount({ open: false })
    expect(element.shadowRoot!.querySelector('.lintje-dialog')).toBeNull()
  })

  it('is a modal dialog named by its heading, with a close button', async () => {
    const element = await mount()
    const dialog = part(element, '[role="dialog"]')
    expect(dialog.getAttribute('aria-modal')).toBe('true')
    const label = part(element, `#${dialog.getAttribute('aria-labelledby')}`)
    expect(label.textContent!.trim()).toBe('Melding verwijderen?')
    expect(dialog.hasAttribute('aria-describedby')).toBe(false)
    expect(part(element, '.lintje-dialog__close')).not.toBeNull()
  })

  it('without a heading: named "Dialoog", no empty heading, and a warning', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    try {
      const element = await mount({ heading: '' })
      const dialog = part(element, '[role="dialog"]')
      expect(dialog.getAttribute('aria-label')).toBe('Dialoog')
      expect(dialog.hasAttribute('aria-labelledby')).toBe(false)
      expect(element.shadowRoot!.querySelector('h2')).toBeNull()
      expect(warn).toHaveBeenCalledOnce()
    } finally {
      warn.mockRestore()
    }
  })

  it('names its close button after what it closes', async () => {
    const named = await mount({ heading: 'Betrokkene' })
    expect(part(named, '.lintje-dialog__close').getAttribute('aria-label')).toBe(
      'Betrokkene sluiten',
    )
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    try {
      const unnamed = await mount({ heading: '' })
      expect(part(unnamed, '.lintje-dialog__close').getAttribute('aria-label')).toBe(
        'Dialoog sluiten',
      )
    } finally {
      warn.mockRestore()
    }
  })

  it('as an alert: an alertdialog described by its text, without a close button', async () => {
    const element = await mount({ alert: true })
    const dialog = part(element, '[role="alertdialog"]')
    const text = part(element, `#${dialog.getAttribute('aria-describedby')}`)
    expect(text.querySelector('slot:not([name])')).not.toBeNull()
    expect(element.shadowRoot!.querySelector('.lintje-dialog__close')).toBeNull()
  })

  it('puts the focus on the element with autofocus', async () => {
    const element = await mount({ alert: true })
    const cancel = button(element, 'Annuleren')
    expect(deepActiveElement()).toBe(cancel.shadowRoot!.querySelector('button'))
  })

  it('without autofocus: an alert takes the focus itself, a dialog gives it to the first field', async () => {
    const alert = await mount({ alert: true }, 'Doorgaan?')
    expect(deepActiveElement()).toBe(part(alert, '.lintje-dialog'))
    alert.remove()

    const form = await mount({ heading: 'Naam wijzigen', wide: true }, '<input id="naam">')
    expect(deepActiveElement()).toBe(form.querySelector('#naam'))
  })

  it('asks to close on Escape, the scrim and the close button, and stays open itself', async () => {
    const element = await mount()
    const reasons = closes(element)
    escape()
    part(element, '.lintje-dialog__scrim').click()
    part(element, '.lintje-dialog').click()
    part(element, '.lintje-dialog__close').click()
    expect(reasons).toEqual(['escape', 'scrim', 'button'])
    expect(element.open).toBe(true)
  })

  it('lets a click inside reach the host, and a drag out of it close nothing', async () => {
    const element = await mount()
    const reasons = closes(element)
    const heard: EventTarget[] = []
    const listen = (event: Event): number => heard.push(event.target!)
    document.addEventListener('click', listen)
    try {
      const answer = button(element, 'Verwijderen')
      answer.click()
      expect(heard).toEqual([answer])
      // Pressed in the window, let go on the scrim: the click lands on the scrim.
      const scrim = part(element, '.lintje-dialog__scrim')
      part(element, '.lintje-dialog').dispatchEvent(
        new PointerEvent('pointerdown', { bubbles: true, composed: true }),
      )
      scrim.click()
      expect(reasons).toEqual([])
      scrim.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, composed: true }))
      scrim.click()
      expect(reasons).toEqual(['scrim'])
    } finally {
      document.removeEventListener('click', listen)
    }
  })

  it('persistent: Escape and the scrim ask nothing', async () => {
    const element = await mount({ alert: true, persistent: true })
    const reasons = closes(element)
    escape()
    part(element, '.lintje-dialog__scrim').click()
    expect(reasons).toEqual([])
  })

  it('while busy: the answer turns busy, the rest disabled, nothing closes, and all comes back', async () => {
    const element = await mount({ busy: true })
    const reasons = closes(element)
    expect(button(element, 'Verwijderen').busy).toBe(true)
    expect(button(element, 'Annuleren').disabled).toBe(true)
    expect(part(element, '.lintje-dialog__close').getAttribute('aria-disabled')).toBe('true')
    escape()
    part(element, '.lintje-dialog__scrim').click()
    part(element, '.lintje-dialog__close').click()
    expect(reasons).toEqual([])

    element.busy = false
    await element.updateComplete
    expect(button(element, 'Verwijderen').busy).toBe(false)
    expect(button(element, 'Annuleren').disabled).toBe(false)
  })

  it('shows the footer only with a sentence or buttons', async () => {
    const bare = await mount({}, 'Alleen tekst.')
    expect(part(bare, '.lintje-dialog__footer').hidden).toBe(true)
    bare.remove()
    const element = await mount()
    expect(part(element, '.lintje-dialog__footer').hidden).toBe(false)
  })

  it('hides the empty button box, so a lone sentence keeps its place at the left', async () => {
    const note = await mount({}, 'Tekst.<span slot="footer">Alleen een zin.</span>')
    expect(part(note, '.lintje-dialog__footer').hidden).toBe(false)
    expect(part(note, '.lintje-dialog__actions').hidden).toBe(true)
    note.remove()
    const element = await mount()
    expect(part(element, '.lintje-dialog__actions').hidden).toBe(false)
  })

  it('stands the header content between the heading and the close button, and only when there is some', async () => {
    const bare = await mount()
    expect(part(bare, '.lintje-dialog__extra').hidden).toBe(true)
    bare.remove()
    const veiled = await mount({}, 'Alleen tekst. <span slot="header" hidden>Concept</span>')
    expect(part(veiled, '.lintje-dialog__extra').hidden).toBe(true)
    veiled.remove()

    const element = await mount(
      {},
      `Alleen tekst.
      <lintje-button slot="header" variant="tertiary">Uitleg</lintje-button>
      <span slot="header">Concept</span>`,
    )
    const extra = part(element, '.lintje-dialog__extra')
    expect(extra.hidden).toBe(false)
    const header = part(element, '.lintje-dialog__header')
    expect(Array.from(header.children, (child) => child.className.split(' ').at(-1))).toEqual([
      'lintje-dialog__heading',
      'lintje-dialog__extra',
      'lintje-dialog__close',
    ])
    const slot = extra.querySelector<HTMLSlotElement>('slot[name="header"]')!
    expect(slot.assignedElements().map((node) => node.textContent!.trim())).toEqual([
      'Uitleg',
      'Concept',
    ])
    // The heading stays the name, and the header content does not open the footer.
    const dialog = part(element, '[role="dialog"]')
    expect(part(element, `#${dialog.getAttribute('aria-labelledby')}`).textContent!.trim()).toBe(
      'Melding verwijderen?',
    )
    expect(part(element, '.lintje-dialog__footer').hidden).toBe(true)

    for (const node of element.querySelectorAll('[slot="header"]')) node.remove()
    await new Promise((resolve) => setTimeout(resolve))
    await element.updateComplete
    expect(extra.hidden).toBe(true)
  })

  it('gives the focus back to its opener and the page its scroll when it closes', async () => {
    const opener = document.createElement('button')
    document.body.append(opener)
    opener.focus()
    const element = await mount()
    expect(document.body.style.overflow).toBe('hidden')
    element.open = false
    await element.updateComplete
    expect(document.activeElement).toBe(opener)
    expect(document.body.style.overflow).toBe('')
  })
})

describe('a button the host set busy itself', () => {
  it('is not handed back busy when the host lets go of it first', async () => {
    const element = await mount()
    const answer = button(element, 'Verwijderen')
    const cancel = button(element, 'Annuleren')
    answer.busy = true
    element.busy = true
    await element.updateComplete
    expect(cancel.disabled).toBe(true)
    answer.busy = false
    element.busy = false
    await element.updateComplete
    expect(answer.busy).toBe(false)
    expect(cancel.disabled).toBe(false)
  })
})
