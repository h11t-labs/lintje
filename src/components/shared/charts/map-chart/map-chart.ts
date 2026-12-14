/**
 * The map: its chrome — the legend above it, the layer switcher, the zoom buttons, the select
 * button with its menu of tools, the scale and the selection panel — around the surface that
 * draws it (`leaflet.ts`).
 */
import { html, nothing, svg, type TemplateResult } from 'lit'
import { ref } from 'lit/directives/ref.js'
import { keyed } from 'lit/directives/keyed.js'
import { passFocus } from '../../../../core/focus'
import { styleProps } from '../../../../core/style-props'
import { formatNumber } from '../../../../core/format'
import { isNewTabClick } from '../../../../core/links'
import { chartIcon } from '../shared/chart-icons'
import { renderZoomHint, renderZoomStack, zoomButtons } from '../../zoom-stack'
import { nameTip } from '../../name-tip'
import { renderIcon } from '../../../../icons/render'
import { renderTooltip } from '../shared/tooltip'
import { drawingRole } from '../shared/axes'
import { HINT_MS, hintText, wheelDoublings, zoomsWith } from '../shared/wheel'
import { LeafletSurface } from './leaflet'
import { overviewFits, overviewSize, renderOverview } from '../../overview'
import { lengthPx } from '../../../../core/length'
import { seriesShapePath } from '../shared/series-shapes'
import { DEFAULT_SERIES_COLOR, lineCasing } from '../shared/colors'
import { seriesStyle } from './series-style'
import { nextRow, rowByLetter, type MenuItem } from '../../../actions/menu-button/menu-button'
import type { ChartController, ChartOptions } from '../shared/controller'
import type { Mode } from '../../../../core/element'
import { figureless, mapDrawings, routeStep, withUnit, type MapDrawing } from './drawings'
import { seriesKey } from './marks'
import { renderMapLegend } from './map-legend'
import type { MapArea, MapControls, MapSpec, MapTool, MapValue } from '../shared/types'
import { idsInArea, isRect } from './area'
import { keyboardFocus } from './reveal'
import { standsIn } from '../../../../core/focus'
import { titleWhenCut } from '../../cut-text'
import '../../../overlays/popover/popover'
import { answerEscape, isFreshEscape } from '../../../../core/escape'

/** The map's own height in a tile: on a phone taller, so all its buttons fit on the touch size. */
export const MAP_HEIGHT = { desktop: 400, mobile: 280 } as const

const DEFAULT_CONTROLS: Required<MapControls> = {
  zoom: true,
  wheel: true,
  drag: true,
  reset: true,
  lasso: false,
  circle: false,
  rect: false,
  scale: true,
  overview: true,
  legend: true,
}

/** The drawing tools under the zoom buttons, in the order the menu lists them. */
const AREA_TOOLS: { tool: MapTool; name: string; text: string; label: string }[] = [
  { tool: 'lasso', name: 'functioneel-lasso', text: 'Lasso', label: 'Selecteer met een lasso' },
  {
    tool: 'circle',
    name: 'functioneel-cirkelselectie',
    text: 'Cirkel',
    label: 'Selecteer met een cirkel',
  },
  {
    tool: 'rect',
    name: 'functioneel-rechthoekselectie',
    text: 'Rechthoek',
    label: 'Selecteer met een rechthoek',
  },
]

/**
 * How to draw with a tool, under the map, in the way the reader works: with a pointer (on a phone
 * the short form, for a finger), or with the keyboard while its focus is in the map.
 */
export const TOOL_HINTS: Record<MapTool, { pointer: string; short: string; keys: string }> = {
  lasso: {
    pointer: 'Sleep om te kiezen, of klik de hoeken · Escape stopt',
    short: 'Sleep om te kiezen',
    keys: 'Pijltoetsen schuiven de kaart · Enter zet een hoek, Enter op de eerste sluit · Escape stopt',
  },
  circle: {
    pointer: 'Sleep van het midden naar de rand, of klik het midden en dan de rand · Escape stopt',
    short: 'Sleep van het midden naar de rand',
    keys: 'Pijltoetsen schuiven de kaart · Enter zet het midden, daarna de rand · Escape stopt',
  },
  rect: {
    pointer: 'Sleep van hoek naar hoek, of klik twee hoeken · Escape stopt',
    short: 'Sleep van hoek naar hoek',
    keys: 'Pijltoetsen schuiven de kaart · Enter zet een hoek, daarna de andere · Escape stopt',
  },
}

