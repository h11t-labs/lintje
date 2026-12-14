/**
 * `<lintje-job-list>` — the queue of long tasks: what runs, what is done and what went wrong, in
 * the work list's rows (`lintje-list`).
 *
 * It never fetches: the host sets `jobs` again when a job moves. A job that changes state is read
 * out once, as a sentence, from a status region of its own; the list itself is not live. A row
 * with an `href` opens a done job's result, or what runs where it can be followed. An empty queue
 * is the compact empty state, with the host's text in `empty-text`.
 *
 * Events: `lintje-job-cancel`, `lintje-job-retry`, `lintje-job-resume`, `lintje-job-remove`, each
 * `{ id: string }` (the job's id), `lintje-navigate` `{ href }` (a row with an `href`; cancel it to route),
 * `lintje-jobs-empty` (the last job went with the focus in the list; cancel it to put the focus on
 * a visible target of your own, or it lands on the status region).
 */
import {
  html,
  nothing,
  type PropertyDeclarations,
  type PropertyValues,
  type TemplateResult,
} from 'lit'
import { LintjeElement, define } from '../../../core/element'
import { holdsFocus } from '../../../core/focus'
import { shadowCss } from '../../../core/styles'
import '../../tables/list/list'
import '../empty-state/empty-state'
import type { ListItem } from '../../tables/list/list'
import type { RowActionDetail, RowClickDetail } from '../../../types'
import type { HeadingLevel } from '../../shared/heading'
import { WORK_STATE_LABEL, WORK_STATE_TONE, type WorkState } from '../../shared/tone'
import type { BadgeTone } from '../badge/badge'
import jobListCss from './job-list.css?inline'

export type JobState = WorkState

export interface Job {
  id: string
  name: string
  /** `middle`: the name is a file name, cut in its middle so its extension stays. */
  truncate?: 'middle'
  state: JobState
  /** One line under the name: the step and time left, the queue place, or the error reason. */
  detail?: string
  /** 0–100, for a busy job or where a paused one broke off. */
  progress?: number | null
  /** Where it opens: a done job's result, or work that can be followed while it runs. */
  href?: string
  /** The kind of work, as an icon file name. */
  icon?: string
  /** The moment, on the right: "vandaag 10:12". */
  meta?: string
  /** The heading consecutive jobs stand under ("Vandaag"). */
  group?: string
}

type JobEvent = 'lintje-job-cancel' | 'lintje-job-retry' | 'lintje-job-resume' | 'lintje-job-remove'

const STATE = Object.fromEntries(
  (Object.keys(WORK_STATE_LABEL) as JobState[]).map((state) => [
    state,
    { label: WORK_STATE_LABEL[state], tone: WORK_STATE_TONE[state] },
  ]),
) as Record<JobState, { label: string; tone: BadgeTone }>

/** What a job that moved to a state is read out as. */
const SPOKEN: Record<JobState, (name: string) => string> = {
  queued: (name) => `${name} staat in de wachtrij.`,
  busy: (name) => `${name} wordt verwerkt.`,
  paused: (name) => `${name} is onderbroken.`,
  done: (name) => `${name} is klaar.`,
  error: (name) => `${name} is mislukt.`,
  cancelled: (name) => `${name} is geannuleerd.`,
}

/** The sentence for a job's new state; a failure says why, when the job says it. */
export function spokenState(job: Job): string {
  const sentence = SPOKEN[job.state](job.name)
  const why = job.state === 'error' ? job.detail?.trim() : ''
  if (!why) return sentence
  return `${sentence} ${why}${/[.!?]$/.test(why) ? '' : '.'}`
}

const ACTION: Partial<Record<JobState, { label: string; event: JobEvent }>> = {
  queued: { label: 'Annuleren', event: 'lintje-job-cancel' },
  busy: { label: 'Annuleren', event: 'lintje-job-cancel' },
  paused: { label: 'Hervatten', event: 'lintje-job-resume' },
  error: { label: 'Opnieuw', event: 'lintje-job-retry' },
  cancelled: { label: 'Verwijderen', event: 'lintje-job-remove' },
}

