/** Chart tooltip: a heading, then every series with a color swatch and value. */
import { html, nothing, type TemplateResult } from 'lit'
import { directive, Directive, PartType, type ElementPart, type PartInfo } from 'lit/directive.js'
import { styleProps } from '../../../../core/style-props'
import type { ChartController, TooltipState } from './controller'
import { isKeyMark, renderKeyMark, renderSymbol } from './axes'
import { lineCasing } from './colors'

/** The top under a mark, else over it; for a large area it clears only the middle. */
function clearOf(y: number, reach: number, height: number, room: number): number | undefined {
  return [reach + 4, 12]
    .flatMap((gap) => [y + gap, y - gap - height])
    .find((top) => top >= 0 && top + height <= room)
}

/**
 * Places the tooltip right of its mark, flipping near the tile's edge and rising near its
 * foot; under or over a mark of a known height where neither side has room. A directive, not a `ref`: it runs
 * on every move. Coordinates go through the CSSOM because `style-src 'self'` drops style
 * attributes.
 */
class PlaceTooltipDirective extends Directive {
  constructor(partInfo: PartInfo) {
    super(partInfo)
    if (partInfo.type !== PartType.ELEMENT) {
      throw new Error('placeTooltip only works on an element')
    }
  }

  render(_state: TooltipState): typeof nothing {
    return nothing
  }

  override update(part: ElementPart, [state]: [TooltipState]): typeof nothing {
    const element = part.element as HTMLElement
    // It glides from mark to mark, not to its first place: it would cross the pointer on its way.
    const first = !element.style.left
    if (first) element.style.transition = 'none'
    element.style.top = `${Math.max(0, state.y - 12)}px`
    // The size follows from the content, which has committed by the next frame.
    requestAnimationFrame(() => {
      if (!element.isConnected) return
      const available = element.parentElement?.clientWidth ?? Infinity
      const width = element.offsetWidth
      // Within the chart top to bottom too: past its foot a modal's body would cut it off.
      const room = element.parentElement?.clientHeight ?? Infinity
      const height = element.offsetHeight
      let top: number | undefined = Math.min(state.y - 12, room - height)
      let left = state.side === 'left' ? state.x - 12 - width : state.x + 12
      // It takes the pointer, so it never stands over its own mark: what does not fit right
      // of it goes left of it, or of where the mark ends (`flip`).
      if (left + width > available - 8) {
        left = (state.flip ?? state.x) - 12 - width
        if (left < 0) {
          left = (available - width) / 2
          if (state.reach != null) top = clearOf(state.y, state.reach, height, room)
        }
      }
      // With room on no side it covers its mark, and lets the pointer through to it.
      element.style.pointerEvents = top === undefined ? 'none' : ''
      element.style.top = `${Math.max(0, top ?? Math.min(state.y - 12, room - height))}px`
      element.style.left = `${Math.max(0, Math.min(left, available - width - 8))}px`
      if (first) {
        void element.offsetWidth
        element.style.transition = ''
      }
    })
    return nothing
  }
}

const placeTooltip = directive(PlaceTooltipDirective)

export function renderTooltip(controller: ChartController): TemplateResult | typeof nothing {
  const state = controller.tooltip
  if (!state) return nothing
  const { content } = state
  return html`
    <div class="lintje-chart-tooltip" ${placeTooltip(state)}
         @mouseenter=${() => controller.enterTooltip()} @mouseleave=${() => controller.leaveTooltip()}>
      ${content.kicker ? html`<p class="lintje-chart-tooltip__kicker">${content.kicker}</p>` : nothing}
      <p class="lintje-chart-tooltip__title">${content.title}${
        content.note
          ? html` <span class="lintje-chart-tooltip__title-note">${content.note}</span>`
          : nothing
      }</p>
      ${content.rows.map(
        (row) => html`
        <p class="lintje-chart-tooltip__row ${row.divider ? 'lintje-chart-tooltip__row--divider' : ''} ${row.note ? 'lintje-chart-tooltip__row--note' : ''} ${row.part ? 'lintje-chart-tooltip__row--part' : ''}">
          <span class="lintje-chart-tooltip__label">
            ${
              row.symbol
                ? html`<svg class="lintje-chart-tooltip__marker lintje-chart-tooltip__marker--symbol"
                            viewBox="0 0 14 14" ${styleProps({ color: row.color })}
                            aria-hidden="true" focusable="false">${renderSymbol(row.symbol, row.color, 7)}</svg>`
                : isKeyMark(row.marker)
                  ? html`<svg class="lintje-chart-tooltip__marker lintje-chart-tooltip__marker--symbol"
                              viewBox="0 0 14 14" ${styleProps({ color: row.color })}
                              aria-hidden="true" focusable="false">${renderKeyMark(row.marker, row.color, 7)}</svg>`
                  : row.marker
                    ? html`<span class="lintje-chart-tooltip__marker lintje-chart-tooltip__marker--${row.marker}"
                               ${styleProps({ color: row.color })}></span>`
                    : row.color
                      ? html`<span class="lintje-chart-tooltip__marker"
                                   ${styleProps({
                                     background: row.color,
                                     // A light colour keeps the dark edge it has in the legend.
                                     'box-shadow': lineCasing(row.color)
                                       ? `inset 0 0 0 1px ${lineCasing(row.color)}`
                                       : undefined,
                                   })}></span>`
                      : nothing
            }
            ${row.label}
          </span>
          <span class="lintje-chart-tooltip__value">${row.value}${
            row.aside
              ? html`<span class="lintje-chart-tooltip__note"> · ${row.aside}</span>`
              : nothing
          }</span>
        </p>
      `,
      )}
      ${content.events?.map(
        (event) => html`
        <p class="lintje-chart-tooltip__event">
          <span class="lintje-event-chip"><span class="lintje-event-chip__number">${event.number}</span></span>
          <span>${event.label}</span>
        </p>
      `,
      )}
    </div>
  `
}
