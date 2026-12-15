/**
 * An icon-only control's name, or what a field's "+n" counts, as Lintje's tooltip: also on
 * keyboard focus, where a `title` never shows.
 */
import { html, type TemplateResult } from 'lit'
import '../overlays/tooltip/tooltip'

export function nameTip(
  label: string | undefined,
  control: unknown,
  options: { placement?: 'top' | 'left'; className?: string } = {},
): TemplateResult {
  return html`<lintje-tooltip
    class="lintje-name-tip ${options.className ?? ''}"
    text=${label ?? ''}
    placement=${options.placement ?? 'top'}
    no-describe
    >${control}</lintje-tooltip
  >`
}
