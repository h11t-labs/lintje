/**
 * `<lintje-stepper>` — the steps of a form that takes more than one screen, or the phases of a
 * process.
 *
 * The host decides which step is current; the element never reads the URL. A step still to come
 * does nothing: jumping ahead is not possible. A plain click on a done step is sent as
 * `lintje-navigate`, which a host that routes cancels. In a column every step carries its own
 * content; in a row and on a phone only the current step shows its content, under the row or the
 * bar.
 *
 * Events: `lintje-navigate` `{ href }`.
 */
import {
  html,
  nothing,
  type PropertyDeclarations,
  type PropertyValues,
  type TemplateResult,
} from 'lit'
import { classMap } from 'lit/directives/class-map.js'
import { LintjeElement, define } from '../../../core/element'
import { MediaController, MOBILE } from '../../../core/media'
import { shadowCss } from '../../../core/styles'
import { iconStyles, renderIcon } from '../../../icons/render'
import '../../feedback/progress-bar/progress-bar'
import stepperCss from './stepper.css?inline'
import { isPlainClick } from '../../../core/links'
import { FrameResizeObserver } from '../../shared/frame-resize-observer'
import { TONE_ICON } from '../../shared/tone'

export type StepState = 'done' | 'current' | 'next'

export interface Step {
  label: string
  href?: string
  state: StepState
  /** How many errors a done step still has; the check becomes the error glyph, with "2 fouten". */
  errors?: number
  /** A short line under the label, in Dutch as the host wrote it: "aug – sept 2023". */
  meta?: string
  /** A sentence or two about the step, shown only when the steps stand in a column. */
  description?: string
  /**
   * The name of the step's slot: a child of `<lintje-stepper>` with `slot="<value>"` is the
   * step's own content, any Lintje element or plain HTML. It inherits the text colour; the host
   * decides what it shows.
   */
  value?: string
}

export type StepperLayout = 'row' | 'column'
export type StepperOrientation = 'horizontal' | 'vertical'

export function errorText(errors: number): string {
  return errors === 1 ? '1 fout' : `${errors} fouten`
}

export function position(steps: Step[]): {
  place: number
  total: number
  percent: number
  state: 'busy' | 'done'
} {
  const total = steps.length
  const current = steps.findIndex((step) => step.state === 'current')
  const done = steps.filter((step) => step.state === 'done').length
  const place = current < 0 ? done : current + 1
  // The bar shows the place; it reads as done only when every step is, not on the last one open.
  const state = total > 0 && done === total ? 'done' : 'busy'
  return { place, total, percent: total ? Math.round((place / total) * 100) : 0, state }
}

/**
 * Row or column. In a column the steps' width cannot be measured, so the width remembered from
 * the last row decides when the row fits again.
 */
export function chooseLayout(
  layout: StepperLayout,
  available: number,
  needed: number,
  remembered: number,
): StepperLayout {
  if (layout === 'row') return needed > available ? 'column' : 'row'
  return remembered > 0 && remembered <= available ? 'row' : 'column'
}

const STATE_TEXT: Record<StepState, string> = {
  done: 'gedaan',
  current: 'huidige stap',
  next: 'nog niet aan de beurt',
}

export class LintjeStepper extends LintjeElement {
  static override styles = [iconStyles, shadowCss(stepperCss)]

  static override properties: PropertyDeclarations = {
    steps: { attribute: false },
    label: { type: String },
    orientation: { type: String },
    layout: { state: true },
  }

  /** Steps in order, with their labels and states. */
  steps: Step[] = []
  /** Accessible name of the step navigation; defaults to `Stappen`. */
  label: string = 'Stappen'
  /**
   * `horizontal` lays the steps in a row and stands them up when the row does not fit; on a phone
   * it becomes one line with a bar. `vertical` always stands them in a column, on a phone too.
   */
  orientation: StepperOrientation = 'horizontal'
  protected layout: StepperLayout = 'row'

  #mobile = new MediaController(this, MOBILE)
  // The steps too: wider letter or word spacing widens a label, not the element.
  #resize = new FrameResizeObserver(() => this.fit())
  #watched = new WeakSet<Element>()
  #rowWidth = 0

  override connectedCallback(): void {
    super.connectedCallback()
    this.#resize.observe(this)
  }

  override disconnectedCallback(): void {
    this.#resize.disconnect()
    this.#watched = new WeakSet()
    super.disconnectedCallback()
  }

  protected override willUpdate(changed: PropertyValues<this>): void {
    super.willUpdate(changed)
    // Other steps have another width, which only a row can tell: measured again from there.
    const width = (steps: Step[] | undefined): string =>
      JSON.stringify((steps ?? []).map((step) => [step.label, step.meta, step.errors, step.state]))
    const reworded = changed.has('steps') && width(changed.get('steps')) !== width(this.steps)
    if (changed.has('orientation') || reworded) this.layout = this.vertical ? 'column' : 'row'
  }

  protected override updated(changed: PropertyValues<this>): void {
    super.updated(changed)
    this.watchSteps()
    this.fit()
  }

