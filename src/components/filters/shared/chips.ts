/** What the line above the results says of the filters: one chip per choice. */
import type { FilterDefinition, FilterOption, FilterValue } from '../../../types'
import { matchPreset, type Period } from './period'
import { choiceText, chosenValues, holdsList, sameValue } from './values'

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

/** One chip per chosen option, in option order; values the options lack follow with their raw text. */
function listChips(filter: FilterDefinition): FilterChip[] {
  const chosen = chosenValues(filter.value)
  const options = filter.options ?? []
  const selected = new Set(chosen)
  const known = new Set<string>()
  const chip = (id: string, label: string, drop: string[]): FilterChip => ({
    key: filter.key,
    id: `${filter.key}:${id}`,
    text: `${filter.label}: ${label}`,
    // Only the chip being removed needs a copy of the remaining selection.
    get without() {
      const removed = new Set(drop)
      return chosen.filter((item) => !removed.has(item))
    },
  })
  const chips: FilterChip[] = []
  const plain = (option: FilterOption) => {
    known.add(option.value)
    if (selected.has(option.value)) chips.push(chip(option.value, option.label, [option.value]))
  }
  for (const option of options) {
    const children = option.children
    if (filter.kind !== 'tree' || !children?.length) {
      plain(option)
      continue
    }
    for (const child of children) known.add(child.value)
    const values = children.map((child) => child.value)
    if (values.every((value) => selected.has(value))) {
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
  // A switch says its own words; a period that is one of the filter's own says that one's name.
  if (filter.kind === 'toggle') return filter.options?.[0]?.label ?? filter.label
  const preset =
    filter.kind === 'date-range' ? matchPreset(filter.presets, filter.value as Period) : undefined
  const text = preset?.label ?? choiceText(filter, filter.value)
  return text === null ? null : `${filter.label}: ${text}`
}

export function filterChips(filters: FilterDefinition[]): FilterChip[] {
  return filters.flatMap((filter) => {
    if (filter.hidden || sameValue(filter.value, filter.default)) return []
    if (holdsList(filter)) return listChips(filter)
    const text = singleText(filter)
    return text === null ? [] : [{ key: filter.key, id: filter.key, text, without: filter.default }]
  })
}

/** Every filter back at its default: what "Filters wissen" commits. */
export function clearedValues(filters: FilterDefinition[]): Record<string, FilterValue> {
  return Object.fromEntries(filters.map((filter) => [filter.key, filter.default]))
}
