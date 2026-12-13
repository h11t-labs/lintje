/** How a menu entry that cannot be opened says why: shared by the shell's menus and the sub-nav. */
import { html, nothing, type TemplateResult } from 'lit'
import { renderIcon } from '../../../icons/render'

/** Why an entry cannot be opened, in words: `aria-disabled` means nothing on a plain span, and
 * the muted colour alone is no reason (rule 13). Only heard: in the bar and the shut rail. */
export function unavailableWord(item: { noAccess?: boolean }): TemplateResult {
  return html`<span class="visually-hidden"
    >${item.noAccess ? ', geen toegang' : ', niet beschikbaar'}</span
  >`
}

/** The lock, or the words "geen toegang": the strikethrough alone is not a reason (rule 13). */
export function noAccessMark(className: string, iconClass?: string): TemplateResult {
  const glyph = renderIcon('gebruiksvoorwerpen-hangslot-dicht', {
    size: 16,
    label: 'Geen toegang',
    className: iconClass,
  })
  return glyph === nothing ? html`<span class=${className}>geen toegang</span>` : glyph
}

/** An entry without a page says so where it is seen, in small text; heard once, after a pause. */
export function unavailableNote(className: string): TemplateResult {
  return html`<span class=${className}><span class="visually-hidden">, </span>niet beschikbaar</span>`
}
