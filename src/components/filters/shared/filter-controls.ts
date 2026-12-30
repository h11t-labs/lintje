import { html, nothing } from 'lit'
import type { FilterDefinition, FilterValue } from '../../../types'
import '../../inputs/segmented/segmented'
import '../../inputs/range/range'
import '../../inputs/text-input/text-input'
import '../../inputs/number-input/number-input'

interface Control {
  filter: FilterDefinition
  value: FilterValue | undefined
  onChange: (value: FilterValue) => void
  stacked: boolean
  hideLabel: boolean
  bar: boolean
  modified?: boolean
}

export const sharedControls = {
  segmented({ filter, value, onChange, stacked, hideLabel, bar, modified }: Control) {
    return html`<lintje-segmented
          ?stacked=${stacked}
          ?hide-label=${hideLabel}
          ?single-line=${bar}
          label=${filter.label}
          value=${typeof value === 'string' ? value : ''}
          .options=${filter.options ?? []}
          ?modified=${modified}
          @lintje-change=${(event: CustomEvent<{ value: string }>) => onChange(event.detail.value)}
        ></lintje-segmented>`
  },
  text({ filter, value, onChange, stacked, hideLabel, bar }: Control) {
    return html`<lintje-text-input
          ?stacked=${stacked}
          ?hide-label=${hideLabel}
          clearable
          type=${bar ? nothing : 'search'}
          commit=${bar ? nothing : 'input'}
          label=${filter.label}
          .value=${typeof value === 'string' ? value : ''}
          placeholder=${filter.placeholder ?? nothing}
          @lintje-change=${(event: CustomEvent<{ value: string }>) => onChange(event.detail.value)}
        ></lintje-text-input>`
  },
  number({ filter, value, onChange, stacked, hideLabel }: Control) {
    return html`<lintje-number-input
          ?stacked=${stacked}
          ?hide-label=${hideLabel}
          label=${filter.label}
          .value=${typeof value === 'number' ? value : null}
          .min=${filter.min}
          .max=${typeof filter.max === 'number' ? filter.max : undefined}
          .step=${filter.step ?? 1}
          unit=${filter.unit ?? nothing}
          ?no-stepper=${filter.unit !== undefined}
          @lintje-change=${(event: CustomEvent<{ value: number | null }>) => onChange(event.detail.value)}
        ></lintje-number-input>`
  },
  slider({ filter, value, onChange, stacked, hideLabel }: Control) {
    const steps = filter.steps ?? []
    return html`<lintje-range
          single
          ?stacked=${stacked}
          ?hide-label=${hideLabel}
          label=${filter.label}
          unit=${filter.unit ?? nothing}
          .steps=${steps}
          .value=${typeof value === 'number' || typeof value === 'string' ? value : (steps[0] ?? null)}
          @lintje-change=${(event: CustomEvent<{ value: number | string }>) => onChange(event.detail.value)}
        ></lintje-range>`
  },
  range({ filter, value, onChange, stacked, hideLabel, bar }: Control) {
    const steps = filter.steps ?? []
    const [from, to] = Array.isArray(value) ? (value as [number, number]) : [0, steps.length - 1]
    return html`<lintje-range
          ?stacked=${stacked}
          ?hide-label=${hideLabel}
          label=${filter.label}
          .steps=${steps}
          .from=${from}
          .to=${to}
          .distribution=${bar ? undefined : filter.distribution}
          @lintje-change=${(event: CustomEvent<{ value: [number, number] }>) => onChange(event.detail.value)}
        ></lintje-range>`
  },
}
