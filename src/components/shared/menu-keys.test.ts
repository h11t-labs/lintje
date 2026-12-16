/** The keys every menu shares: the arrows, Home and End, a letter, Space on a link, and Tab. */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { answerMenuKey, nextRow, rowByLetter } from './menu-keys'

afterEach(() => {
  document.body.innerHTML = ''
})

describe('row arithmetic', () => {
  it('wraps round, and has no next row in an empty menu', () => {
    expect(nextRow(4, 1, 1)).toBe(2)
    expect(nextRow(4, 3, 1)).toBe(0)
    expect(nextRow(4, 0, -1)).toBe(3)
    expect(nextRow(4, -1, 1)).toBe(0)
    expect(nextRow(4, 4, -1)).toBe(3)
    expect(nextRow(0, -1, 1)).toBe(-1)
  })

  it('jumps to the next row that starts with a letter', () => {
    const labels = ['Dupliceren', 'Exporteren', 'Overdragen', 'Verwijderen']
    expect(rowByLetter(labels, 0, 'v')).toBe(3)
    expect(rowByLetter(labels, 0, 'o')).toBe(2)
    expect(rowByLetter(labels, 0, 'q')).toBe(-1)
    expect(rowByLetter(labels, 3, 'D')).toBe(0)
  })
})

describe('answerMenuKey', () => {
  function mount() {
    document.body.innerHTML = `<button id="trigger"></button>
      <div id="menu">
        <button class="row" tabindex="-1"><span class="lintje-menu__label">Openen</span></button>
        <button class="row" tabindex="-1" aria-disabled="true"
          ><span class="lintje-menu__label">Bewerken</span></button>
        <a class="row" tabindex="-1" href="#x"><span class="lintje-menu__label">Delen</span></a>
        <button class="row" tabindex="-1" aria-label="Afmelden"></button>
      </div>
      <button id="after"></button>`
    const menu = document.querySelector<HTMLElement>('#menu')!
    const rows = [...menu.querySelectorAll<HTMLElement>('.row')]
    const trigger = document.querySelector<HTMLElement>('#trigger')!
    const close = vi.fn()
    menu.addEventListener('keydown', (event) =>
      answerMenuKey(event, { rows, trigger, around: menu, close }),
    )
    rows[0].focus()
    const press = (key: string, init: KeyboardEventInit = {}): KeyboardEvent => {
      const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init })
      document.activeElement!.dispatchEvent(event)
      return event
    }
    return { rows, trigger, close, press }
  }

  it('walks every row, a disabled one too, and wraps', () => {
    const { rows, press } = mount()
    press('ArrowDown')
    expect(document.activeElement).toBe(rows[1])
    press('End')
    expect(document.activeElement).toBe(rows[3])
    press('ArrowDown')
    expect(document.activeElement).toBe(rows[0])
    press('ArrowUp')
    expect(document.activeElement).toBe(rows[3])
    expect(press('Home').defaultPrevented).toBe(true)
    expect(document.activeElement).toBe(rows[0])
  })

  it('finds a row by its label or its accessible name, not with Ctrl', () => {
    const { rows, press } = mount()
    press('d')
    expect(document.activeElement).toBe(rows[2])
    press('a', { ctrlKey: true })
    expect(document.activeElement).toBe(rows[2])
    press('a')
    expect(document.activeElement).toBe(rows[3])
  })

  it('follows a link on Space and leaves a button to the browser', () => {
    const { rows, press } = mount()
    const clicked = vi.fn((event: Event) => event.preventDefault())
    rows[2].addEventListener('click', clicked)
    expect(press(' ').defaultPrevented).toBe(false)
    rows[2].focus()
    expect(press(' ').defaultPrevented).toBe(true)
    expect(clicked).toHaveBeenCalledOnce()
  })

  it('closes on Tab and goes on from the trigger, back to it with Shift', () => {
    const { trigger, close, press } = mount()
    expect(press('Tab').defaultPrevented).toBe(true)
    expect(document.activeElement?.id).toBe('after')
    expect(close).toHaveBeenCalledOnce()
    const again = mount()
    again.press('Tab', { shiftKey: true })
    expect(document.activeElement).toBe(again.trigger)
    expect(trigger).not.toBe(again.trigger)
  })
})
