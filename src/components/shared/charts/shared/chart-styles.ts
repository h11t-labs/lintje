/**
 * The charts' CSS for a host that renders into a shadow root: `static styles = [...chartStyles]`.
 * The button reset, `visually-hidden` and the keyframes come from `tokens/base.css`.
 */
import type { CSSResult } from 'lit'
import { shadowCss } from '../../../../core/styles'
import { iconStyles } from '../../../../icons/render'
import chart from './chart.css?inline'
import pie from '../pie-chart/pie-chart.css?inline'
import heatmap from '../heatmap-chart/heatmap-chart.css?inline'
import treemap from '../treemap-chart/treemap-chart.css?inline'
import sankey from '../sankey-chart/sankey-chart.css?inline'

export const chartFrameStyles: CSSResult = shadowCss(chart)
export const pieChartStyles: CSSResult = shadowCss(pie)
export const heatmapStyles: CSSResult = shadowCss(heatmap)
export const treemapStyles: CSSResult = shadowCss(treemap)
export const sankeyStyles: CSSResult = shadowCss(sankey)

/** Everything a chart needs, in one list; the map adds `mapStyles`. */
export const chartStyles: CSSResult[] = [
  chartFrameStyles,
  pieChartStyles,
  heatmapStyles,
  sankeyStyles,
  iconStyles,
  treemapStyles,
]
