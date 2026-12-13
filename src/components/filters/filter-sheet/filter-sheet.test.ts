/**
 * The filter sheet keeps the keyboard inside while it is open, closes with
 * Escape and gives the focus back to the control that opened it.
 *
 * happy-dom moves no focus on Tab, so a Tab is a dispatched `keydown`: where the
 * trap wraps, it prevents the default and moves the focus itself.
 */
import { afterEach, describe, expect, it } from 'vitest'
import './filter-sheet'
import type { LintjeFilterSheet } from './filter-sheet'
import { deepActiveElement } from '../../shared/focus-trap'
import { lockScroll } from '../../../core/host-config'

let opener: HTMLButtonElement
let sheet: LintjeFilterSheet

async function open(): Promise<LintjeFilterSheet> {
  opener = document.createElement('button')
  opener.textContent = 'Filters'
  document.body.append(opener)
  opener.focus()
  sheet = document.createElement('lintje-filter-sheet') as LintjeFilterSheet
  sheet.innerHTML = '<input id="control" aria-label="Regio" />'
  sheet.addEventListener('lintje-sheet-close', () => {
    sheet.open = false
  })
  document.body.append(sheet)
  sheet.open = true
  await sheet.updateComplete
  await Promise.all(
    Array.from(
      sheet.shadowRoot!.querySelectorAll<HTMLElement & { updateComplete: Promise<unknown> }>(
        'lintje-button',
      ),
      (button) => button.updateComplete,
    ),
  )
  return sheet
}

afterEach(() => {
  sheet.remove()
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
  sheet.shadowRoot!.querySelector('.lintje-filter-sheet__close') as HTMLElement
/** "Toepassen", the last of the footer's two buttons. */
const applyButton = (): HTMLElement => {
  const buttons = sheet.shadowRoot!.querySelectorAll('lintje-button')
  return buttons[buttons.length - 1]!.shadowRoot!.querySelector('button') as HTMLElement
}

describe('lintje-filter-sheet focus', () => {
  it('moves the focus to the close button when it opens', async () => {
    await open()
    expect(deepActiveElement()).toBe(closeButton())
  })

  it('wraps Tab from "Toepassen" to the close button', async () => {
    await open()
    applyButton().focus()
    const event = tab()
    expect(event.defaultPrevented).toBe(true)
    expect(deepActiveElement()).toBe(closeButton())
  })

  it('wraps Shift+Tab from the close button to "Toepassen"', async () => {
    await open()
    closeButton().focus()
    const event = tab(true)
    expect(event.defaultPrevented).toBe(true)
    expect(deepActiveElement()).toBe(applyButton())
  })

  it('leaves the step from a slotted control to the browser', async () => {
    await open()
    sheet.querySelector<HTMLElement>('#control')!.focus()
    expect(tab().defaultPrevented).toBe(false)
  })

  it('closes with Escape and gives the focus back to the opener', async () => {
    await open()
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await sheet.updateComplete
    expect(sheet.open).toBe(false)
    expect(deepActiveElement()).toBe(opener)
  })

  it('leaves no listener behind: a Tab after closing is the browser’s', async () => {
    await open()
    sheet.open = false
    await sheet.updateComplete
    opener.focus()
    expect(tab().defaultPrevented).toBe(false)
    expect(deepActiveElement()).toBe(opener)
  })
})

describe('lintje-filter-sheet scroll lock', () => {
  it('locks the body, as every other overlay does, and shares its counter', async () => {
    await open()
    expect(document.body.style.overflow).toBe('hidden')
    expect(document.documentElement.style.overflow).toBe('')
    // A modal over the sheet takes the same lock; the sheet closing first keeps it.
    const release = lockScroll()
    sheet.open = false
    await sheet.updateComplete
    expect(document.body.style.overflow).toBe('hidden')
    release()
    expect(document.body.style.overflow).toBe('')
  })
})

describe('lintje-filter-sheet words', () => {
  const text = (selector: string): string | undefined =>
    sheet.shadowRoot!.querySelector(selector)?.textContent?.trim()

  it('says what it applies to, the sentence and "Standaard herstellen" by default', async () => {
    await open()
    sheet.sentence = [{ text: 'Je ziet: alles.', emphasis: false }]
    await sheet.updateComplete
    expect(text('.lintje-filter-sheet__hint')).toBe('gelden voor alle cijfers')
    expect(text('.lintje-filter-sheet__summary')).toBe('Je ziet: alles.')
    expect(text('.lintje-filter-sheet__action')).toBe('Standaard herstellen')
  })

  it('leaves out the hint and the summary without them, and takes other reset words', async () => {
    await open()
    sheet.hint = ''
    sheet.resetLabel = 'Wissen'
    await sheet.updateComplete
    expect(text('.lintje-filter-sheet__hint')).toBeUndefined()
    expect(text('.lintje-filter-sheet__summary')).toBeUndefined()
    expect(text('.lintje-filter-sheet__action')).toBe('Wissen')
  })
})

describe('lintje-filter-sheet close', () => {
  function record(): { name: string; reason: unknown; composed: boolean; bubbles: boolean }[] {
    const seen: { name: string; reason: unknown; composed: boolean; bubbles: boolean }[] = []
    for (const name of ['lintje-close', 'lintje-sheet-close'])
      sheet.addEventListener(name, (event) =>
        seen.push({
          name,
          reason: (event as CustomEvent<{ reason: string }>).detail?.reason,
          composed: event.composed,
          bubbles: event.bubbles,
        }),
      )
    return seen
  }

  const closes: [string, () => void][] = [
    [
      'escape',
      () => document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })),
    ],
    [
      'scrim',
      () => sheet.shadowRoot!.querySelector<HTMLElement>('.lintje-filter-sheet__scrim')!.click(),
    ],
    ['button', () => closeButton().click()],
  ]

  for (const [reason, act] of closes) {
    it(`sends lintje-close with reason ${reason}, then the old lintje-sheet-close, both local`, async () => {
      await open()
      const seen = record()
      act()
      expect(seen).toEqual([
        { name: 'lintje-close', reason, composed: false, bubbles: true },
        { name: 'lintje-sheet-close', reason, composed: false, bubbles: true },
      ])
    })
  }
})
