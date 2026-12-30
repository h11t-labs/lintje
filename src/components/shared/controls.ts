/**
 * What the holders of controls (`lintje-form`, `lintje-form-section`, `lintje-form-actions`,
 * `lintje-dialog`) and the controls themselves share: finding the controls in a light DOM,
 * reading and writing their values, and setting a property on them that can be handed back.
 *
 * A `<fieldset disabled>` in a shadow root disables nothing slotted into it, so each holder
 * disables controls itself and hands back the state it found, or a control the host had
 * disabled comes back enabled.
 */

import { deepActiveElement, holdsFocus, isTabbable, tabbables } from '../../core/focus'
import { withoutOff } from './leaf-options'
import type { FilterOption } from '../../types'
import type { SlotDay } from '../inputs/slot-picker/slot-picker'

const NATIVE = new Set(['input', 'select', 'textarea', 'button'])

/** The control's `name` property, or its `name` attribute before it upgraded. */
export function controlName(element: Element): string {
  const property = (element as { name?: unknown }).name
  if (typeof property === 'string' && property) return property
  return element.getAttribute('name') ?? ''
}

/** Every light-DOM element below `root` that can be disabled. */
export function disableableControls(root: ParentNode): HTMLElement[] {
  return Array.from(root.querySelectorAll<HTMLElement>('*')).filter(isControl)
}

function isControl(element: Element): boolean {
  return (
    NATIVE.has(element.localName) ||
    (element.localName.startsWith('lintje-') && 'disabled' in element)
  )
}

export function namedControls(root: ParentNode): HTMLElement[] {
  return disableableControls(root).filter((element) => controlName(element) !== '')
}

/** The named controls in an added or removed node: the node itself and those below it. */
export function namedControlsIn(node: Node): HTMLElement[] {
  if (!(node instanceof HTMLElement)) return []
  const own = isControl(node) && controlName(node) !== '' ? [node] : []
  return [...own, ...namedControls(node)]
}

/** The value of a choice group's own answer, "Anders". */
export const OTHER_VALUE = 'other'
/** After a group's `name`: the key of its "Anders" text in a post, a draft and `errors.fields`. */
export const OTHER_SUFFIX = '-other'

/** A choice group with "Anders" on, as its holders see it. */
export interface OtherHolder {
  other: boolean
  otherText: string
  otherError?: string
  label?: string
}

export function holdsOther(control: HTMLElement): control is HTMLElement & OtherHolder {
  return 'otherText' in control && (control as unknown as OtherHolder).other === true
}

/** The field of a group's "Anders" in its root (`renderOtherField` marks it). */
export function otherField<
  T extends HTMLElement = HTMLElement & { updateComplete: Promise<unknown> },
>(root: ParentNode): T | null {
  return root.querySelector<T>('[data-other]')
}

/** The text of "Anders" counts: it is chosen in `value`, the group's value. */
export function otherChosen(value: unknown): boolean {
  return Array.isArray(value) ? value.includes(OTHER_VALUE) : value === OTHER_VALUE
}

/**
 * The control a key of `errors.fields` (or a draft) belongs to: the one with that `name`, or for
 * `<name>-other` the group with that `name` and "Anders" on (`other: true`).
 */
export function controlForKey(
  controls: HTMLElement[],
  key: string,
): { control: HTMLElement; other: boolean } | null {
  const own = controls.find((control) => controlName(control) === key)
  if (own) return { control: own, other: false }
  if (!key.endsWith(OTHER_SUFFIX)) return null
  const name = key.slice(0, -OTHER_SUFFIX.length)
  const group = controls.find((control) => controlName(control) === name && holdsOther(control))
  return group ? { control: group, other: true } : null
}

type Fields = Record<string, unknown>

/** How one tag holds its value; without `write` it is read-only. */
interface ValueAccess {
  read(control: Fields): unknown
  write?(control: Fields, value: unknown): void
  /** What a form takes, for a control that shows a value it does not hold; else `read`. */
  shown?(control: Fields): unknown
}

const BY_VALUE: ValueAccess = {
  read: (control) => control.value,
  write: (control, value) => {
    // A page may only empty a native file field: another file than the one asked for goes.
    if (control.type !== 'file') control.value = value
    else if (control.value !== value) control.value = ''
  },
}

const BY_CHECKED: ValueAccess = {
  read: (control) => Boolean(control.checked),
  write: (control, value) => {
    control.checked = Boolean(value)
  },
}

/**
 * The controls whose value is not `.value`; `read` gives the `value` of their `lintje-change`. A
 * value that names an option that is off counts as no value, so `shown` leaves it out.
 */
const VALUE_ACCESS: Record<string, ValueAccess> = {
  'lintje-checkbox': BY_CHECKED,
  'lintje-toggle': BY_CHECKED,
  'lintje-multiselect': {
    read: (control) => [...((control.value as string[] | undefined) ?? [])],
    write: (control, value) => {
      control.value = Array.isArray(value) ? [...(value as string[])] : []
    },
  },
  'lintje-checkbox-group': {
    read: (control) => [...((control.value as string[] | undefined) ?? [])],
    shown: (control) =>
      withoutOff(
        control.value as string[] | undefined,
        control.options as FilterOption[] | undefined,
      ),
    write: (control, value) => {
      control.value = Array.isArray(value) ? [...(value as string[])] : []
    },
  },
  'lintje-slot-picker': {
    ...BY_VALUE,
    shown: (control) =>
      (control.days as SlotDay[] | undefined)?.some((day) =>
        day.slots.some((slot) => slot.full && slot.value === control.value),
      )
        ? ''
        : control.value,
  },
  'lintje-radio-group': {
    ...BY_VALUE,
    shown: (control) =>
      (control.options as { value: string; disabled?: boolean }[] | undefined)?.find(
        (option) => option.value === control.value,
      )?.disabled
        ? ''
        : control.value,
  },
  'lintje-date-range': {
    // dd-mm-yyyy until 1.0.0, as `lintje-change` sends it.
    read: (control) => ({ ...(control.range as object) }),
    write: (control, value) => {
      control.value = { from: null, to: null, ...(value as object) }
    },
  },
  'lintje-range': {
    read: (control) => (control.single ? control.value : [control.from, control.to]),
    // A single handle without a value stands on the first step of the steps it has now.
    shown: (control) =>
      control.single
        ? (control.value ?? (control.steps as unknown[] | undefined)?.[0] ?? null)
        : [control.from, control.to],
    write: (control, value) => {
      if (control.single) control.value = value
      else if (Array.isArray(value)) [control.from, control.to] = value as number[]
    },
  },
  // The ids of the files that are done. Read-only: a draft cannot put files back.
  'lintje-file-upload': {
    read: (control) =>
      ((control.files as { id: string; state: string }[] | undefined) ?? [])
        .filter((row) => row.state === 'done')
        .map((row) => row.id),
  },
}

