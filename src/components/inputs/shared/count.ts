/** The count at the end of a choice row: what would remain with this choice, as the host counts. */
import { html, nothing, type TemplateResult } from 'lit'
import { formatNumber } from '../../../core/format'

/**
 * Inside the row's `<label>`, so it is part of the control's name; the hidden comma keeps the
 * label and the figure apart for a reader ("Dataproducten, 5"). `null` and `undefined` draw nothing.
 */
export function renderChoiceCount(
  count: number | null | undefined,
): TemplateResult | typeof nothing {
  if (count == null) return nothing
  return html`<span class="lintje-choice__count"
    ><span class="visually-hidden">, </span>${formatNumber(count)}</span
  >`
}

/** A row whose count is 0 still works, but its label is muted. */
export const isEmptyCount = (count: number | null | undefined): boolean => count === 0
