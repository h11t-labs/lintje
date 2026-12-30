/**
 * What a link that opens in a new tab carries after its words: the external-link mark, and the
 * same said in words for a screen reader. Its anchor takes `externalTarget` and skips the host's
 * own navigation.
 */
import { html, nothing, type TemplateResult } from 'lit'
import { renderIcon } from '../../icons/render'

export function externalMark(external: boolean | undefined): TemplateResult | typeof nothing {
  if (!external) return nothing
  return html`<span class="visually-hidden"> (opent in een nieuw tabblad)</span
    ><span class="lintje-external-mark">${renderIcon('functioneel-externe-link', { size: 16 })}</span>`
}

/** The words alone, where a bar has no room for the mark. */
export function externalWords(external: boolean | undefined): TemplateResult | typeof nothing {
  return external
    ? html`<span class="visually-hidden"> (opent in een nieuw tabblad)</span>`
    : nothing
}

export function externalTarget(external: boolean | undefined): {
  target: string | typeof nothing
  rel: string | typeof nothing
} {
  return external ? { target: '_blank', rel: 'noopener' } : { target: nothing, rel: nothing }
}
