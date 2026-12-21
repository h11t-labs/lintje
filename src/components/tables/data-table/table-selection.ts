/** The rows a Shift+click checks: `anchor` to `target` inclusive; only `target` without an anchor. */
export function rangeIds(
  order: readonly string[],
  anchor: string | null,
  target: string,
): string[] {
  const to = order.indexOf(target)
  const from = anchor == null ? -1 : order.indexOf(anchor)
  if (to < 0) return []
  if (from < 0) return [target]
  const [start, end] = from < to ? [from, to] : [to, from]
  return order.slice(start, end + 1)
}

export function withRange(checked: readonly string[], range: readonly string[]): string[] {
  const known = new Set(checked)
  return [...checked, ...range.filter((id) => !known.has(id))]
}

export class TableSelection {
  readonly checked: ReadonlySet<string>
  readonly disabled: ReadonlySet<string>

  constructor(checked: string[], disabled: string[] = []) {
    this.checked = new Set(checked)
    this.disabled = new Set(disabled)
  }

  scope(keys: string[]) {
    const ids = keys.filter((id) => !this.disabled.has(id))
    const count = ids.filter((id) => this.checked.has(id)).length
    return { ids, all: ids.length > 0 && count === ids.length, any: count > 0 }
  }
}

/** A group or a host page leaves selection outside its scope intact. */
export function toggleScope(checked: string[], ids: string[], on: boolean): string[] {
  if (on) return withRange(checked, ids)
  const scope = new Set(ids)
  return checked.filter((id) => !scope.has(id))
}
