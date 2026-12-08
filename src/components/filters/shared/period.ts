/** How a date-range value relates to the periods a filter offers. */
import type { FilterDefinition, FilterPreset } from '../../../types'
import { sameValue } from './values'

export type Period = { from: string | null; to: string | null } | null

/** The preset a period equals, by its two ISO dates. */
export function matchPreset(
  presets: FilterPreset[] | undefined,
  value: Period,
): FilterPreset | undefined {
  if (!value?.from || !value.to) return undefined
  return presets?.find((preset) => preset.from === value.from && preset.to === value.to)
}

/** Which row of the period list is the chosen one: "all", a preset by index, or "own". */
export function periodChoice(filter: FilterDefinition, value: Period): 'all' | 'own' | number {
  if (sameValue(value, filter.default) || (!value?.from && !value?.to)) return 'all'
  const preset = matchPreset(filter.presets, value)
  return preset ? (filter.presets?.indexOf(preset) ?? 'own') : 'own'
}
