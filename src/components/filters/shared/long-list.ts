/** The rows of a multiselect with many options: a few under a search field, the rest on request. */
import type { FilterOption } from '../../../types'

/** From how many options on a multiselect draws as the long list. */
export const LONG_LIST_FROM = 8
/** The rows that stand there before the reader asks for the rest. */
export const LONG_LIST_ROWS = 5

// Search ignores case and diacritics, so "zoek cafe" finds "Café".
const fold = (text: string): string =>
  text.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('nl')

/**
 * Every match, by count (highest first, none last), then by label. A choice moves nothing: the
 * reader finds a row where it was.
 */
export function longListOptions(options: FilterOption[], query: string): FilterOption[] {
  const term = fold(query.trim())
  const matching = term ? options.filter((option) => fold(option.label).includes(term)) : options
  return [...matching].sort((a, b) => {
    const byCount = (b.count ?? -1) - (a.count ?? -1)
    return byCount || a.label.localeCompare(b.label, 'nl')
  })
}

/** The folded list: its first rows and every later one that `keep` holds. */
export function foldedList(matches: FilterOption[], keep: ReadonlySet<string>): FilterOption[] {
  return matches.filter((option, index) => index < LONG_LIST_ROWS || keep.has(option.value))
}

/** The values in `shown` that have matches left out just before them. */
export function gapsBefore(matches: FilterOption[], shown: FilterOption[]): string[] {
  return shown
    .filter(
      (option, index) => index > 0 && matches[matches.indexOf(option) - 1] !== shown[index - 1],
    )
    .map((option) => option.value)
}
