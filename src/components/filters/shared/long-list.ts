/** The rows of a multiselect with many options: a few under a search field, the rest on request. */
import type { FilterOption } from '../../../types'

/** From how many options on a multiselect draws as the long list. */
export const LONG_LIST_FROM = 8
/** The rows that stand there before the reader asks for the rest. */
export const LONG_LIST_ROWS = 5

// Search ignores case and diacritics, so "zoek cafe" finds "Café".
const fold = (text: string): string =>
  text.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('nl')

/** Every match: chosen options first, then by count (highest first, none last), then by label. */
export function longListOptions(
  options: FilterOption[],
  selected: string[],
  query: string,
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
  return [...chosen, ...others]
}

/** The options in the order of `values`; one that `values` does not hold comes last. */
export function inOrder(options: FilterOption[], values: string[]): FilterOption[] {
  const place = (option: FilterOption): number => {
    const index = values.indexOf(option.value)
    return index < 0 ? values.length : index
  }
  return [...options].sort((a, b) => place(a) - place(b))
}
