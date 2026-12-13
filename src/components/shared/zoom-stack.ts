/**
 * The zoom buttons top right of a drawing the reader zooms and pans, and the hint along its
 * bottom, for `<lintje-graph>` and `<lintje-map>` (`zoom-stack.css`). Each button sits in a
 * tooltip that names it. The element gives what the buttons do, and its own classes beside the
 * block's for its place and its selectors.
 */
import { html, nothing, type TemplateResult } from 'lit'
import { chartIcon, ZOOM_CONTROLS } from './charts/shared/chart-icons'
import '../overlays/tooltip/tooltip'

export type ZoomAction = (typeof ZOOM_CONTROLS)[number]['action']

export interface ZoomButton {
  action: string
  label: string
  /** The icon's file name; `text` stands in while no file has that name. */
  icon: string
  text: string
  flip?: 'horizontal' | 'vertical'
  act: () => void
}

/** The element's own classes on the stack, on each tooltip and on each button. */
export interface ZoomClasses {
  stack: string
  tip: string
  button: string
}

/** In, out and back, in that order, with the labels the map gives them unless `labels` says otherwise. */
export function zoomButtons(
  act: Record<ZoomAction, () => void>,
  labels: Partial<Record<ZoomAction, string>> = {},
): ZoomButton[] {
  return ZOOM_CONTROLS.map((control) => ({
    action: control.action,
    label: labels[control.action] ?? control.label,
    icon: control.name,
    text: control.text,
    flip: 'flip' in control ? control.flip : undefined,
    act: act[control.action],
  }))
}

/** The stack; `after` stands under the buttons inside it, as the map's drawing tools. */
export function renderZoomStack(
  buttons: readonly ZoomButton[],
  classes: ZoomClasses,
  after: unknown = nothing,
): TemplateResult {
  return html`<div class="lintje-zoom-stack ${classes.stack}">
    ${buttons.map(
      (button) => html`<lintje-tooltip class="lintje-zoom-stack__tip ${classes.tip}"
          text=${button.label} placement="left" no-describe>
        <button type="button" class="lintje-zoom-stack__button ${classes.button}"
                aria-label=${button.label}
                @click=${button.act}>${chartIcon(button.icon, button.text, 16, button.flip)}</button>
      </lintje-tooltip>`,
    )}
    ${after}
  </div>`
}

/** The hint, while there is one; a status, so a screen reader hears it once. */
export function renderZoomHint(
  text: string | null | undefined,
  className: string,
): TemplateResult | typeof nothing {
  return text ? html`<p class="lintje-zoom-hint ${className}" role="status">${text}</p>` : nothing
}