/* --- The wheel ---------------------------------------------------------------- */

/** The hint, for a moment; another wheel keeps it. */
function showHint(controller: ChartController): void {
  controller.mapHint = hintText()
  if (controller.mapHintTimer) clearTimeout(controller.mapHintTimer)
  controller.mapHintTimer = setTimeout(() => {
    controller.mapHint = null
    controller.mapHintTimer = null
    controller.requestUpdate()
  }, HINT_MS)
  controller.requestUpdate()
}

/* --- The scale ---------------------------------------------------------------- */

/** The distance of the scale, in m or km: the figure beside the bracket. */
export function scaleLabel(metres: number): string {
  const km = metres >= 1000
  const value = km ? metres / 1000 : metres
  return `${formatNumber(value, Number.isInteger(value) ? 0 : 1)} ${km ? 'km' : 'm'}`
}

/* --- The map ------------------------------------------------------------------ */

/**
 * What the map sends back. `description` and `selectedId` come from the map's own data, so
 * the chart options of those names are omitted.
 */
export interface MapOptions extends Omit<ChartOptions, 'description' | 'onSelect' | 'selectedId'> {
  description?: string
  /** The element's mode, which only the browser knows: in dark the map draws `basemapDark`. */
  mode?: Mode
  /**
   * An area or point was clicked; the whole mark travels, as the panel needs its figure. `newTab`
   * for a modifier or middle click on a mark with an `href`, which leaves the selection be.
   */
  onSelect?: (mark: MapValue, newTab?: boolean) => void
  /** The selection was undone (chosen mark again, empty map, Escape, close); travels the id. */
  onClear?: (previousId: string) => void
  onLayerChange?: (value: string) => void
  /** An area was drawn, or undone (`null`); travels the ids of every mark in it. */
  onArea?: (area: MapArea | null, ids: string[]) => void
}

/** What the panel says of a chosen mark: its figure, or a route's stop by its place. */
function panelFigure(value: MapValue, drawing: MapDrawing | undefined, unit: string): string {
  if (drawing && figureless(drawing)) {
    // A stop without a place has none on the route either.
    const { step, count } = routeStep(drawing, value)
    return step ? `Punt ${formatNumber(step)} van ${formatNumber(count)}` : ''
  }
  if (value.value == null) return 'geen gegevens'
  return withUnit(formatNumber(value.value), drawing?.unit ?? unit)
}

/** How many marks an area chose, as its panel says it. */
function chosenWords(count: number): string {
  return count === 0 ? 'Niets' : `${formatNumber(count)} op de kaart`
}

/** What a drawn area is called in its panel. */
function areaWords(area: MapArea): string {
  if (area.kind === 'circle')
    return `binnen ${formatNumber(Math.round(area.radiusKm * 10) / 10)} km`
  return isRect(area.ring) ? 'binnen de rechthoek' : 'binnen de getekende lijn'
}

/**
 * The overview's distances in px: the gap over the tool button, the scale bar's height and its
 * gap, the credit's and the panel's.
 */
const OVERVIEW_ROOM = { inset: 8, tool: 8, scale: 20 + 8, credit: 20, panel: 8 + 200 }

/**
 * The overview: the outline of the area and a frame for what is in view, once not all of it is
 * and the reader has zoomed in. It stands only where it fits free of the buttons and the panel.
 */
