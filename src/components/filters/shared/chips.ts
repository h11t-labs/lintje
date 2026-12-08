/** What the line above the results says of the filters: one chip per choice. */
import type { FilterDefinition, FilterOption, FilterValue } from '../../../types'
import { matchPreset, type Period } from './period'
import { isoToPicker, optionLabel, same } from './values'

export { matchPreset }

export interface FilterChip {
  /** The filter's key. */
  key: string
  /** Stable within the list, for keyed rendering: the key plus the choice. */
  id: string
  /** What the chip says: "Soort: Dataproducten". */
  text: string
  /** The filter's value once this chip is removed. */
  without: FilterValue
}

const chosenList = (value: FilterValue): string[] =>
  Array.isArray(value) ? (value as string[]) : []

/** One chip per chosen option, in option order; values the options lack follow with their raw text. */
function listChips(filter: FilterDefinition): FilterChip[] {
  const chosen = chosenList(filter.value)
  const options = filter.options ?? []
  const known = new Set<string>()
  const chip = (id: string, label: string, drop: string[]): FilterChip => ({
    key: filter.key,
    id: `${filter.key}:${id}`,
    text: `${filter.label}: ${label}`,
    without: chosen.filter((item) => !drop.includes(item)),
  })
  const chips: FilterChip[] = []
  const plain = (option: FilterOption) => {
    known.add(option.value)
    if (chosen.includes(option.value)) chips.push(chip(option.value, option.label, [option.value]))
  }
  for (const option of options) {
    const children = option.children
    if (filter.kind !== 'tree' || !children?.length) {
      plain(option)
      continue
    }
    for (const child of children) known.add(child.value)
    const values = children.map((child) => child.value)
    if (values.every((value) => chosen.includes(value))) {
      chips.push(chip(option.value, option.label, values))
    } else {
      for (const child of children) plain(child)
    }
  }
  for (const value of chosen) if (!known.has(value)) chips.push(chip(value, value, [value]))
  return chips
}

/** The text of a single-value filter's chip, or null when there is nothing to say. */
function singleText(filter: FilterDefinition): string | null {
  const { value } = filter
  const label = filter.label
  const withUnit = (text: string) => (filter.unit ? `${text} ${filter.unit}` : text)
  switch (filter.kind) {
    case 'select':
    case 'segmented':
      return typeof value === 'string' && value !== ''
        ? `${label}: ${optionLabel(filter, value)}`
        : null
    case 'toggle':
      return filter.options?.[0]?.label ?? label
    case 'text':
      return typeof value === 'string' && value !== '' ? `${label}: ${value}` : null
    case 'number':
    case 'slider':
      return typeof value === 'number' ? `${label}: ${withUnit(String(value))}` : null
    case 'range': {
      if (!Array.isArray(value)) return null
      const [from, to] = value as [number, number]
      return `${label}: ${filter.steps?.[from]} – ${filter.steps?.[to]}`
    }
    case 'date-range': {
      const range = value as Period
      if (!range?.from || !range.to) return null
      const preset = matchPreset(filter.presets, range)
      return `${label}: ${preset ? preset.label : `${isoToPicker(range.from)} t/m ${isoToPicker(range.to)}`}`
    }
    default:
      return null
  }
}

export function filterChips(filters: FilterDefinition[]): FilterChip[] {
  return filters.flatMap((filter) => {
    if (filter.hidden || same(filter.value, filter.default)) return []
    if (filter.kind === 'multiselect' || filter.kind === 'tags' || filter.kind === 'tree') {
      return listChips(filter)
    }
    const text = singleText(filter)
    return text === null ? [] : [{ key: filter.key, id: filter.key, text, without: filter.default }]
  })
}

/** Every filter back at its default: what "Filters wissen" commits. */
export function clearedValues(filters: FilterDefinition[]): Record<string, FilterValue> {
  return Object.fromEntries(filters.map((filter) => [filter.key, filter.default]))
}