  private watchSteps(): void {
    for (const step of this.renderRoot.querySelectorAll('.lintje-stepper__step')) {
      if (this.#watched.has(step)) continue
      this.#watched.add(step)
      this.#resize.observe(step)
    }
  }

  private get vertical(): boolean {
    return this.orientation === 'vertical'
  }

  private get current(): Step | undefined {
    return this.steps.find((step) => step.state === 'current')
  }

  private fit(): void {
    if (this.vertical) return
    const list = this.renderRoot.querySelector<HTMLElement>('.lintje-stepper__list')
    if (!list) return
    // The lines stretch to fill the row: what it needs is its width with each line at its minimum.
    let slack = 0
    for (const line of list.querySelectorAll<HTMLElement>('.lintje-stepper__line')) {
      slack += line.offsetWidth - (parseFloat(getComputedStyle(line).minWidth) || 0)
    }
    const needed = list.scrollWidth - slack
    if (this.layout === 'row') this.#rowWidth = needed
    const next = chooseLayout(this.layout, list.clientWidth, needed, this.#rowWidth)
    if (next !== this.layout) this.layout = next
  }

  private follow(event: MouseEvent, href: string): void {
    if (isPlainClick(event)) this.followLink(href, event)
  }

  private renderMarker(step: Step, index: number): TemplateResult {
    const failed = step.state === 'done' && Boolean(step.errors)
    const classes = classMap({
      'lintje-stepper__marker': true,
      [`is-${step.state}`]: true,
      'is-error': failed,
    })
    let glyph: TemplateResult | typeof nothing | string = String(index + 1)
    if (step.state === 'done') {
      glyph = renderIcon(failed ? TONE_ICON.error : 'functioneel-vinkje', { size: 16 })
    }
    return html`<span class=${classes} aria-hidden="true">${glyph}</span>`
  }

  private renderName(step: Step): TemplateResult {
    if (step.state === 'done' && step.href) {
      const href = step.href
      return html`<a
        class="lintje-stepper__name lintje-stepper__name--link"
        href=${href}
        @click=${(event: MouseEvent) => this.follow(event, href)}
        >${step.label}<span class="visually-hidden">, ${STATE_TEXT.done}</span></a
      >`
    }
    return html`<span class="lintje-stepper__name"
      >${step.label}<span class="visually-hidden">, ${STATE_TEXT[step.state]}</span></span
    >`
  }

  /** Only with a name: a slot bound to `undefined` would be the default slot and take every child. */
  private renderContent(step: Step | undefined): TemplateResult | typeof nothing {
    if (!step?.value) return nothing
    return html`<div class="lintje-stepper__content"><slot name=${step.value}></slot></div>`
  }

  /** The line to the next step stands on the label's line, so the meta line may run under it. */
  private renderBody(step: Step, last: boolean): TemplateResult {
    const column = this.layout === 'column'
    const description = column ? step.description : undefined
    return html`<div class="lintje-stepper__body">
      <div class="lintje-stepper__head">
        ${this.renderName(step)}${
          step.state === 'done' && step.errors
            ? html`<span class="lintje-stepper__errors">${errorText(step.errors)}</span>`
            : nothing
        }${last ? nothing : html`<span class="lintje-stepper__line"></span>`}
      </div>
      ${description ? html`<p class="lintje-stepper__description">${description}</p>` : nothing}${
        step.meta ? html`<span class="lintje-stepper__meta">${step.meta}</span>` : nothing
      }${column ? this.renderContent(step) : nothing}
    </div>`
  }

  /** The phone form shows no done steps, so their errors get a line of their own. */
  private renderFailed(): TemplateResult | typeof nothing {
    const failed = this.steps.filter((step) => step.state === 'done' && step.errors)
    if (!failed.length) return nothing
    const first = failed[0]
    const text = failed.length === 1 ? '1 stap met fouten' : `${failed.length} stappen met fouten`
    const content = html`${text}<span class="visually-hidden"
        >: ${first.label}, ${errorText(first.errors!)}</span
      >`
    const href = first.href
    const link = href
      ? html`<a
          class="lintje-stepper__failed-link"
          href=${href}
          @click=${(event: MouseEvent) => this.follow(event, href)}
          >${content}</a
        >`
      : html`<span>${content}</span>`
    return html`<p class="lintje-stepper__failed">
      ${renderIcon(TONE_ICON.error, { size: 16, className: 'lintje-stepper__failed-icon' })}${link}
    </p>`
  }

  private renderPhone(): TemplateResult {
    const { place, total, percent, state } = position(this.steps)
    const current = this.steps[place - 1]
    const text = `Stap ${place} van ${total}`
    return html`<nav class="lintje-stepper lintje-stepper--phone" aria-label=${this.label}>
      <div class="lintje-stepper__summary">
        <strong class="lintje-stepper__current">${current?.label ?? ''}</strong>
        <span class="lintje-stepper__count">${text}</span>
      </div>
      ${this.renderFailed()}
      <lintje-progress-bar
        hide-label
        label=${text}
        value=${percent}
        state=${state}
      ></lintje-progress-bar>
      ${this.renderContent(this.current)}
    </nav>`
  }

  protected override render(): TemplateResult | typeof nothing {
    // Without steps there is no rail: an empty landmark would read as a gap.
    if (!this.steps.length) return nothing
    if (this.#mobile.matches && !this.vertical) return this.renderPhone()
    return html`<nav class="lintje-stepper" aria-label=${this.label}>
      <ol class="lintje-stepper__list lintje-stepper__list--${this.layout}" role="list">
        ${this.steps.map(
          (step, index) => html`<li
            class=${classMap({
              'lintje-stepper__step': true,
              [`is-${step.state}`]: true,
            })}
            aria-current=${step.state === 'current' ? 'step' : nothing}
          >
            ${this.renderMarker(step, index)}${this.renderBody(step, index === this.steps.length - 1)}
          </li>`,
        )}
      </ol>
      ${this.layout === 'row' ? this.renderContent(this.current) : nothing}
    </nav>`
  }
}

define('lintje-stepper', LintjeStepper)

declare global {
  interface HTMLElementTagNameMap {
    'lintje-stepper': LintjeStepper
  }
}
