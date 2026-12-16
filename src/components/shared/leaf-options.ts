import type { FilterOption } from '../../types'

/** The options that are values: a parent with `children` stands for them and is none itself. */
export const leafOptions = (options: FilterOption[]): FilterOption[] =>
  options.flatMap((option) => (option.children?.length ? option.children : [option]))

/** A group's values without those that name an option that is off, which count as no value. */
export function withoutOff(
  values: string[] | undefined,
  options: FilterOption[] | undefined,
): string[] {
  const off = new Set(
    leafOptions(options ?? [])
      .filter((option) => option.disabled)
      .map((option) => option.value),
  )
  return (values ?? []).filter((value) => !off.has(value))
}