function renderAreaOverview(
  leaflet: LeafletSurface,
  chrome: { rows: number; tools: boolean; scale: boolean; basemap: boolean },
): TemplateResult | typeof nothing {
  const world = leaflet.overview()
  const container = leaflet.map?.getContainer()
  if (!world || world.whole || !container) return nothing
  const size = overviewSize(world.box)
  const control = lengthPx(container, '--map-overlay-h', 40)
  const over = chrome.scale ? 'lintje-map-chart__overview--over-scale' : ''
  const fits = overviewFits(size, {
    area: world.size,
    buttons: chrome.rows
      ? OVERVIEW_ROOM.inset + chrome.rows * control + (chrome.tools ? OVERVIEW_ROOM.tool : 0)
      : 0,
    below:
      OVERVIEW_ROOM.inset +
      (chrome.scale ? OVERVIEW_ROOM.scale : 0) +
      (chrome.basemap ? OVERVIEW_ROOM.credit : 0),
    panel: OVERVIEW_ROOM.panel,
  })
  if (!fits) return nothing
  return renderOverview({
    box: world.box,
    seen: world.seen,
    size,
    drag: leaflet.overviewDrag,
    go: (centre) => leaflet.goTo(centre),
    className: `lintje-map-chart__overview ${over}`,
    content: (
      map,
    ) => html`<svg class="lintje-map-chart__overview-land" width=${size.width} height=${size.height}
        focusable="false"><g transform="translate(${map.x} ${map.y}) scale(${map.scale})">
        ${world.land.map((d) => svg`<path class="lintje-map-chart__overview-shape" d=${d}></path>`)}
      </g></svg>`,
  })
}