/** A job as a work-list row: its state, its bar while it runs, and its one action. */
export function jobRow(job: Job, quiet = false): ListItem {
  const measured = typeof job.progress === 'number' && !Number.isNaN(job.progress)
  const action = ACTION[job.state]
  const done = job.state === 'done'
  return {
    id: job.id,
    title: job.name,
    truncate: job.truncate,
    // A row opens where the host gave it somewhere to go; its action stays in plain sight.
    clickable: Boolean(job.href),
    href: job.href,
    sub: job.detail,
    meta: job.meta,
    icon: job.icon,
    group: job.group,
    status: quiet && done ? undefined : STATE[job.state],
    progress:
      measured && (job.state === 'busy' || job.state === 'paused') ? job.progress : undefined,
    action: action ? { label: action.label, value: action.event } : undefined,
    actions: done ? [{ value: 'lintje-job-remove', label: 'Verwijderen' }] : undefined,
  }
}

export class LintjeJobList extends LintjeElement {
  static override styles = shadowCss(jobListCss)

  static override properties: PropertyDeclarations = {
    jobs: { attribute: false },
    level: { type: Number },
    headingLevel: { type: Number, attribute: 'heading-level' },
    emptyText: { type: String, attribute: 'empty-text' },
    spoken: { state: true },
  }

  /**
   * The jobs, in the host's order. Unset until the host loads them: the first value is the load
   * and is not read out; every change after it is, also the first job in an empty list.
   */
  jobs: Job[] | undefined = undefined
  /** The level of a group's heading ("Vandaag"), as on `lintje-list`. */
  level: HeadingLevel = 3
  /** @deprecated The old name of `level` (`heading-level`); it sets that until 1.0.0. */
  declare headingLevel?: HeadingLevel
  /** What an empty queue says, in one line: the compact empty state. */
  emptyText: string = 'Er staan geen taken in de lijst.'
  spoken: string = ''

  private known = new Map<string, JobState>()
  private loaded = false
  private emptiedWithFocus = false

  protected override willUpdate(changed: PropertyValues<this>): void {
    super.willUpdate(changed)
    if (changed.has('headingLevel') && this.headingLevel != null) this.level = this.headingLevel
    if (!changed.has('jobs')) return
    const list = this.renderRoot.querySelector('lintje-list')
    this.emptiedWithFocus = !this.jobs?.length && Boolean(list && holdsFocus(list))
    const first = !this.loaded
    this.loaded = true
    const moved: string[] = []
    const next = new Map<string, JobState>()
    for (const job of this.jobs ?? []) {
      next.set(job.id, job.state)
      const before = this.known.get(job.id)
      if (!first && before !== job.state) moved.push(spokenState(job))
    }
    this.known = next
    if (moved.length) this.spoken = moved.join(' ')
    else if (this.emptiedWithFocus) this.spoken = 'Er staan geen taken meer in de lijst.'
  }

  // With the list gone there is no row left to go to: the host may point to its own visible
  // target, else the focus goes to the region that says the list is empty.
  protected override updated(changed: PropertyValues<this>): void {
    super.updated(changed)
    if (!this.emptiedWithFocus) return
    this.emptiedWithFocus = false
    if (!this.emit('lintje-jobs-empty')) return
    const region = this.renderRoot.querySelector<HTMLElement>('[role="status"]')
    if (!region) return
    region.tabIndex = -1
    region.focus()
  }

  // A row's action becomes the job's event.
  private onAction(event: CustomEvent<RowActionDetail>): void {
    event.stopPropagation()
    const { id, action } = event.detail
    if (action.startsWith('lintje-job-')) this.emit(action as JobEvent, { id })
  }

  // A done job's row opens its result, on its name or beside it: the list's click is taken over.
  private onRowClick(event: CustomEvent<RowClickDetail>): void {
    event.stopPropagation()
    event.preventDefault()
    if (event.detail.href) this.followLink(event.detail.href)
  }

  protected override render(): TemplateResult {
    // Unset draws nothing until the host loads; an empty queue is one line, as every element with rows.
    const jobs = this.jobs ?? []
    return html`${
      jobs.length
        ? html`<lintje-list
            class="lintje-job-list"
            level=${this.level}
            .items=${jobs.map((job) =>
              jobRow(
                job,
                // In a list of finished work alone the state is noise: "Klaar" is left out.
                jobs.every((other) => other.state === 'done'),
              ),
            )}
            @lintje-row-action=${this.onAction}
            @lintje-row-click=${this.onRowClick}
          ></lintje-list>`
        : this.jobs
          ? html`<lintje-empty-state compact text=${this.emptyText}></lintje-empty-state>`
          : nothing
    }
      <p class="visually-hidden" role="status">${this.spoken}</p>`
  }
}

define('lintje-job-list', LintjeJobList)

declare global {
  interface HTMLElementTagNameMap {
    'lintje-job-list': LintjeJobList
  }
}
