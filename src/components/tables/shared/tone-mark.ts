import { html, nothing, type TemplateResult } from 'lit'
import { styleProps } from '../../../core/style-props'
import { TONE_ICON, type Tone } from '../../shared/tone'
import { renderIcon } from '../../../icons/render'

/** A tone's glyph, or the status dot where it has none; its word is read beside it. */
export function toneMark(tone: Tone): TemplateResult | typeof nothing {
  const glyph = TONE_ICON[tone]
  return glyph
    ? renderIcon(glyph, { size: 16 })
    : html`<span
        class="lintje-status__dot lintje-status__dot--${tone}"
        aria-hidden="true"
        ${styleProps({ width: '8px', height: '8px' })}
      ></span>`
}
