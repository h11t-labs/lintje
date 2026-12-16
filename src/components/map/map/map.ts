/**
 * `<lintje-map>` — a map in its tile, or with `plain` on the page without one.
 *
 * A new layer shows at once and expects the host to confirm it in the next `data`. With
 * `tile.expandable` the same map shows again in the modal, whose own events stop here. With
 * `data.controls.lasso`, `.circle` or `.rect` a drawn area chooses every mark in it; the host
 * keeps the area in its URL and sends it back as `selectedArea`. A point, or an area with its own
 * `polygon`, that the host chooses with a new `selectedId` pans to the middle when it is not clear
 * in view. A mark with an `href` goes there after its `lintje-mark-select`, and undoing goes to
 * `data.clearHref`: the event is cancelable, and a host that routes itself cancels it. A modifier
 * or middle click on such a mark opens its `href` in a new tab, without that event.
 *
 * Events: `lintje-mark-select` `{ id, label, href? }` (deselected, `id: null` and
 * `href: data.clearHref`), `lintje-layer-change` `{ value: string }` (the chosen layer's value),
 * `lintje-area-select` `{ area, ids }` (undone, `{ area: null, ids: [] }`), `lintje-navigate`
 * `{ href, newTab? }` (to a mark's `href` or `data.clearHref`; cancelable).
 */
import {
  html,
  nothing,
  type PropertyDeclarations,
  type PropertyValues,
  type TemplateResult,
} from 'lit'
import { define, type FrameSettings } from '../../../core/element'
import { shadowCss } from '../../../core/styles'
import { spanStyles } from '../../shared/grid-item-element'
import { ChartController } from '../../shared/charts/shared/controller'
import { MAP_HEIGHT, renderMap, type MapOptions } from '../../shared/charts/map-chart/map-chart'
import {
  assumed,
  figureless,
  mapDrawings,
  routeStep,
  type MapDrawing,
} from '../../shared/charts/map-chart/drawings'
import { renderChartSkeleton } from '../../shared/charts/shared/chart-states'
import { chartStyles } from '../../shared/charts/shared/chart-styles'
import { mapStyles } from '../../shared/charts/map-chart/map-styles'
import { LintjeContentTileElement, plainStateStyles } from '../../shared/content-tile'
import { downloadCsv, downloadPng, type CsvCell } from '../../shared/download'
import { MediaController } from '../../../core/media'
import { onPrintMedia } from '../../../core/print'
import skeletonCss from '../../feedback/skeleton/skeleton.css?inline'
import tileHostCss from '../../shared/view-tile.css?inline'
import '../../feedback/announcement/announcement'
import '../../layout/tile/tile'
import '../../overlays/tooltip/tooltip'
import type { MapData } from '../../../types'
import type { HeadingLevel } from '../../shared/heading'
import type { MapValue } from '../../shared/charts/shared/types'

export class LintjeMap extends LintjeContentTileElement {
  // `skeletonCss` carries `.lintje-skeleton`, the markup of `components/shared/charts/shared/chart-states.ts`.
  static override styles = [
    spanStyles,
    shadowCss(tileHostCss),
    ...plainStateStyles,
    shadowCss(skeletonCss),
    ...chartStyles,
    ...mapStyles,
  ]

  static override properties: PropertyDeclarations = {
    data: { attribute: false },
    plain: { type: Boolean, reflect: true },
    level: { type: Number },
    layer: { state: true },
  }

  /** The map's marks, layers, selection and display options (`MapData`). */
  declare data?: MapData | null
  /** The title's heading level, 2 to 6; `h3` when unset. It changes the element, not the look. */
  declare level?: HeadingLevel

  /**
   * On an application page: no tile, so no title or tile buttons, but with its states and notice;
   * the page's heading names it.
   */
  plain: boolean = false

  /** The chosen layer, shown before the host confirms it. */
  declare layer?: string

  readonly #map = new ChartController(() => this.requestUpdate())
  // A shared controller would share a hover between the tile's map and the modal's.
  #modalMap: ChartController | null = null
  readonly #mobile = new MediaController(this)
  #layerSeen: string | undefined = undefined
  #offPrint: (() => void) | null = null

  protected override get dataSettings(): FrameSettings | undefined {
    return this.data ?? undefined
  }

