/**
 * A file name cut in its middle: the start takes the ellipsis, the last letters and the extension
 * stay, so two versions of one document stay apart. The host says a text is a file name; nothing
 * here guesses it.
 */
import { html, nothing, type TemplateResult } from 'lit'

/** What follows the last dot, unless that dot starts the name: ".env" has none. */
export function extensionOf(name: string): string {
  const dot = name.lastIndexOf('.')
  return dot > 0 ? name.slice(dot + 1) : ''
}

/** How many letters of the stem stay beside the extension when the name is cut in the middle. */
const KEPT = 6

/** The name in two: a stem that takes the ellipsis and keeps three letters, and a tail that stays. */
export function splitName(name: string): { stem: string; tail: string } {
  const extension = extensionOf(name)
  const base = extension ? name.slice(0, -(extension.length + 1)) : name
  let cut = base.length - KEPT
  // Never inside one character: an emoji's pair, or a letter and the accent a Mac writes apart.
  while (cut > 0 && /[\uDC00-\uDFFF\p{M}]/u.test(name[cut]!)) cut--
  // A stem of three letters or fewer is never cut, so it stays whole beside the tail.
  if (cut <= 3) return { stem: '', tail: name }
  return { stem: base.slice(0, cut), tail: name.slice(cut) }
}

/**
 * The two halves inside a `.lintje-middle-cut`, drawn only: a reader would hear a pause on the
 * cut, so the element says the name whole itself. A space on the cut is drawn as a no-break
 * space, which the edge of a half does not drop.
 */
export function renderMiddleCut(name: string): TemplateResult {
  const { stem, tail } = splitName(name)
  const start = stem
    ? html`<span class="lintje-middle-cut__stem" aria-hidden="true"
        >${stem.replace(/ $/, '\u00A0')}</span
      >`
    : nothing
  return html`${start}<span class="lintje-middle-cut__tail" aria-hidden="true"
      >${tail.replace(/^ /, '\u00A0')}</span
    >`
}
