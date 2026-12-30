/** The keys of an open menu, for every menu that draws its own rows (`role="menu"`). */
import { standsIn, stopAfter } from '../../core/focus'

/**
 * The next row from `from` in `direction`, wrapping; `-1` when there is none. A disabled row is
 * reached too, so its reason can be read. `from = -1` with 1 is the first row.
 */
export function nextRow(count: number, from: number, direction: 1 | -1): number {
  if (count === 0) return -1
  return (((from + direction) % count) + count) % count
}

/** The next label after `from` that starts with `letter`, wrapping; `-1` when none does. */
export function rowByLetter(labels: string[], from: number, letter: string): number {
  const wanted = letter.toLocaleLowerCase('nl')
  const count = labels.length
  for (let step = 1; step <= count; step++) {
    const index = (from + step) % count
    if (labels[index]?.toLocaleLowerCase('nl').startsWith(wanted)) return index
  }
  return -1
}

/** What a row reads as: its label, without the hint and the keys beside it. */
const rowLabel = (row: HTMLElement): string =>
  row.querySelector('.lintje-menu__label')?.textContent?.trim() ||
  row.getAttribute('aria-label') ||
  ''

export interface OpenMenu {
  /** The rows in the order the arrows take them. */
  rows: HTMLElement[]
  /** The button that opened the menu. */
  trigger: HTMLElement | null
  /** What Tab passes over: the element or the box the menu stands in. */
  around: Node
  /** Closes the menu and leaves the focus where it is. */
  close: () => void
}

/**
 * Answers a key on an open menu: the arrows, Home and End, a letter, Space on a link, and Tab,
 * which closes the menu. Escape is the popover's or the sheet's.
 */
export function answerMenuKey(event: KeyboardEvent, menu: OpenMenu): void {
  const { rows, trigger } = menu
  const root = (event.currentTarget as Node).getRootNode() as Document | ShadowRoot
  const current = rows.indexOf(root.activeElement as HTMLElement)
  const focus = (index: number): void => {
    event.preventDefault()
    rows[index]?.focus()
  }
  switch (event.key) {
    case 'ArrowDown':
      return focus(nextRow(rows.length, current, 1))
    case 'ArrowUp':
      return focus(nextRow(rows.length, current < 0 ? rows.length : current, -1))
    case 'Home':
      return focus(nextRow(rows.length, -1, 1))
    case 'End':
      return focus(nextRow(rows.length, rows.length, -1))
    case 'Tab': {
      // Tab goes on from the trigger, past the menu that stands after it. The menu moves the
      // focus itself: Firefox loses its place when the menu that holds it hides.
      const next = event.shiftKey ? trigger : trigger && stopAfter(trigger, menu.around)
      if (next) {
        event.preventDefault()
        next.focus()
      } else trigger?.focus()
      return menu.close()
    }
    case ' ': {
      // A link does not answer Space; a button row does on its own.
      const row = rows[current]
      if (row instanceof HTMLAnchorElement) {
        event.preventDefault()
        row.click()
      }
      return
    }
    default:
      if (event.key.length === 1 && !event.ctrlKey && !event.metaKey) {
        rows[rowByLetter(rows.map(rowLabel), current, event.key)]?.focus()
      }
  }
}

/** The trigger and its menu share focus, including across shadow roots. */
export class MenuInteraction {
  constructor(
    private readonly host: HTMLElement & { open: boolean },
    private readonly trigger: () => HTMLElement | null,
    private readonly show: (focus: 'first' | 'last') => void,
    private readonly close: () => void,
  ) {
    host.addEventListener('focusout', (event) => {
      // A press on a non-focusable area can blur to nothing or to a surrounding box.
      const next = event.relatedTarget as Node | null
      if (!host.open || !next || standsIn(next, host) || standsIn(host, next)) return
      this.hide(false)
    })
  }

  readonly onTriggerKeydown = (event: KeyboardEvent): void => {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
    event.preventDefault()
    this.show(event.key === 'ArrowDown' ? 'first' : 'last')
  }

  readonly toggle = (): void => {
    if (this.host.open) this.hide(false)
    else this.show('first')
  }

  readonly onPopoverClose = (event: CustomEvent<{ reason: string }>): void => {
    event.stopPropagation()
    this.hide(event.detail?.reason === 'escape')
  }

  hide(returnFocus: boolean): void {
    this.close()
    if (returnFocus) this.trigger()?.focus()
  }
}
