/** A list of options that shows a part: its first rows, every choice past them, dots between. */
import type { FilterOption } from '../../../types'

/** The rows that stand there before the reader asks for the rest. */
export const FOLD_ROWS = 5
/** From how many options on a list is long: fewer are drawn whole. */
export const FOLD_FROM = 8

/** The folded list: its first rows and every later one that `keep` holds. */
export function foldedList(options: FilterOption[], keep: ReadonlySet<string>): FilterOption[] {
  return options.filter((option, index) => index < FOLD_ROWS || keep.has(option.value))
}

/** The values in `shown` that have options left out just before them. */
export function gapsBefore(options: FilterOption[], shown: FilterOption[]): string[] {
  return shown
    .filter(
      (option, index) => index > 0 && options[options.indexOf(option) - 1] !== shown[index - 1],
    )
    .map((option) => option.value)
}