function accessFor(control: HTMLElement): ValueAccess {
  if (control instanceof HTMLInputElement)
    return control.type === 'checkbox' || control.type === 'radio' ? BY_CHECKED : BY_VALUE
  return VALUE_ACCESS[control.localName] ?? BY_VALUE
}

export function readControl(control: HTMLElement): unknown {
  return accessFor(control).read(control as unknown as Fields)
}

/**
 * The value a form sends for a control: what it shows. Not for a reset or a compare, which need
 * what the control itself holds (`readControl`).
 */
export function shownControl(control: HTMLElement): unknown {
  const access = accessFor(control)
  return (access.shown ?? access.read)(control as unknown as Fields)
}

/** Returns `false` for a control that cannot take a value back. */
export function writeControl(control: HTMLElement, value: unknown): boolean {
  const { write } = accessFor(control)
  if (!write) return false
  write(control as unknown as Fields, value)
  return true
}

/**
 * What a control posts in a native `<form>`, from the value `readControl` gives: a boolean posts
 * `on` or nothing, a list repeats the name, a `{ from, to }` pair posts `name-from`, `name-to`.
 */
export function formEntries(name: string, value: unknown): [string, string][] {
  if (typeof value === 'boolean') return value ? [[name, 'on']] : []
  if (Array.isArray(value)) return value.map((item) => [name, String(item ?? '')])
  if (value !== null && typeof value === 'object') {
    return Object.entries(value).map(([key, part]) => [`${name}-${key}`, String(part ?? '')])
  }
  return [[name, String(value ?? '')]]
}

/** Empty for a `required` check: the value posts nothing, or one of its parts posts `''`. */
export function postsEmpty(value: unknown): boolean {
  const entries = formEntries('', value)
  return entries.length === 0 || entries.some(([, part]) => part === '')
}

/** A control that tells its own changes (`lintje-change`); a native one has to be read. */
export function announces(control: HTMLElement): boolean {
  return control.localName.startsWith('lintje-')
}

/**
 * Focuses a field: its own `focus()` first, which an input of Lintje hands to its control (not to
 * the cross of a tag or a stepper's "Verlagen"); only when the focus is then not in it, the first
 * stop inside it. A stop with `tabindex="-1"`, `hidden` or `disabled` does not count.
 */
export function focusInside(element: HTMLElement, options?: FocusOptions): void {
  element.focus(options)
  const active = deepActiveElement()
  if (holdsFocus(element) && (active !== element || isTabbable(element))) return
  ;(tabbables(element.shadowRoot ?? element)[0] ?? element).focus(options)
}

/**
 * Whether `property` is still free to hold: a button the host set busy or disabled itself stays
 * the host's, and is not handed back a value it has since changed.
 */
export const isFree =
  (property: string) =>
  (element: HTMLElement): boolean =>
    (element as unknown as Record<string, unknown>)[property] !== true

/** `apply()` remembers the value it first found on an element; `release()` writes it back. */
export class PropertyHold {
  readonly #property: string
  readonly #prior = new Map<HTMLElement, unknown>()

  constructor(property: string) {
    this.#property = property
  }

  get active(): boolean {
    return this.#prior.size > 0
  }

  apply(elements: Iterable<HTMLElement>, value: unknown): void {
    for (const element of elements) {
      const target = element as unknown as Record<string, unknown>
      if (!this.#prior.has(element)) this.#prior.set(element, target[this.#property])
      target[this.#property] = value
    }
  }

  /** Hands back what the elements that left `root` had. */
  releaseOutside(root: Node): void {
    for (const [element, value] of this.#prior) {
      if (root.contains(element)) continue
      ;(element as unknown as Record<string, unknown>)[this.#property] = value
      this.#prior.delete(element)
    }
  }

  release(): void {
    for (const [element, value] of this.#prior) {
      ;(element as unknown as Record<string, unknown>)[this.#property] = value
    }
    this.#prior.clear()
  }
}

/** `PropertyHold` for a boolean attribute that is not a property (`block` is CSS only). */
export class AttributeHold {
  readonly #attribute: string
  readonly #prior = new Map<HTMLElement, boolean>()

  constructor(attribute: string) {
    this.#attribute = attribute
  }

  apply(elements: Iterable<HTMLElement>, on: boolean): void {
    for (const element of elements) {
      if (!this.#prior.has(element)) this.#prior.set(element, element.hasAttribute(this.#attribute))
      element.toggleAttribute(this.#attribute, on)
    }
  }

  release(): void {
    for (const [element, had] of this.#prior) element.toggleAttribute(this.#attribute, had)
    this.#prior.clear()
  }
}
