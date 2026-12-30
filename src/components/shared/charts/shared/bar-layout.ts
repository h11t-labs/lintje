import { thinNames } from './axes'
import type { ChartOptions } from './controller'
import { band, yPosition, type PlotArea } from './scale'

export function measureBars(options: ChartOptions, small: boolean): void {
  options.controller.measure({
    width: true,
    height: options.height ?? (small ? '--chart-h-small' : '--chart-h-main'),
    // In the modal the legend and axis title come off the body's inner height.
    fit: Boolean(options.expanded) && !options.mobile,
  })
}

export function barLayout(
  labels: string[],
  area: PlotArea,
  min: number,
  max: number,
  controller: ChartOptions['controller'],
) {
  const slots = labels.map((_, i) => band(i, labels.length, area))
  return {
    slots,
    yAt: (value: number) => yPosition(value, max, area, min),
    xLabels: thinNames(
      labels.map((label, i) => ({ label, x: slots[i].center })),
      controller,
    ),
  }
}
