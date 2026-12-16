/** The options of a multiselect with many of them: searched, and the largest first. */
import type { FilterOption } from '../../../types'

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
