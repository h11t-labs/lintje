/** A list of options that shows a part: its first rows, every choice past them, dots between. */
import type { FilterOption } from '../../../types'

/** The rows that stand there before the reader asks for the rest, unless the host names a number. */
export const MAX_ITEMS = 5
/** From how many options on a list is long: without a number of the host, fewer are drawn whole. */
export const FOLD_FROM = 8

/** The host's number of rows; `undefined` when there is none to go by. */
export function givenMaxItems(value: number | undefined): number | undefined {
  return value !== undefined && value >= 1 ? Math.floor(value) : undefined
}

/** The folded list: its first `max` rows and every later one that `keep` holds. */
export function foldedList(
  options: FilterOption[],
  max: number,
  keep: ReadonlySet<string>,
): FilterOption[] {
  return options.filter((option, index) => index < max || keep.has(option.value))
}

/** The values in `shown` that have options left out just before them. */
export function gapsBefore(options: FilterOption[], shown: FilterOption[]): string[] {
  return shown
    .filter(
      (option, index) => index > 0 && options[options.indexOf(option) - 1] !== shown[index - 1],
    )
    .map((option) => option.value)
}
