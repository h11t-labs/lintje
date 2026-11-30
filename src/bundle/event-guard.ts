/**
 * For every test project: a `lintje-*` event whose `detail` is a bare value (a string, number,
 * boolean or array) fails the test that sent it. A detail is an object with named fields, or
 * absent. Wrapped on `EventTarget`, so an event sent inside a shadow root is heard too. A setup
 * file calls `guardEventDetails()`: it runs again for each file, this module does not.
 */
import { afterAll, afterEach } from 'vitest'

/**
 * TEMPORARY (#387, phase 2): the events whose emitters still send a bare value. Phase 2 moves
 * each to an object and empties this list.
 */
export const BARE_DETAIL_ALLOWED = new Set<string>([
  'lintje-copy',
  'lintje-copy-error',
  'lintje-page-change',
  'lintje-zoom-change',
  'lintje-tab-change',
  'lintje-search',
  'lintje-seek',
  'lintje-time-change',
  'lintje-segment-edit',
  'lintje-segment-cancel',
  'lintje-speaker-new',
  'lintje-speaker-rename',
  'lintje-text-change',
  'lintje-log-select',
  'lintje-find-step',
  'lintje-dirty-change',
  'lintje-row-add',
  'lintje-row-remove',
  'lintje-split-change',
  'lintje-pane-change',
  'lintje-layer-change',
  'lintje-zone-open-change',
  'lintje-filters-open-change',
  'lintje-zone-scrolled-change',
  // Not in the map, awaiting a decision: the log viewer passes on its menu's value as is, the
  // job list sends a job's id.
  'lintje-log-action',
  'lintje-job-cancel',
  'lintje-job-retry',
  'lintje-job-resume',
  'lintje-job-remove',
])

/** A plain object from any realm: a frame has its own `Object`. */
function isPlainObject(value: unknown): boolean {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false
  const proto = Object.getPrototypeOf(value) as object | null
  return proto === null || Object.getPrototypeOf(proto) === null
}

function describeValue(value: unknown): string {
  if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
    return `a ${value.constructor?.name ?? 'value'}`
  }
  try {
    return JSON.stringify(value) ?? String(value)
  } catch {
    return String(value)
  }
}

/** The message for an event that breaks the rule, or `null`. */
export function bareDetail(event: Event): string | null {
  // By shape, not `instanceof`: a frame or another window has its own `CustomEvent`.
  if (!('detail' in event) || !event.type.startsWith('lintje-')) return null
  if (BARE_DETAIL_ALLOWED.has(event.type)) return null
  const detail: unknown = event.detail
  if (detail === null || detail === undefined || isPlainObject(detail)) return null
  return `${event.type} sent a bare detail: ${describeValue(detail)}; a detail is an object with named fields`
}

const found: string[] = []

/** What the guard heard since the last call, and forgets it: for the guard's own test. */
export function takeBareDetails(): string[] {
  return found.splice(0)
}

const WRAPPED = Symbol.for('lintje.eventGuard')
// One event is told once, though happy-dom dispatches it again on each target of its path.
const heard = new WeakSet<Event>()

/** The prototype that owns `dispatchEvent` above `start`. */
function owner(start: object): (EventTarget & { [WRAPPED]?: true }) | null {
  for (let proto: object | null = start; proto; proto = Object.getPrototypeOf(proto) as object) {
    if (Object.prototype.hasOwnProperty.call(proto, 'dispatchEvent')) return proto as EventTarget
  }
  return null
}

// happy-dom's nodes extend another `EventTarget` than the window's global one: wrap both.
for (const target of new Set([owner(Node.prototype), owner(EventTarget.prototype)])) {
  // The unit project runs its setup again per file in the same window: wrap once.
  if (!target || target[WRAPPED]) continue
  const dispatch = target.dispatchEvent
  target.dispatchEvent = function (this: EventTarget, event: Event): boolean {
    if (!heard.has(event)) {
      heard.add(event)
      const problem = bareDetail(event)
      if (problem) found.push(problem)
    }
    return dispatch.call(this, event)
  }
  target[WRAPPED] = true
}

function check(): void {
  const problems = takeBareDetails()
  if (problems.length > 0) throw new Error([...new Set(problems)].join('\n'))
}

/** Fails the test that sent a bare detail; called from a setup file, once per test file. */
export function guardEventDetails(): void {
  // Thrown after the test, not inside `dispatchEvent`, where a listener's caller would swallow it.
  afterEach(check)
  afterAll(check)
}
