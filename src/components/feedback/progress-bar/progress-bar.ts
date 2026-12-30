/**
 * `<lintje-progress-bar>` — how far a task is; without a `value` a block slides along the track.
 *
 * The default slot takes one action right of the label line. Done, error and paused are said in
 * the value text and marked by a glyph: before the label, or before the track without one.
 */
import { html, nothing, type PropertyDeclarations, type TemplateResult } from 'lit'
import { classMap } from 'lit/directives/class-map.js'
import { LintjeElement, define } from '../../../core/element'
import { formatNumber } from '../../../core/format'
import { styleProps } from '../../../core/style-props'
import { shadowCss } from '../../../core/styles'
import { iconStyles, renderIcon } from '../../../icons/render'
import { TONE_ICON, WORK_STATE_LABEL, WORK_STATE_TONE, type WorkState } from '../../shared/tone'
import progressBarCss from './progress-bar.css?inline'

export type ProgressState = Extract<WorkState, 'busy' | 'done' | 'error' | 'paused'>

export class LintjeProgressBar extends LintjeElement {
  static override styles = [iconStyles, shadowCss(progressBarCss)]

  static override properties: PropertyDeclarations = {
    value: { type: Number },
    label: { type: String },
    hideLabel: { type: Boolean, attribute: 'hide-label' },
    detail: { type: String },
    state: { type: String, reflect: true },
  }

  /** 0–100; left out when the duration is unknown. */
  declare value?: number | null
  /** What is happening, in Dutch: the bar's accessible name. */
  label: string = ''
  /** Keeps the label for screen readers only. */
  hideLabel: boolean = false
  /** The figure on the right: "62% · nog ongeveer 3 min". */
  declare detail?: string
  /**
   * Left out, the bar is busy and turns done at 100. Set by the host, it wins: `busy` at 100 is a
   * full bar that is not done yet, such as the last step of a form while it is still open.
   */
  declare state?: ProgressState | null

  private get known(): boolean {
    return typeof this.value === 'number' && !Number.isNaN(this.value)
  }

  private get percent(): number {
    return Math.max(0, Math.min(100, this.value ?? 0))
  }

  private get resolvedState(): ProgressState {
    return this.state ?? (this.known && this.percent >= 100 ? 'done' : 'busy')
  }

  /** As it is read out: one decimal is enough, and only a full bar is 100. */
  private get rounded(): number {
    const { percent } = this
    return percent < 100 ? Math.min(99.9, Math.round(percent * 10) / 10) : percent
  }

  private valueText(mark: { word: string } | undefined): string | undefined {
    const figure =
      this.detail ??
      (mark && this.known
        ? `${formatNumber(this.rounded, Number.isInteger(this.rounded) ? 0 : 1)}%`
        : undefined)
    return [figure, mark?.word].filter(Boolean).join(', ') || undefined
  }

  protected override render(): TemplateResult {
    const state = this.resolvedState
    const mark =
      state === 'busy'
        ? undefined
        : {
            word: WORK_STATE_LABEL[state].toLowerCase(),
            icon:
              state === 'paused' ? 'multimedia-player-pauze' : TONE_ICON[WORK_STATE_TONE[state]],
          }
    const head = !this.hideLabel && (this.label || this.detail)
    const glyph = mark
      ? renderIcon(mark.icon, { size: 16, className: 'lintje-progress__mark' })
      : nothing
    // Without a head the glyph stands before the track, so the state is never colour alone.
    const track = this.renderTrack(mark)
    return html`<div class=${classMap({ 'lintje-progress': true, [`lintje-progress--${state}`]: true })}>
      ${
        head
          ? html`<div class="lintje-progress__head">
              <span class="lintje-progress__label">${glyph}${this.label}</span>
              <span class="lintje-progress__detail">${this.detail ?? nothing}<slot></slot></span>
            </div>
            ${track}`
          : mark
            ? html`<div class="lintje-progress__row">${glyph}${track}</div>`
            : track
      }
    </div>`
  }

  private renderTrack(mark: { word: string } | undefined): TemplateResult {
    return html`<div
        class=${classMap({ 'lintje-progress__track': true, 'is-indeterminate': !this.known })}
        role="progressbar"
        aria-label=${this.label}
        aria-valuemin="0"
        aria-valuemax="100"
        aria-valuenow=${this.known ? this.rounded : nothing}
        aria-valuetext=${this.valueText(mark) ?? nothing}
      >
        <div
          class="lintje-progress__fill"
          ${styleProps({ width: this.known ? `${this.percent}%` : null })}
        ></div>
      </div>`
  }
}

define('lintje-progress-bar', LintjeProgressBar)

declare global {
  interface HTMLElementTagNameMap {
    'lintje-progress-bar': LintjeProgressBar
  }
}
