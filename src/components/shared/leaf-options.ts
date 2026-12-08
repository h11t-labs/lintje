import type { FilterOption } from '../../types'

/** The options that are values: a parent with `children` stands for them and is none itself. */
export const leafOptions = (options: FilterOption[]): FilterOption[] =>
  options.flatMap((option) => (option.children?.length ? option.children : [option]))
