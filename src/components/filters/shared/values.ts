/** How a filter's value reads and compares: what the bar and the column both say of a filter. */
import type { FilterDefinition, FilterOption, FilterValue } from '../../../types'

export const same = (a: FilterValue | undefined, b: FilterValue | undefined): boolean =>
  JSON.stringify(a ?? null) === JSON.stringify(b ?? null)

// Dates: the picker writes dd-mm-yyyy, the host and the URL ISO.
export const isoToPicker = (iso: string | null): string | null =>
  iso ? iso.split('-').reverse().join('-') : null
export const pickerToIso = (date: string | null): string | null =>
  date ? date.split('-').reverse().join('-') : null

export function optionLabel(filter: FilterDefinition, value: string): string {
  return filter.options?.find((option) => option.value === value)?.label ?? value
}

/** The options that are values: a parent with `children` stands for them and is none itself. */
export function leaves(filter: FilterDefinition): FilterOption[] {
  return (filter.options ?? []).flatMap((option) =>
    option.children?.length ? option.children : [option],
  )
}

export function valueText(filter: FilterDefinition, value: FilterValue | undefined): string {
  switch (filter.kind) {
    case 'select':
    case 'segmented':
      return typeof value === 'string' && value !== '' ? optionLabel(filter, value) : 'alle'
    case 'multiselect':
    case 'tree':
    case 'tags': {
      const options = leaves(filter)
      const list = Array.isArray(value) ? (value as string[]) : []
      return list.length === 0 || list.length === options.length
        ? 'alle'
        : list
            .map((item) => options.find((option) => option.value === item)?.label ?? item)
            .join(', ')
    }
    case 'date-range': {
      const range = value as { from: string | null; to: string | null } | null
      return range?.from && range.to
        ? `${isoToPicker(range.from)} t/m ${isoToPicker(range.to)}`
        : 'alle datums'
    }
    case 'range': {
      const [from, to] = (value as [number, number] | null) ?? [0, (filter.steps?.length ?? 1) - 1]
      return `${filter.steps?.[from]} – ${filter.steps?.[to]}`
    }
    case 'slider':
      return typeof value === 'number' ? `${value}${filter.unit ? ` ${filter.unit}` : ''}` : 'alle'
    case 'toggle':
      return value === true ? 'aan' : 'uit'
    case 'text':
      return typeof value === 'string' && value !== '' ? value : 'alle'
    case 'number':
      return typeof value === 'number' ? `${value}${filter.unit ? ` ${filter.unit}` : ''}` : 'alle'
  }
}