  override connectedCallback(): void {
    super.connectedCallback()
    // The scale bar is drawn in the render: it is redrawn before the paper is laid out.
    this.#offPrint = onPrintMedia((printing) => {
      this.#map.leaflet?.print(printing)
      if (this.isUpdatePending) this.performUpdate()
    })
  }

  override disconnectedCallback(): void {
    this.#offPrint?.()
    this.#offPrint = null
    this.#map.detach()
    this.#modalMap?.detach()
    this.#modalMap = null
    super.disconnectedCallback()
  }

  protected override expandChanged(open: boolean): void {
    if (open) {
      this.#modalMap ??= new ChartController(() => this.requestUpdate())
    } else {
      this.#modalMap?.detach()
      this.#modalMap = null
    }
  }

  protected override willUpdate(changed: PropertyValues<this>): void {
    super.willUpdate(changed)
    // Watches `data.layer`, not the object: a `data` that changed for another reason must not
    // throw the reader back to the layer they switched away from.
    if (!changed.has('data')) return
    if (this.plain) this.sayPlainLoading(this.data?.state, changed.get('data')?.state)
    if (this.data?.layer !== this.#layerSeen) {
      this.#layerSeen = this.data?.layer
      this.layer = this.data?.layer
    }
  }

  /** Where the shown map is: the modal while it is open, else the tile or, plain, the element. */
  private get scope(): ParentNode | null {
    if (this.expanded) return this.renderRoot.querySelector('lintje-modal')
    return this.plain ? this.renderRoot : this.renderRoot.querySelector('lintje-tile')
  }

  private png(): void {
    // Both maps are light children of what they are slotted into; the tag says which one is shown.
    const scope = this.scope
    const svg = scope?.querySelector<SVGSVGElement>('.leaflet-overlay-pane svg')
    if (svg) void downloadPng((this.data?.download || undefined)?.filename ?? 'kaart', svg)
  }

  private csv(): void {
    const data = this.data
    if (!data?.download) return
    const unit = data.unit ?? 'aantal'
    const drawings = mapDrawings(data, unit)
    // A stacked map names each row's layer in `Laag`. The header keeps the map's unit only while
    // every layer speaks it; a layer in another unit says its own after its name.
    const stacked = data.variant === 'plots'
    const shared = drawings.every((drawing) => drawing.unit === unit)
    const layerName = (drawing: MapDrawing): string =>
      shared || !drawing.unit ? drawing.name : `${drawing.name} (${drawing.unit})`
    const detailed = drawings.some((drawing) => drawing.values.some((value) => value.detail))
    // A route's stops have no figure: their place on the route stands in the figure's column,
    // or beside it when other layers have figures, and an assumed stretch to a stop says so in
    // its own.
    const routeOnly = drawings.every(figureless)
    const stepped = !routeOnly && drawings.some(figureless)
    const estimated = drawings.some((drawing) =>
      drawing.values.some((value) => assumed(drawing, value)),
    )
    const step = (drawing: MapDrawing, value: MapValue): number | null =>
      figureless(drawing) ? routeStep(drawing, value).step || null : null
    downloadCsv(data.download.filename, [
      [
        '',
        routeOnly ? 'Punt' : shared ? unit : '',
        ...(stepped ? ['Punt'] : []),
        ...(stacked ? ['Laag'] : []),
        ...(estimated ? ['Verloop'] : []),
        ...(detailed ? ['Toelichting'] : []),
      ],
      ...drawings.flatMap((drawing) =>
        drawing.values.map((value): CsvCell[] => [
          value.label,
          routeOnly ? step(drawing, value) : figureless(drawing) ? null : value.value,
          ...(stepped ? [step(drawing, value)] : []),
          ...(stacked ? [layerName(drawing)] : []),
          ...(estimated ? [assumed(drawing, value) ? drawing.estimateLabel : null] : []),
          ...(detailed ? [value.detail] : []),
        ]),
      ),
    ])
  }

  protected override render(): TemplateResult | typeof nothing {
    const data = this.data
    if (!data) return nothing
    const ready = (data.state ?? 'ready') === 'ready'
    const subtitle =
      this.#mobile.matches && data.mobileSubtitle ? data.mobileSubtitle : data.subtitle
    const height = data.height ?? (this.#mobile.matches ? MAP_HEIGHT.mobile : MAP_HEIGHT.desktop)
    if (this.plain)
      return this.renderPlain({
        ...data,
        skeleton: renderChartSkeleton({ kind: 'map', height: `${height}px`, status: false }),
        content: () => renderMap({ ...data, layer: this.layer }, this.mapOptions(this.#map)),
      })

    return html`<lintje-tile
      id=${this.id ? `${this.id}-tile` : nothing}
      level=${this.level ?? nothing}
      span=${data.span ?? nothing}
      heading=${data.title ?? nothing}
      ?collapsed-mobile=${Boolean(data.collapsedMobile)}
      icon=${data.icon ?? nothing}
      subtitle=${subtitle ?? nothing}
      intro=${data.intro ?? nothing}
      footnote=${data.footnote ?? nothing}
      ?legend-below=${Boolean(data.legendBelow)}
      ?expandable=${Boolean(data.expandable) && ready}
      ?download=${Boolean(data.download) && ready}
      state=${data.state ?? 'ready'}
      message=${data.message ?? nothing}
      last-known=${data.lastKnown ?? nothing}
      content-height=${`${height}px`}
      @lintje-tile-expand=${(event: Event) => {
        event.stopPropagation()
        this.expand(true)
      }}
      @lintje-tile-download=${(event: Event) => {
        event.stopPropagation()
        this.csv()
      }}
    >
      ${
        data.notice
          ? html`<lintje-announcement slot="notice" .data=${data.notice}></lintje-announcement>`
          : nothing
      }
      ${this.content(`${height}px`)}
    </lintje-tile>

    ${this.renderExpandModal(
      this.expanded && this.#modalMap
        ? renderMap({ ...data, layer: this.layer }, this.mapOptions(this.#modalMap, true))
        : nothing,
      {
        heading: data.title,
        subtitle,
        footnote: data.footnote,
        csv: data.download ? () => this.csv() : undefined,
        // No PNG on a basemap: the svg holds the data only, and the tiles come from another
        // origin, which taints a canvas anyway.
        png: data.basemap ? undefined : () => this.png(),
      },
    )}`
  }

  /** The map, or its skeleton for the tile's `loading` slot; empty and error are the tile's. */
  private content(height: string): TemplateResult | typeof nothing {
    const data = this.data as MapData
    switch (data.state ?? 'ready') {
      case 'loading':
        return html`<div slot="loading">${renderChartSkeleton({ kind: 'map', height, status: false })}</div>`
      case 'empty':
      case 'error':
        return nothing
      default:
        return renderMap({ ...data, layer: this.layer }, this.mapOptions(this.#map))
    }
  }

  /**
   * The host may take the choice over by cancelling the event; else the page goes to its `href`.
   * A modifier or middle click opens the `href` in a new tab, without the event.
   */
  private select(
    detail: { id: string | null; label: string | null; href?: string },
    newTab = false,
  ): void {
    if (newTab) {
      if (detail.href) this.followLink(detail.href, undefined, undefined, { newTab: true })
    } else if (this.emit('lintje-mark-select', detail) && detail.href) this.followLink(detail.href)
  }

  /** Refocuses the chosen mark so clearing does not drop a keyboard user at the top; the map area
   * takes the focus when the mark is gone after a redraw. */
  private async focusMark(id: string): Promise<void> {
    await this.updateComplete
    const scope = this.scope
    const mark = scope?.querySelector<SVGElement>(`[data-mark-id="${CSS.escape(id)}"]`)
    const target = mark ?? scope?.querySelector<HTMLElement>('.leaflet-container')
    // The map takes the focus from a script only; it does not join the tab order for it.
    if (target && !target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1')
    target?.focus()
  }

  private mapOptions(controller: ChartController, expanded = false): MapOptions {
    return {
      controller,
      description: this.data?.description,
      mobile: this.#mobile.matches,
      mode: this.resolvedMode,
      expanded,
      onSelect: ({ id, label, href }, newTab) => this.select({ id, label, href }, newTab),
      onClear: (previousId) => {
        // A selection kept in the URL is cleared by a URL change: `clearHref` undoes it.
        this.select({ id: null, label: null, href: this.data?.clearHref })
        void this.focusMark(previousId)
      },
      onLayerChange: (value) => {
        this.layer = value
        this.emit('lintje-layer-change', { value })
      },
      onArea: (area, ids) => this.emit('lintje-area-select', { area, ids }),
    }
  }
}

define('lintje-map', LintjeMap)

declare global {
  interface HTMLElementTagNameMap {
    'lintje-map': LintjeMap
  }
}