export function renderMap(data: MapSpec, options: MapOptions): TemplateResult {
  const {
    controller,
    description = data.description,
    mobile = false,
    mode = 'light',
    onSelect,
    onClear,
    onLayerChange,
    onArea,
  } = options
  const {
    unit = 'aantal',
    selectedId = null,
    selectedArea = null,
    layers,
    layer,
    basemap,
    selectLabel = 'Zet als bereik',
  } = data
  const expanded = Boolean(options.expanded)
  const controls: Required<MapControls> = { ...DEFAULT_CONTROLS, ...data.controls }
  const tools = AREA_TOOLS.filter((tool) => controls[tool.tool])
  // A tool switched off by the host cannot stay on, nor stand on the button.
  if (controller.mapTool && !controls[controller.mapTool]) controller.mapTool = null
  if (controller.mapLastTool && !controls[controller.mapLastTool]) controller.mapLastTool = null

  // In the tile the map picks its own height; in the modal it takes the body's. Below 768 px
  // the modal is full screen and its token is a drawing height, so `fit` is off.
  controller.measure(expanded ? { width: true, height: '--chart-h-main', fit: !mobile } : {})
  const areaHeight = expanded
    ? controller.height
    : (options.height ?? data.height ?? (mobile ? MAP_HEIGHT.mobile : MAP_HEIGHT.desktop))

  // A one-variant map is a stack of one. Each drawing scales to its own figures and speaks its
  // own unit; the ids are unique across the stack, so one selection serves all of it.
  const drawings = mapDrawings(data, unit)

  // The host's `selectedId` is adopted once; after that the map owns its selection. A mark the
  // host chose, and not the map, is brought into view: the map's own choice is in view already.
  const reveal =
    controller.hostSelection !== selectedId && selectedId !== controller.mapSelection
      ? selectedId
      : null
  if (controller.hostSelection !== selectedId) {
    controller.hostSelection = selectedId
    controller.mapSelection = selectedId
  }
  // The host's area is adopted as its `selectedId` is: when it changes.
  const hostArea = JSON.stringify(selectedArea)
  if (controller.hostArea !== hostArea) {
    controller.hostArea = hostArea
    controller.mapArea = selectedArea
    controller.mapAreaAside = null
  }
  const area = tools.length > 0 ? controller.mapArea : null
  const chosen = area ? idsInArea(area, drawings, data.geo) : []
  const active = controller.mapSelection
  const byId = new Map<string, MapValue>()
  const drawingOf = new Map<string, MapDrawing>()
  for (const drawing of drawings)
    for (const value of drawing.values) {
      byId.set(value.id, value)
      drawingOf.set(value.id, drawing)
    }
  const selection = active ? byId.get(active) : undefined
  const selectionDrawing = selection ? drawingOf.get(selection.id) : undefined
  const selectionStyle = seriesStyle(selectionDrawing ?? {}, selection?.series)
  const seriesLabelOf = (value: MapValue) =>
    (value.series && drawingOf.get(value.id)?.seriesLabels?.[value.series]) || undefined

  // The legend switches a layer and a series of a layer; what it switched off is not drawn. A
  // series is keyed by its layer: a colour may serve several layers.
  const hiddenLayers = controller.hiddenLayers
  const hidden = controller.hiddenSeries

  const clear = () => {
    const previous = controller.mapSelection
    if (previous == null) return
    controller.mapSelection = null
    onClear?.(previous)
    controller.requestUpdate()
  }
  // A drawn area stays until it is dismissed: its panel's close, Escape or the reset. The panel
  // goes with it, and its focus to the map itself, as a cleared mark's goes back to the mark.
  const clearArea = () => {
    if (!controller.mapArea && !controller.mapAreaAside) return
    const panel = controller.element?.querySelector('.lintje-map-chart__selection')
    const map = controller.element?.querySelector<HTMLElement>('.leaflet-container')
    if (panel && map) {
      if (!map.hasAttribute('tabindex')) map.tabIndex = -1
      passFocus(panel, [map])
    }
    controller.mapArea = null
    controller.mapAreaAside = null
    onArea?.(null, [])
    controller.requestUpdate()
  }
  const select = (value: MapValue, newTab = false) => {
    if (newTab) return onSelect?.(value, true)
    if (value.id === active) return clear()
    controller.mapSelection = value.id
    onSelect?.(value)
    controller.requestUpdate()
  }
  // The panel's link: a modifier or middle click opens it in a new tab, as on a link.
  const setScope = (event: MouseEvent, value: MapValue) => {
    if (isNewTabClick(event)) {
      event.preventDefault()
      onSelect?.(value, true)
    } else if (event.type === 'click') onSelect?.(value)
  }
  // A shape is a tool: it stays in hand after drawing, and a new area replaces the last.
  const drawn = (next: MapArea) => {
    controller.mapAreaAside = null
    controller.mapArea = next
    const ids = idsInArea(next, drawings, data.geo)
    onArea?.(next, ids)
    // The panel is no live region: what the area chose is said beside it.
    controller.sayOnMap(`${chosenWords(ids.length)} gekozen, ${areaWords(next)}`)
    controller.requestUpdate()
  }
  // A new area begins: the one that stands goes from sight, its outline and panel, without
  // telling the host; the host hears once, of the new area (rule 14).
  const drawStart = () => {
    if (!controller.mapArea) return
    controller.mapAreaAside = controller.mapArea
    controller.mapArea = null
    controller.requestUpdate()
  }
  // Undone (Escape, a press taken back) or choosing nothing: the old area is back as it was.
  const drawCancel = () => {
    if (!controller.mapAreaAside) return
    controller.mapArea = controller.mapAreaAside
    controller.mapAreaAside = null
    controller.requestUpdate()
  }
  const setTool = (tool: MapTool | null) => {
    controller.mapTool = tool
    if (tool) controller.mapLastTool = tool
    controller.requestUpdate()
  }
  // A series or a layer switched off takes its chosen mark with it: the selection goes, as the
  // mark did.
  if (
    selection &&
    selectionDrawing &&
    ((selection.series && hidden.includes(seriesKey(selectionDrawing, selection.series))) ||
      hiddenLayers.includes(selectionDrawing.index))
  ) {
    clear()
    return renderMap(data, options)
  }

  // The overview needs a view that moves, and has no room on a phone.
  const overviewOn =
    controls.overview && !mobile && (controls.zoom || controls.wheel || controls.drag)
  // The surface lives on the controller so it survives a render.
  const leaflet = (controller.leaflet ??= new LeafletSurface(controller))
  leaflet.sync(data, {
    unit,
    active,
    hidden,
    hiddenLayers,
    area,
    chosen,
    tool: controller.mapTool,
    drag: controls.drag,
    zoom: controls.zoom,
    scale: controls.scale,
    overview: overviewOn,
    drawn,
    drawStart,
    drawCancel,
    // Escape with no area being drawn puts the tool down, and the focus on its button.
    stopTool: () => {
      setTool(null)
      trigger()?.focus()
    },
    select,
    clear,
    mobile,
    mode,
    reveal,
  })

  const buttons = zoomButtons({
    in: () => leaflet.zoomIn(),
    out: () => leaflet.zoomOut(),
    home: () => {
      // The reset: the whole area in view, and nothing chosen, drawn or being drawn.
      controller.mapTool = null
      clear()
      clearArea()
      leaflet.home()
    },
  }).filter((button) => (button.action === 'home' ? controls.reset : controls.zoom))
  const scale = controls.scale ? leaflet.scaleBar() : null
  const overview = overviewOn
    ? renderAreaOverview(leaflet, {
        rows: buttons.length + (tools.length ? 1 : 0),
        tools: tools.length > 0,
        scale: scale !== null,
        basemap: Boolean(basemap),
      })
    : nothing

  /* --- The tools: one button, or a split button with the menu of them ------------- */

  const menuId = `${controller.id}-tools`
  // The shape the button draws with: the one that is on, else the last one used, else the first.
  const shown = AREA_TOOLS.find(
    (tool) => tool.tool === (controller.mapTool ?? controller.mapLastTool ?? tools[0]?.tool),
  )
  // The menu's rows: one of a choice, the shape on the button checked.
  const rows: MenuItem[] = tools.map((tool) => ({
    value: tool.tool,
    label: tool.text,
    icon: tool.name,
    checked: shown?.tool === tool.tool,
    radio: true,
  }))
  const openMenu = (open: boolean, focus: 'first' | 'last' | 'checked' | null = 'first') => {
    controller.mapMenuOpen = open
    controller.mapMenuFocus = open ? focus : null
    controller.requestUpdate()
  }
  const trigger = () =>
    controller.element?.querySelector<HTMLButtonElement>('.lintje-map-chart__tool')
  const closeMenu = (returnFocus: boolean) => {
    openMenu(false, null)
    if (returnFocus) trigger()?.focus()
  }
  const menuRows = (menu: Element) => [...menu.querySelectorAll<HTMLElement>('.lintje-menu__row')]
  const onMenuKeydown = (event: KeyboardEvent) => {
    const menu = event.currentTarget as Element
    const elements = menuRows(menu)
    const focused = (menu.getRootNode() as Document | ShadowRoot).activeElement
    const current = elements.findIndex((row) => row === focused)
    const focus = (index: number) => {
      if (index >= 0) elements[index]?.focus()
    }
    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault()
        return focus(nextRow(rows, current, 1))
      case 'ArrowUp':
        event.preventDefault()
        return focus(nextRow(rows, current < 0 ? rows.length : current, -1))
      case 'Home':
        event.preventDefault()
        return focus(nextRow(rows, -1, 1))
      case 'End':
        event.preventDefault()
        return focus(nextRow(rows, rows.length, -1))
      case 'Tab':
        // Tab goes on from the button, past the menu that stands after it; Shift+Tab lands on the
        // button itself, before the closing menu takes the focused row with it.
        if (event.shiftKey) event.preventDefault()
        trigger()?.focus()
        return closeMenu(false)
      default:
        if (event.key.length === 1 && event.key !== ' ' && !event.ctrlKey && !event.metaKey) {
          return focus(rowByLetter(rows, current, event.key))
        }
    }
  }
  // The rows are the popover's slotted content: the first takes the focus once it has drawn.
  const focusMenu = (menu: Element | undefined) => {
    const focus = controller.mapMenuFocus
    if (!menu || !focus) return
    controller.mapMenuFocus = null
    const popover = menu.closest('lintje-popover')
    void (popover?.updateComplete ?? Promise.resolve()).then(() => {
      const elements = menuRows(menu)
      const index =
        focus === 'first'
          ? 0
          : focus === 'last'
            ? elements.length - 1
            : Math.max(
                0,
                elements.findIndex((row) => row.getAttribute('aria-checked') === 'true'),
              )
      elements[index]?.focus()
    })
  }
  // A shape chosen in the menu goes on at once; the button switches it off again.
  const chooseTool = (tool: MapTool) => {
    closeMenu(true)
    setTool(tool)
  }
  // A press held on the button opens the menu instead of switching the shape: the timer runs
  // from the press, and the click that ends a held press is not a click.
  const renderTools = () => {
    if (tools.length === 0 || !shown) return nothing
    const first = buttons.length > 0 ? 'lintje-map-chart__tip--first' : ''
    const on = controller.mapTool === shown.tool
    const menu = tools.length > 1
    const open = controller.mapMenuOpen
    // One shape: a toggle that switches it on and off, under one name. More: a select button whose
    // corner says a menu stands behind it; a click opens the menu, the shape used last checked
    // and focused. With a shape in hand that button shows it, and a click puts it down: then it
    // is a plain button, never a toggle and a menu button at once.
    const label = !menu ? shown.label : on ? 'Stop met selecteren' : 'Selecteren'
    // Keyed by its name: the icon is drawn anew when the shape changes, and grows in.
    const name = on || !menu ? shown.name : 'functioneel-selectie'
    const icon = keyed(
      name,
      html`<span class="lintje-map-chart__tool-icon">${chartIcon(name, on || !menu ? shown.text : 'Kies')}</span>`,
    )
    return html`
      ${nameTip(
        // Silent while the menu it opens stands open: one Escape shuts the menu.
        menu && !on && open ? '' : label,
        html`<button type="button"
                class="lintje-zoom-stack__button lintje-map-chart__zoom-button lintje-map-chart__tool ${menu ? 'lintje-map-chart__tool--menu' : ''} ${on ? 'is-pressed' : ''}"
                aria-label=${label} aria-pressed=${menu ? nothing : String(on)}
                aria-haspopup=${menu && !on ? 'menu' : nothing} aria-expanded=${menu && !on ? String(open) : nothing}
                aria-controls=${menu && !on ? menuId : nothing}
                @click=${() => {
                  if (on) setTool(null)
                  else if (menu) openMenu(!open, 'checked')
                  else setTool(shown.tool)
                }}
                @keydown=${(event: KeyboardEvent) => {
                  if (!menu || on || (event.key !== 'ArrowDown' && event.key !== 'ArrowUp')) return
                  event.preventDefault()
                  openMenu(true, event.key === 'ArrowDown' ? 'first' : 'last')
                }}>${icon}</button>`,
        { placement: 'left', className: `lintje-map-chart__tip ${first}` },
      )}
      ${menu ? renderMenu(open) : nothing}
    `
  }
  const renderMenu = (open: boolean) => html`
      <lintje-popover id=${menuId} panel-role="menu" label="Andere vorm" placement="left-start" ?open=${open}
                      @lintje-close=${(event: CustomEvent<{ reason: string }>) => {
                        event.stopPropagation()
                        closeMenu(event.detail?.reason === 'escape')
                      }}>
        ${
          open
            ? html`<div class="lintje-menu lintje-map-chart__menu" ${ref(focusMenu)} @keydown=${onMenuKeydown}>
            ${rows.map(
              (row) => html`
              <button type="button" class="lintje-menu__row focus-inset" role="menuitemradio" tabindex="-1"
                      aria-checked=${String(row.checked)}
                      @click=${() => chooseTool(row.value as MapTool)}>
                ${renderIcon(row.icon, { size: 16, className: 'lintje-menu__icon' })}
                <span class="lintje-menu__label" @pointerenter=${titleWhenCut}>${row.label}</span>
                ${row.checked ? renderIcon('functioneel-vinkje', { size: 16, className: 'lintje-menu__check' }) : nothing}
              </button>`,
            )}
          </div>`
            : nothing
        }
      </lintje-popover>
  `

  /* --- The panel: what was chosen, a mark or an area ------------------------------ */

  const renderPanel = () => {
    const below = mobile ? 'lintje-map-chart__selection--below' : ''
    if (selection)
      return html`
        <div class="lintje-map-chart__selection ${below}">
          <span class="lintje-map-chart__selection-title">Geselecteerd</span>
          <!-- The way out of a selection that is always there, for mouse and
               keyboard alike; the focus goes back to the mark it had. -->
          <button type="button" class="lintje-dialog-close lintje-map-chart__selection-close"
                  aria-label="Selectie opheffen"
                  @click=${() => clear()}>${renderIcon('functioneel-kruis', { size: 16 })}</button>
          <b>${selection.label}</b>
          ${
            seriesLabelOf(selection)
              ? html`<span class="lintje-map-chart__selection-series">
                <svg class="lintje-map-chart__series-swatch" viewBox="0 0 14 14" aria-hidden="true" focusable="false">
                  <path d=${seriesShapePath(selectionStyle.shape, 5.5, 7, 7)}
                        fill=${selectionStyle.color ?? DEFAULT_SERIES_COLOR}
                        stroke=${lineCasing(selectionStyle.color) ?? nothing} />
                </svg>${seriesLabelOf(selection)}
              </span>`
              : nothing
          }
          <span class="lintje-map-chart__selection-value">
            ${panelFigure(selection, selectionDrawing, unit)}${selection.detail ? ` · ${selection.detail}` : ''}
          </span>
          <!-- Only when the mark carries a URL the host minted: without one
               the link had nowhere to go and did nothing. -->
          ${
            onSelect && selection.href
              ? html`
            <button type="button" class="lintje-map-chart__set-scope"
                    @click=${(event: MouseEvent) => setScope(event, selection)}
                    @auxclick=${(event: MouseEvent) => setScope(event, selection)}>
              ${selectLabel} ${renderIcon('functioneel-locatiemarker', { size: 16 })}
            </button>
          `
              : nothing
          }
        </div>
      `
    if (area)
      return html`
        <div class="lintje-map-chart__selection ${below}">
          <span class="lintje-map-chart__selection-title">Geselecteerd</span>
          <button type="button" class="lintje-dialog-close lintje-map-chart__selection-close"
                  aria-label="Selectie opheffen"
                  @click=${() => clearArea()}>${renderIcon('functioneel-kruis', { size: 16 })}</button>
          <b>${chosenWords(chosen.length)}</b>
          <span class="lintje-map-chart__selection-value">${areaWords(area)}</span>
        </div>
      `
    return nothing
  }

  const hint = controller.mapHint
    ? controller.mapHint
    : controller.mapTool
      ? TOOL_HINTS[controller.mapTool][
          controller.mapKeyboard ? 'keys' : mobile ? 'short' : 'pointer'
        ]
      : null
  // The hint follows the way the reader works: the keyboard's while its focus is in the map.
  // Read a frame on: WebKit settles `:focus-visible` after the focus event.
  const onFocusIn = (event: FocusEvent) => {
    const target = event.composedPath()[0] as Element
    const read = () => {
      const keyboard = target.isConnected && keyboardFocus(target)
      if (keyboard === controller.mapKeyboard) return
      controller.mapKeyboard = keyboard
      controller.requestUpdate()
    }
    read()
    requestAnimationFrame(read)
  }
  const onFocusOut = (event: FocusEvent) => {
    const next = event.relatedTarget
    if (next instanceof Node && controller.element && standsIn(next, controller.element)) return
    if (!controller.mapKeyboard) return
    controller.mapKeyboard = false
    controller.requestUpdate()
  }

  // The panel of a chosen mark stands after the map in the source, its tab order is the mark's:
  // Tab from the mark goes into it, Shift+Tab from its first button back to the mark.
  const tabPanel = (event: KeyboardEvent) => {
    const root = controller.element
    const first = root?.querySelector<HTMLElement>('.lintje-map-chart__selection button')
    const mark =
      active && root
        ? [...root.querySelectorAll<SVGElement>('[data-mark-id]')].find(
            (node) => node.getAttribute('data-mark-id') === active,
          )
        : undefined
    if (!first || !mark) return
    const from = event.composedPath()[0]
    if (!event.shiftKey && from === mark) first.focus()
    else if (event.shiftKey && from === first) mark.focus()
    else return
    event.preventDefault()
  }

  return html`
    <div class="lintje-map-chart ${mobile ? 'is-phone' : ''} ${basemap ? 'lintje-map-chart--basemap' : ''}"
         ${ref(controller.attach)} ?data-in-view=${controller.inView}
         @focusin=${onFocusIn} @focusout=${onFocusOut}
         @keydown=${(event: KeyboardEvent) => {
           if (event.key === 'Tab') return tabPanel(event)
           if (!isFreshEscape(event)) return
           // Escape undoes one thing: the tooltip, the tool, then the chosen mark, then the area.
           if (controller.dismiss(event)) return
           if (controller.mapTool) controller.mapTool = null
           else if (active) clear()
           else if (area) clearArea()
           else return
           answerEscape(event)
           event.stopPropagation()
           controller.requestUpdate()
         }}>
      ${
        controls.legend
          ? renderMapLegend({
              drawings,
              hiddenLayers,
              hiddenSeries: hidden,
              expanded,
              mobile,
              open: controller.mapLegendOpen,
              onLayer: (index) => controller.toggleLayer(index),
              onSeries: (key) => controller.toggleSeries(key),
              onOpen: (open) => {
                controller.mapLegendOpen = open
                controller.requestUpdate()
              },
            })
          : nothing
      }
      <div class="lintje-map-chart__area" ${styleProps({ height: `${areaHeight}px` })} data-tooltip-anchor
           @wheel=${{
             handleEvent: (event: WheelEvent) => {
               if (!controls.wheel) return
               if (!zoomsWith(event)) return showHint(controller)
               event.preventDefault()
               leaflet.zoomBy(event, wheelDoublings(event))
             },
             passive: false,
           }}>
        <p id="${controller.id}-desc" class="visually-hidden">${description}</p>

        <!-- The chrome stands before the map in the source, so Tab reaches it before every mark;
             it stands over the map where it shows. Layer switcher top left. -->
        ${
          layers && layers.length > 1
            ? html`
          <div class="lintje-map-chart__layers" role="group" aria-label="Kaartlaag">
            ${layers.map(
              (item) => html`
              <button type="button"
                      class="lintje-map-chart__layer ${item.value === layer ? 'is-selected' : ''}"
                      aria-pressed=${item.value === layer}
                      @click=${() => onLayerChange?.(item.value)}>${item.label}</button>
            `,
            )}
          </div>
        `
            : nothing
        }

        <!-- Zoom, reset and the drawing tools top right, those the host keeps. -->
        ${
          buttons.length + tools.length > 0
            ? html`
        ${renderZoomStack(
          buttons,
          {
            stack: 'lintje-map-chart__zoom',
            tip: 'lintje-map-chart__tip',
            button: 'lintje-map-chart__zoom-button',
          },
          renderTools(),
        )}
        `
            : nothing
        }

        <!-- Leaflet makes the surface a Tab stop; every mark on it is a button. -->
        <div class="lintje-map-chart__leaflet" role=${drawingRole(true)}
             aria-labelledby="${controller.id}-desc" ${ref(leaflet.attach)}></div>
        ${controller.mapTool ? html`<span class="lintje-map-chart__crosshair" aria-hidden="true"></span>` : nothing}
        ${renderTooltip(controller)}

        ${renderZoomHint(hint, 'lintje-map-chart__hint')}

        <!-- The scale bottom right: a round distance, and a bracket as long as it on the map. -->
        ${
          scale
            ? html`<div class="lintje-map-chart__scale-bar" aria-hidden="true">
          <span>${scaleLabel(scale.metres)}</span>
          <span class="lintje-map-chart__scale-line" ${styleProps({ width: `${scale.width}px` })}></span>
        </div>`
            : nothing
        }

        <!-- The overview over the scale, once the whole area is no longer in view. -->
        ${overview}

        <!-- What was chosen, bottom left; on a phone under the map. -->
        ${mobile ? nothing : renderPanel()}
      </div>
      ${mobile ? renderPanel() : nothing}
      <p class="visually-hidden" role="status" aria-atomic="false">${controller.mapSaid}</p>
    </div>
  `
}
