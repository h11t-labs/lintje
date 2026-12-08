/** The rows of a multiselect with many options: a few, behind a search field. */
import type { FilterOption } from '../../../types'

/** From how many options on a multiselect draws as the long list. */
export const LONG_LIST_FROM = 8
export const LONG_LIST_ROWS = 5

// Search ignores case and diacritics, so "zoek cafe" finds "Café".
const fold = (text: string): string =>
  text.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('nl')

/**
 * Chosen options first, then by count (highest first, none last), then by label. Never more than
 * `rows`, so the list keeps its height: a chosen option past the room stands in the chips.
 */
export function longListOptions(
  options: FilterOption[],
  selected: string[],
  query: string,
  rows = LONG_LIST_ROWS,
): FilterOption[] {
  const term = fold(query.trim())
  const matching = term ? options.filter((option) => fold(option.label).includes(term)) : options
  const chosen = matching.filter((option) => selected.includes(option.value))
  const others = matching
    .filter((option) => !selected.includes(option.value))
    .sort((a, b) => {
      const byCount = (b.count ?? -1) - (a.count ?? -1)
      return byCount || a.label.localeCompare(b.label, 'nl')
    })
  return [...chosen, ...others].slice(0, rows)
}
