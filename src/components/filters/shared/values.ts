/** How a filter's value reads and compares: what the bar and the column both say of a filter. */
import type { FilterDefinition, FilterOption, FilterValue } from '../../../types'
import { leafOptions } from '../../shared/leaf-options'
import type { Period } from './period'

export type Values = Record<string, FilterValue>

/** The host owns the filters. An unchanged echo must not undo a pending local choice. */
export class FilterModel {
  visible: FilterDefinition[] = []
  #signature = ''

  get defaults(): Values {
    return Object.fromEntries(this.visible.map(({ key, default: value }) => [key, value]))
  }

  receive(filters: FilterDefinition[] | undefined, current: Values, draft?: Values) {
    this.visible = filters?.filter((filter) => !filter.hidden) ?? []
    // A gap in host data hides the controls without acknowledging a pending choice.
    if (!filters) return
    const values: Values = Object.fromEntries(this.visible.map(({ key, value }) => [key, value]))
    const signature = JSON.stringify(values)
    if (signature === this.#signature) return
    this.#signature = signature
    return { values, draft: draft && followDraft(draft, current, values) }
  }
}

export const sameValue = (a: FilterValue | undefined, b: FilterValue | undefined): boolean =>
  JSON.stringify(a ?? null) === JSON.stringify(b ?? null)

/** Two sets of values that hold the same value for every key either has. */
export function sameValues(
  a: Record<string, FilterValue | undefined>,
  b: Record<string, FilterValue | undefined>,
): boolean {
  const keys = new Set([...Object.keys(a), ...Object.keys(b)])
  return [...keys].every((key) => sameValue(a[key], b[key]))
}

/**
 * An open sheet's draft after the values under it changed (Back, a link): a filter the reader left
 * alone follows, a choice not yet applied stays theirs.
 */
export function followDraft(
  draft: Record<string, FilterValue>,
  before: Record<string, FilterValue>,
  after: Record<string, FilterValue>,
): Record<string, FilterValue> {
  return Object.fromEntries(
    Object.keys(after).map((key) => [
      key,
      key in draft && !sameValue(draft[key], before[key]) ? draft[key] : after[key],
    ]),
  )
}

// Dates: the picker writes dd-mm-yyyy, the host and the URL ISO.
export const isoToPicker = (iso: string | null): string | null =>
  iso ? iso.split('-').reverse().join('-') : null
export const pickerToIso = (date: string | null): string | null =>
  date ? date.split('-').reverse().join('-') : null

export function optionLabel(filter: FilterDefinition, value: string): string {
  return filter.options?.find((option) => option.value === value)?.label ?? value
}

/** The filter's options that are values: a parent stands for its children. */
export const leaves = (filter: FilterDefinition): FilterOption[] =>
  leafOptions(filter.options ?? [])

/** A filter whose value is a list of chosen options. */
export const holdsList = (filter: FilterDefinition): boolean =>
  filter.kind === 'multiselect' || filter.kind === 'tree' || filter.kind === 'tags'

/** The chosen options of such a filter; anything else is none chosen. */
export const chosenValues = (value: FilterValue | undefined): string[] =>
  Array.isArray(value) ? (value as string[]) : []

/** A figure as the field shows it: in Dutch, with the decimals it has, and its unit. */
function figureText(value: number, unit?: string): string {
  const figure = value.toLocaleString('nl-NL', { maximumFractionDigits: 20 })
  return unit ? `${figure} ${unit}` : figure
}

/**
 * What one choice reads as, for a filter that holds a single value: the option's label, the typed
 * text, the figure with its unit, the two steps, the two dates. Null when nothing is chosen.
 */
export function choiceText(
  filter: FilterDefinition,
  value: FilterValue | undefined,
): string | null {
  switch (filter.kind) {
    case 'select':
    case 'segmented':
      return typeof value === 'string' && value !== '' ? optionLabel(filter, value) : null
    case 'text':
      return typeof value === 'string' && value !== '' ? value : null
    case 'slider':
      if (typeof value === 'string') {
        if (!value || !filter.steps?.includes(value)) return null
        return filter.unit ? `${value} ${filter.unit}` : value
      }
      return typeof value === 'number' ? figureText(value, filter.unit) : null
    case 'number':
      return typeof value === 'number' ? figureText(value, filter.unit) : null
    case 'range': {
      if (!Array.isArray(value)) return null
      const [from, to] = (value as [number, number]).map((at) => filter.steps?.[at])
      return from == null || to == null ? null : `${from} – ${to}`
    }
    case 'date-range': {
      const range = value as Period
      return range?.from && range.to
        ? `${isoToPicker(range.from)} t/m ${isoToPicker(range.to)}`
        : null
    }
    default:
      return null
  }
}

export function valueText(filter: FilterDefinition, value: FilterValue | undefined): string {
  switch (filter.kind) {
    case 'multiselect':
    case 'tree':
    case 'tags': {
      const chosen = chosenValues(value)
      if (!chosen.length) return 'alle'
      const labels = new Map(leaves(filter).map((item) => [item.value, item.label]))
      const selected = new Set(chosen)
      if (selected.size === labels.size && chosen.every((item) => labels.has(item))) return 'alle'
      return chosen.map((item) => labels.get(item) ?? item).join(', ')
    }
    case 'date-range':
      return choiceText(filter, value) ?? 'alle datums'
    case 'range':
      // No value is the whole scale.
      return choiceText(filter, value ?? [0, (filter.steps?.length ?? 1) - 1]) ?? 'alle'
    case 'toggle':
      return value === true ? 'aan' : 'uit'
    default:
      return choiceText(filter, value) ?? 'alle'
  }
}
