/**
 * `<lintje-log-viewer>` — log lines in a tile, oldest first, that follow the newest while live.
 *
 * The host holds the filter (level, search term, "alleen treffers") and the chosen line, keeps
 * them in the URL and sends only the lines that match; the view, the following and the cleared
 * view are the element's own. It finds the hits of the term itself and steps through them. It
 * never guesses: a line without a level has no badge. Lines without time, level or source are
 * drawn as plain output. A danger action is the host's to confirm.
 *
 * Events: `lintje-log-filter-change` `{ level, search, onlyHits }`, `lintje-log-select` `{ id }`
 * (the chosen line, `null` for none), `lintje-action` `{ value }` (one of `actions`),
 * `lintje-retry`. `lintje-log-action` and `lintje-log-retry` are the old names of those two; they
 * are still sent until 1.0.0 (deprecated).
 */
import {
  html,
  nothing,
  type PropertyDeclarations,
  type PropertyValues,
  type TemplateResult,
} from 'lit'
import { classMap } from 'lit/directives/class-map.js'
import { repeat } from 'lit/directives/repeat.js'
import { define, type FrameSettings } from '../../../core/element'
import { deepActiveElement, holdsFocus, passFocus, standsIn } from '../../../core/focus'
import { formatNumber } from '../../../core/format'
import { lengthPx } from '../../../core/length'
import { selectsText } from '../../../core/links'
import { MediaController } from '../../../core/media'
import { styleProps } from '../../../core/style-props'
import { shadowCss } from '../../../core/styles'
import { iconStyles, renderIcon } from '../../../icons/render'
import { badgeStyles, renderBadge, type BadgeTone } from '../../feedback/badge/badge'
import { spanStyles } from '../../shared/grid-item-element'
import '../../actions/button/button'
import '../../actions/icon-button/icon-button'
import '../../feedback/skeleton/skeleton'
import '../../layout/tile/tile'
import '../../actions/menu-button/menu-button'
import type { MenuEntry } from '../../actions/menu-button/menu-button'
import '../../feedback/announcement/announcement'
import '../../feedback/empty-state/empty-state'
import '../../feedback/toast/toast'
import '../../inputs/find/find'
import '../../inputs/segmented/segmented'
import '../../inputs/select/select'
import '../code/code'
import '../highlight/highlight'
import { LintjeContentTileElement } from '../../shared/content-tile'
import { FrameResizeObserver } from '../../shared/frame-resize-observer'
import { COPIED_FOR, COPY_FAILED, copyText } from '../../shared/copied'
import { atEndAfterScroll } from '../../shared/follow'
import { LiveMessage } from '../../shared/live-message'
import { downloadCsv, downloadText } from '../../shared/download'
import type { LogEntry, LogFilter, LogLevel, LogViewerData } from '../../../types'
import {
  LEVEL_WORD,
  asJson,
  asText,
  countHits,
  indexHits,
  csvRows,
  fold,
  isRaw,
  lineText,
  plain,
  since,
  splitHits,
  lowerCase,
} from './lines'
import logViewerCss from './log-viewer.css?inline'

type TimeShown = 'clock' | 'since'

/** The log in its tile, or again in the expand modal. */
type Place = 'tile' | 'modal'

/** How the filter row fits its own width: all on one line, the level folded to a select, or stacked. */
type Fit = 'wide' | 'compact' | 'narrow'

interface View {
  wrap: boolean
  fold: boolean
  time: TimeShown
  columns: { time: boolean; level: boolean; source: boolean }
}

const LEVELS: (LogLevel | 'all')[] = ['all', 'error', 'warning', 'info', 'debug']
const LEVEL_LABEL: Record<LogLevel | 'all', string> = {
  all: 'Alles',
  error: 'Fouten',
  warning: 'Let op',
  info: 'Info',
  debug: 'Debug',
}
const LEVEL_TONE: Record<LogLevel, { tone: BadgeTone; icon?: string }> = {
  error: { tone: 'error', icon: 'functioneel-foutmelding' },
  warning: { tone: 'warning', icon: 'functioneel-waarschuwing' },
  // Quiet on purpose: nearly every line is info, and a column of fills would drown the errors.
  info: { tone: 'neutral', icon: 'functioneel-info' },
  debug: { tone: 'subtle' },
}

const lineCount = (count: number): string =>
  count === 1 ? '1 regel' : `${formatNumber(count)} regels`

/** The column of line numbers past the five figures it has room for. */
const numberWidth = (last: LogEntry['line']): string | null => {
  const figures = String(last ?? '').length
  return figures > 5 ? `${figures}ch` : null
}

/** New lines are read out at most this often. */
const SPEAK_EVERY = 5000

export class LintjeLogViewer extends LintjeContentTileElement {
  static override styles = [spanStyles, iconStyles, badgeStyles, shadowCss(logViewerCss)]

  static override properties: PropertyDeclarations = {
    data: { attribute: false },
    view: { state: true },
    hit: { state: true },
    following: { state: true },
    unreadFrom: { state: true },
    clearedAfter: { state: true },
    unfolded: { state: true },
    opened: { state: true },
    activeId: { state: true },
    copied: { state: true },
    failed: { state: true },
    fit: { state: true },
    searching: { state: true },
  }

  /** Log entries, filters, selected line and viewer options (`LogViewerData`). */
  declare data?: LogViewerData | null
  protected view: View = {
    wrap: true,
    fold: true,
    time: 'clock',
    columns: { time: true, level: true, source: true },
  }
  /** The current hit, from 1. */
  protected hit: number = 1
  /** The reader stands at the newest line, so new lines keep them there. */
  protected following: boolean = true
  /** The first line that came in while the reader looked elsewhere. */
  protected unreadFrom: string | null = null
  /** The last line hidden by "Venster leegmaken". */
  protected clearedAfter: string | null = null
  protected unfolded: ReadonlySet<string> = new Set()
  protected opened: ReadonlySet<string> = new Set()
  /** The line the arrow keys stand on. */
  protected activeId: string | null = null
  protected copied: 'menu' | 'line' | 'link' | null = null
  /** The last copy failed: the error toast stands until it is closed. */
  protected failed: boolean = false
  protected fit: Fit = 'wide'
  /** In a narrow row the search opens from its button. */
  protected searching: boolean = false

  readonly #mobile = new MediaController(this)
  #lastTop = 0
  #lastId: string | null = null
  #lastTerm = ''
  /** What decides which lines the host sends: the level, and the term with `onlyHits`. */
  #lastView = 'all '
  #lastEntries: LogEntry[] | null = null
  /** The filter changed and its lines have not come yet. */
  #refiltered = false
  /** The lines `#hits` counts. */
  #hitEntries: LogEntry[] = []
  /** A step was taken: the current hit is brought into view once drawn. */
  #jump = false
  /** A filter went to the host: its answer's line count is read out. */
  #asked = false
  /** "Filter wissen" was pressed: its answer's lines take the focus the button leaves. */
  #toActive = false
  #pending = { lines: 0, errors: 0 }
  #speakTimer: ReturnType<typeof setTimeout> | null = null
  #copiedTimer: ReturnType<typeof setTimeout> | null = null
  readonly #live = new LiveMessage(this)
  /** The expanded log's own region: the tile's stands behind the modal. */
  readonly #modalLive = new LiveMessage(this)
  /** The reader chose or let go of a line here: the host's answer is read out in this place. */
  #choosing: Place | null = null
  #lastSelected: string | null | undefined = undefined
  #fitObserver = new FrameResizeObserver(() => this.refit())
  #observed: Element | null = null
  #growth: ResizeObserver | null = null
  #grown: Element | null = null
  /** The segments' width on one line, once measured. */
  #levelsWidth = 0
  #drawnFit: Fit = 'wide'

  protected override get dataSettings(): FrameSettings | undefined {
    return this.data ?? undefined
  }

  override connectedCallback(): void {
    super.connectedCallback()
    // Moved on the page: the lines that waited to be read out still are.
    if (this.#pending.lines) this.#speakLater()
  }

  override disconnectedCallback(): void {
    if (this.#speakTimer) clearTimeout(this.#speakTimer)
    this.#speakTimer = null
    if (this.#copiedTimer) clearTimeout(this.#copiedTimer)
    this.copied = null
    this.#fitObserver.disconnect()
    this.#observed = null
    this.#growth?.disconnect()
    this.#growth = null
    this.#grown = null
    super.disconnectedCallback()
  }

  /* What is shown ------------------------------------------------------------ */

  private get entries(): LogEntry[] {
    return this.data?.entries ?? []
  }

  /** The lines after the cleared ones; all of them when the cleared line is no longer sent. */
  private get shown(): LogEntry[] {
    const entries = this.entries
    if (!this.clearedAfter) return entries
    const at = entries.findIndex((entry) => entry.id === this.clearedAfter)
    return at === -1 ? entries : entries.slice(at + 1)
  }

  private get filter(): Required<LogFilter> {
    const filter = this.data?.filter ?? {}
    return {
      level: filter.level ?? 'all',
      search: filter.search ?? '',
      onlyHits: Boolean(filter.onlyHits),
    }
  }

  /** A filter the host answered: an empty answer is "nothing for this filter", not an empty log. */
  private get filtered(): boolean {
    const { level, onlyHits } = this.filter
    return level !== 'all' || (onlyHits && Boolean(this.term))
  }

  private get term(): string {
    return lowerCase(this.filter.search.trim())
  }

  /* Updates ------------------------------------------------------------------ */

  protected override willUpdate(changed: PropertyValues<this>): void {
    super.willUpdate(changed)
    this.noticeScrollUp()
    const changes: ReadonlyMap<PropertyKey, unknown> = changed
    if (changes.has('data') || changes.has('clearedAfter')) this.countHits()
    if (!changed.has('data')) return
    // A new term goes to its first hit, also the one a page opens with.
    if (this.term !== this.#lastTerm) {
      this.#lastTerm = this.term
      this.hit = 1
      if (this.term) {
        this.following = false
        this.#jump = true
      }
    }
    const entries = this.entries
    const last = entries.at(-1)?.id ?? null
    // Another filter brings other lines, old ones too: none of them is news. A host that answers
    // with its lines later sets the same ones with the filter first.
    const { level, onlyHits } = this.filter
    const view = `${level} ${onlyHits ? this.term : ''}`
    if (view !== this.#lastView) {
      this.#refiltered = true
      this.unreadFrom = null
      this.#pending = { lines: 0, errors: 0 }
    }
    this.#lastView = view
    const refiltered = this.#refiltered
    if (entries !== this.#lastEntries) this.#refiltered = false
    this.#lastEntries = entries
    if (!refiltered && this.#lastId !== null && last !== this.#lastId) {
      const before = entries.findIndex((entry) => entry.id === this.#lastId)
      const arrived = before === -1 ? [] : entries.slice(before + 1)
      if (arrived.length) this.arrive(arrived)
    }
    this.#lastId = last
    // The first unread line left with the oldest ones: every line that still stands is unread.
    if (this.unreadFrom && !entries.some((entry) => entry.id === this.unreadFrom))
      this.unreadFrom = entries[0]?.id ?? null
  }

  /** Numbers the hits again; the current one stays on its line, or moves on to the next that is left. */
  private countHits(): void {
    const shown = this.shown
    const before = this.#hits.lines
    const old = this.#hitEntries
    this.#hits = indexHits(shown, this.term)
    this.#hitEntries = shown
    if (this.term !== this.#lastTerm) return
    const from = before.findIndex((line) => this.hit < line.first + line.hits)
    if (from === -1) return
    const places = new Map(shown.map((entry, index) => [entry.id, index]))
    for (let at = from; at < old.length; at++) {
      const line = this.#hits.lines[places.get(old[at]!.id) ?? -1]
      if (!line?.hits) continue
      const nth = at === from ? this.hit - before[from]!.first : 0
      this.hit = line.first + Math.min(nth, line.hits - 1)
      return
    }
  }

  private arrive(lines: LogEntry[]): void {
    if (!this.following && !this.unreadFrom) this.unreadFrom = lines[0]!.id
    if (!this.data?.live) return
    this.#pending.lines += lines.length
    this.#pending.errors += lines.filter((line) => line.level === 'error').length
    this.#speakLater()
  }

  #speakLater(): void {
    this.#speakTimer ??= setTimeout(() => {
      this.#speakTimer = null
      const { lines: count, errors } = this.#pending
      this.#pending = { lines: 0, errors: 0 }
      if (!count) return
      const what = count === 1 ? '1 nieuwe regel' : `${formatNumber(count)} nieuwe regels`
      const bad =
        errors === 0 ? '' : errors === 1 ? ', waarvan 1 fout' : `, waarvan ${errors} fouten`
      this.#live.say(`${what}${bad}`)
    }, SPEAK_EVERY)
  }

  protected override updated(changed: PropertyValues<this>): void {
    super.updated(changed)
    this.watchFit()
    this.watchGrowth()
    // A new layout keeps the row's width, so its observer stays silent: measure it again.
    if (this.fit !== this.#drawnFit) {
      this.#drawnFit = this.fit
      requestAnimationFrame(() => this.refit())
    }
    const log = this.log
    if (!log) return
    if (this.#jump) {
      this.#jump = false
      this.reveal(log.querySelector<HTMLElement>('lintje-highlight[current]'), log)
    } else if (this.following) {
      this.toEnd(log)
    }
    if (changed.has('data') && this.#asked) {
      this.#asked = false
      const count = this.shown.length
      this.#live.say(lineCount(count))
    }
    if (changed.has('data')) this.speakChoice()
    const row = this.#toActive ? this.activeRow : null
    if (row) {
      this.#toActive = false
      const active = deepActiveElement()
      // After the update: the line's focus makes it the active one, a change of its own.
      const lost = !active || active === document.body || !active.isConnected
      if (lost) void this.updateComplete.then(() => row.focus({ preventScroll: true }))
    }
  }

  /** The foot shows the chosen line; a reader who chose it hears it, also in the modal without one. */
  private speakChoice(): void {
    const selected = this.data?.selected ?? null
    const place = this.#choosing
    const before = this.#lastSelected
    this.#lastSelected = selected
    if (!place || before === undefined || selected === before) return
    this.#choosing = null
    const chosen = selected ? this.entries.find((entry) => entry.id === selected) : undefined
    const live = place === 'modal' ? this.#modalLive : this.#live
    live.say(chosen ? `Regel van ${chosen.time ?? chosen.line ?? ''} gekozen` : 'Keuze opgeheven')
  }

  /** The tile's lines, oldest first. */
  private get rows(): HTMLElement[] {
    return [...(this.log?.querySelectorAll<HTMLElement>('.lintje-log-viewer__row') ?? [])]
  }

  /** The log's one tab stop: the active line, else the newest. */
  private get activeRow(): HTMLElement | null {
    return this.activeIn(this.rows)
  }

  private activeIn(rows: HTMLElement[]): HTMLElement | null {
    return rows.find((row) => row.dataset.id === this.activeId) ?? rows.at(-1) ?? null
  }

  // The row reads its own width, not the screen's: a tile beside another is narrow on a wide screen.
  private watchFit(): void {
    const row = this.renderRoot.querySelector('.lintje-log-viewer__filters')
    if (!row || row === this.#observed) return
    this.#fitObserver.disconnect()
    this.#fitObserver.observe(row)
    this.#observed = row
  }

  // The rows lay out only once the tile draws its slot, and grow as a line opens: whoever
  // follows stays at the newest line, also when the log first appears.
  private watchGrowth(): void {
    const rows = this.log?.querySelector('.lintje-log-viewer__rows')
    if (!rows || rows === this.#grown || typeof ResizeObserver === 'undefined') return
    this.#growth?.disconnect()
    this.#growth = new ResizeObserver(() => {
      const log = this.log
      this.noticeScrollUp()
      if (this.following && log) this.toEnd(log)
    })
    this.#growth.observe(rows)
    this.#grown = rows
  }

  private refit(): void {
    const row = this.renderRoot.querySelector<HTMLElement>('.lintje-log-viewer__filters')
    if (!row) return
    // The search and the tools have their sizes in tokens; the segments are measured on one line.
    const space = lengthPx(row, '--space-2', 8)
    const find = 10 * lengthPx(row, '--space-10', 40)
    const tools = 3 * lengthPx(row, '--h-button', 48) + 2 * space
    const select = 12 * lengthPx(row, '--space-4', 16)
    const segments = row.querySelector('lintje-segmented')
    if (segments)
      this.#levelsWidth = Math.max(this.#levelsWidth, segments.getBoundingClientRect().width)
    const gap = parseFloat(getComputedStyle(row).columnGap) || 0
    const tail = find + gap + tools
    const room = row.clientWidth
    let next: Fit
    if (row.classList.contains('is-raw')) next = room >= tail ? 'wide' : 'narrow'
    else if (room < select + gap + tail) next = 'narrow'
    // Not yet measured: try them on one line, and measure there.
    else next = !this.#levelsWidth || room >= this.#levelsWidth + gap + tail ? 'wide' : 'compact'
    if (next !== this.fit) this.fit = next
  }

  private get log(): HTMLElement | null {
    return this.renderRoot.querySelector<HTMLElement>('.lintje-log-viewer__log')
  }

  /** Scrolls the log, never the page: moving the page moves the controls from under the pointer. */
  private reveal(target: Element | null, log: HTMLElement): void {
    if (!target) return
    const box = log.getBoundingClientRect()
    const at = target.getBoundingClientRect()
    if (at.top < box.top || at.bottom > box.bottom) {
      log.scrollTop += at.top - box.top - box.height / 3
    }
  }

  private readonly onScroll = (): void => {
    const log = this.log
    if (!log) return
    const beyond = log.scrollHeight - log.scrollTop - log.clientHeight
    const atEnd = atEndAfterScroll(this.following, log.scrollTop, this.#lastTop, beyond)
    if (atEnd && !this.following) this.toLatest(false)
    else if (!atEnd) this.following = false
    this.#lastTop = log.scrollTop
  }

  // A scroll up whose event has not come yet still stops the log before a new line moves it back.
  // Only the scroll event follows again: a step or a key may stop the log without scrolling.
  private noticeScrollUp(): void {
    const log = this.log
    if (!log || !this.following) return
    const beyond = log.scrollHeight - log.scrollTop - log.clientHeight
    if (atEndAfterScroll(true, log.scrollTop, this.#lastTop, beyond)) return
    this.following = false
    this.#lastTop = log.scrollTop
  }

  /** Its own scroll counts as where the reader stands, also before its scroll event comes. */
  private toEnd(log: HTMLElement): void {
    log.scrollTop = log.scrollHeight
    this.#lastTop = log.scrollTop
  }

  private toLatest(scroll = true): void {
    this.following = true
    this.unreadFrom = null
    const log = this.log
    if (scroll && log) this.toEnd(log)
  }

  /* Host requests ----------------------------------------------------------- */

  private askFilter(change: Partial<LogFilter>): void {
    const next = { ...this.filter, ...change }
    this.#asked = change.level !== undefined || change.onlyHits !== undefined
    this.emit('lintje-log-filter-change', next)
  }

  private select(id: string | null, place: Place = 'tile'): void {
    this.#lastSelected ??= this.data?.selected ?? null
    this.#choosing = place
    this.emit('lintje-log-select', { id })
  }

  /* Finding ----------------------------------------------------------------- */

  #hits = indexHits([], '')

  private onStep(event: CustomEvent<{ direction: 1 | -1 }>): void {
    event.stopPropagation()
    const total = this.#hits.total
    if (!total) return
    const from = Math.min(this.hit, total)
    this.hit = ((from - 1 + event.detail.direction + total) % total) + 1
    this.following = false
    this.#jump = true
  }

  /* Copying ----------------------------------------------------------------- */

  private async copy(text: string, which: 'menu' | 'line' | 'link'): Promise<void> {
    try {
      await copyText(text)
    } catch {
      // A "Gekopieerd" from an earlier copy would claim this one too.
      if (this.#copiedTimer) clearTimeout(this.#copiedTimer)
      this.copied = null
      this.failed = true
      // The toast is a live region of its own; saying it here too would announce it twice.
      this.#live.clear()
      return
    }
    this.failed = false
    this.copied = which
    if (this.#copiedTimer) clearTimeout(this.#copiedTimer)
    this.#copiedTimer = setTimeout(() => (this.copied = null), COPIED_FOR)
    this.#live.say('Gekopieerd')
  }

  private get fileName(): string {
    const name = (this.data?.title ?? 'log')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
    return name || 'log'
  }

  /* Menus ------------------------------------------------------------------- */

  private onViewAction(event: CustomEvent<{ value: string }>): void {
    event.stopPropagation()
    const [, key] = event.detail.value.split(':')
    const view = this.view
    if (key === 'wrap') this.view = { ...view, wrap: !view.wrap }
    else if (key === 'fold') this.view = { ...view, fold: !view.fold }
    else if (key === 'clock' || key === 'since') this.view = { ...view, time: key }
    else if (key === 'time' || key === 'level' || key === 'source') {
      this.view = { ...view, columns: { ...view.columns, [key]: !view.columns[key] } }
    } else if (key === 'only-hits') this.askFilter({ onlyHits: !this.filter.onlyHits })
  }

  private onCopyAction(event: CustomEvent<{ value: string }>): void {
    event.stopPropagation()
    const lines = this.shown
    const name = this.fileName
    switch (event.detail.value) {
      case 'copy:text':
        void this.copy(asText(lines), 'menu')
        break
      case 'copy:json':
        void this.copy(asJson(lines), 'menu')
        break
      case 'save:log':
        downloadText(`${name}.log`, asText(lines), 'text/plain')
        break
      case 'save:csv':
        downloadCsv(name, csvRows(lines))
        break
      case 'save:json':
        downloadText(`${name}.json`, asJson(lines), 'application/json')
        break
    }
  }

  private onMoreAction(event: CustomEvent<{ value: string }>): void {
    event.stopPropagation()
    if (event.detail.value === 'log:clear') {
      const hidden = this.entries.length
      this.clearedAfter = this.entries.at(-1)?.id ?? null
      this.toLatest()
      // The note in the log is out of the focus's way: the region says it.
      this.#live.say(`Venster leeggemaakt, ${lineCount(hidden)} verborgen`)
      return
    }
    this.emit('lintje-action', { value: event.detail.value })
    this.emit('lintje-log-action', { value: event.detail.value })
  }

  private retry(): void {
    this.emit('lintje-retry')
    this.emit('lintje-log-retry')
  }

  /** In a narrow row the three menus are one: what does not fit beside the level folds into "Meer". */
  private readonly onAnyAction = (event: CustomEvent<{ value: string }>): void => {
    const [kind] = event.detail.value.split(':')
    if (kind === 'view') this.onViewAction(event)
    else if (kind === 'copy' || kind === 'save') this.onCopyAction(event)
    else this.onMoreAction(event)
  }

  private viewItems(raw: boolean): MenuEntry[] {
    const { wrap, fold: folded, time, columns } = this.view
    const first = this.entries.find((entry) => entry.at)
    const sample = this.entries.find((entry) => entry.time)
    return [
      { heading: 'Regels' },
      { value: 'view:wrap', label: 'Lange regels afbreken', checked: wrap },
      { value: 'view:fold', label: 'Lange berichten inklappen', checked: folded },
      ...(raw
        ? []
        : ([
            'separator',
            { heading: 'Tijd' },
            {
              value: 'view:clock',
              label: 'Kloktijd',
              checked: time === 'clock',
              radio: true,
              hint: sample?.time,
            },
            {
              value: 'view:since',
              label: 'Sinds de eerste regel',
              checked: time === 'since',
              radio: true,
              hint: since(sample?.at, first?.at) ?? undefined,
            },
            'separator',
            { heading: 'Kolommen' },
            { value: 'view:time', label: 'Tijd', checked: columns.time },
            { value: 'view:level', label: 'Niveau', checked: columns.level },
            { value: 'view:source', label: 'Bron', checked: columns.source },
          ] satisfies MenuEntry[])),
      'separator',
      { heading: 'Zoeken' },
      {
        value: 'view:only-hits',
        label: 'Alleen regels met een treffer',
        checked: this.filter.onlyHits,
        disabled: !this.term && !this.filter.onlyHits,
        reason: 'Zoek eerst een woord',
      },
    ]
  }

  private copyItems(): MenuEntry[] {
    return [
      { heading: 'Kopiëren' },
      {
        value: 'copy:text',
        label: 'Getoonde regels als tekst',
        hint: formatNumber(this.shown.length),
      },
      { value: 'copy:json', label: 'Getoonde regels als JSON' },
      'separator',
      { heading: 'Downloaden' },
      { value: 'save:log', label: 'Tekstbestand', hint: '.log' },
      { value: 'save:csv', label: 'Voor een spreadsheet', hint: '.csv' },
      { value: 'save:json', label: 'JSON', hint: '.json' },
    ]
  }

  private moreItems(): MenuEntry[] {
    const actions = this.data?.actions ?? []
    return [
      { heading: 'Dit venster' },
      { value: 'log:clear', label: 'Venster leegmaken', disabled: this.shown.length === 0 },
      ...(actions.length ? (['separator', ...actions] satisfies MenuEntry[]) : []),
    ]
  }

  /* Keys -------------------------------------------------------------------- */

  /** The same keys in the tile and the modal; each walks the rows of its own log. */
  private readonly onRowsKeydown = (event: KeyboardEvent): void => {
    const log = event.currentTarget as HTMLElement
    const place: Place = log.classList.contains('lintje-log-viewer__log--expanded')
      ? 'modal'
      : 'tile'
    const rows = [...log.querySelectorAll<HTMLElement>('.lintje-log-viewer__row')]
    if (!rows.length) return
    // Without a line of its own the keys start at the newest, the one with the tab stop.
    const found = rows.findIndex((row) => row.dataset.id === this.activeId)
    const index = found === -1 ? rows.length - 1 : found
    let next = index
    switch (event.key) {
      case 'ArrowDown':
        next = Math.min(rows.length - 1, index + 1)
        break
      case 'ArrowUp':
        next = Math.max(0, index - 1)
        break
      case 'Home':
        next = 0
        break
      case 'End':
        next = rows.length - 1
        break
      case 'Enter': {
        if (event.target !== rows[index]) return
        event.preventDefault()
        const id = rows[index]!.dataset.id ?? null
        this.select(this.data?.selected === id ? null : id, place)
        return
      }
      default:
        return
    }
    event.preventDefault()
    const row = rows[next]!
    this.activeId = row.dataset.id ?? null
    row.focus({ preventScroll: true })
    // Following is the tile's: the modal only brings the row into its own view.
    if (place === 'tile' && event.key === 'End') this.toLatest()
    else {
      if (place === 'tile') this.following = false
      this.reveal(row, log)
    }
  }

  /* Rendering --------------------------------------------------------------- */

  protected override render(): TemplateResult | typeof nothing {
    const data = this.data
    if (!data) return nothing
    const entries = this.entries
    const state = data.state ?? 'ready'
    const tileState =
      state === 'loading'
        ? 'loading'
        : state === 'empty' ||
            (!entries.length && !data.live && !this.filtered && state !== 'error')
          ? 'empty'
          : 'ready'
    const raw = isRaw(entries)
    const mobile = this.#mobile.matches

    return html`<lintje-tile
        class="lintje-log-viewer__tile"
        span=${data.span ?? nothing}
        heading=${data.title ?? nothing}
      ?collapsed-mobile=${Boolean(data.collapsedMobile)}
        icon=${data.icon ?? nothing}
        subtitle=${data.subtitle ?? nothing}
        intro=${data.intro ?? nothing}
        footnote=${data.footnote ?? nothing}
        ?expandable=${Boolean(data.expandable) && tileState === 'ready'}
        state=${tileState}
        message=${data.message ?? (tileState === 'empty' ? 'Er zijn geen logregels.' : nothing)}
        @lintje-tile-expand=${(event: Event) => {
          event.stopPropagation()
          this.expand(true)
        }}
      >
        ${this.renderNotice(data, state)}
        <div slot="loading" class="lintje-log-viewer__skeleton" aria-hidden="true">
          ${[72, 48, 85, 60, 38, 77, 54, 66].map(
            (width) => html`<span class="lintje-log-viewer__skeleton-row">
              <lintje-skeleton width="12ch" height="1rem"></lintje-skeleton>
              <lintje-skeleton width="4rem" height="1rem"></lintje-skeleton>
              <lintje-skeleton width="${width}%" height="1rem"></lintje-skeleton>
            </span>`,
          )}
        </div>
        <div class="lintje-log-viewer">
          ${this.renderFilters(raw)} ${this.renderFrame(raw, mobile)}
        </div>
      </lintje-tile>
      ${this.renderExpandModal(this.expanded ? this.renderLines(raw, mobile, 'modal') : nothing, {
        heading: data.title,
        subtitle: data.subtitle,
      })}${
        this.failed
          ? html`<lintje-toast
              kind="error"
              @lintje-close=${(event: Event) => {
                event.stopPropagation()
                this.failed = false
              }}
              >${COPY_FAILED}</lintje-toast
            >`
          : nothing
      }`
  }

  /** Three squares at the height of the fields beside them, so the row has one height. */
  private renderTools(raw: boolean): TemplateResult {
    if (this.fit === 'narrow') {
      // Raw output has no level, so the search keeps its place and needs no button.
      return html`<span class="lintje-log-viewer__tools">
        ${
          raw
            ? nothing
            : html`<lintje-icon-button
                class="lintje-log-viewer__search"
                icon="functioneel-zoek"
                label="Zoeken in log"
                variant="flat"
                .expanded=${this.findOpen}
                @click=${this.onSearchToggle}
              ></lintje-icon-button>`
        }
        <lintje-menu-button
          icon-only
          label="Weergave, kopiëren en meer"
          leading-icon="functioneel-meer"
          variant="tertiary"
          placement="bottom-end"
          .items=${
            [
              ...this.viewItems(raw),
              'separator',
              ...this.copyItems(),
              'separator',
              ...this.moreItems(),
            ] satisfies MenuEntry[]
          }
          @lintje-action=${this.onAnyAction}
        ></lintje-menu-button>
      </span>`
    }
    return html`<span class="lintje-log-viewer__tools">
      <lintje-menu-button
        icon-only
        label="Weergave"
        leading-icon="functioneel-filters"
        variant="tertiary"
        placement="bottom-end"
        .items=${this.viewItems(raw)}
        @lintje-action=${this.onViewAction}
      ></lintje-menu-button>
      <lintje-menu-button
        icon-only
        label=${this.copied === 'menu' ? 'Gekopieerd' : 'Kopiëren of downloaden'}
        leading-icon=${this.copied === 'menu' ? 'functioneel-vinkje' : 'functioneel-kopieren'}
        variant="tertiary"
        placement="bottom-end"
        .items=${this.copyItems()}
        @lintje-action=${this.onCopyAction}
      ></lintje-menu-button>
      <lintje-menu-button
        icon-only
        label="Meer acties"
        leading-icon="functioneel-meer"
        variant="tertiary"
        placement="bottom-end"
        .items=${this.moreItems()}
        @lintje-action=${this.onMoreAction}
      ></lintje-menu-button>
    </span>`
  }

  private renderNotice(data: LogViewerData, state: string): TemplateResult | typeof nothing {
    if (state === 'error') {
      return html`<lintje-announcement
        slot="notice"
        .data=${{
          kind: 'error',
          text: data.message ?? 'De logregels komen niet binnen.',
          live: true,
        }}
      >
        <lintje-button
          slot="action"
          variant="secondary"
          size="compact"
          @click=${() => this.retry()}
          >Opnieuw proberen</lintje-button
        >
      </lintje-announcement>`
    }
    return data.notice
      ? html`<lintje-announcement slot="notice" .data=${data.notice}></lintje-announcement>`
      : nothing
  }

  /** A term keeps the field open: the marks in the lines never stand without what they mark. */
  private get findOpen(): boolean {
    return this.searching || Boolean(this.filter.search)
  }

  private readonly onSearchToggle = (): void => {
    if (this.findOpen) {
      this.searching = false
      if (this.filter.search) this.askFilter({ search: '' })
      return
    }
    this.searching = true
    void this.updateComplete.then(() =>
      this.renderRoot.querySelector<HTMLElement>('.lintje-log-viewer__find')?.focus(),
    )
  }

  private renderFilters(raw: boolean): TemplateResult {
    const folded = this.fit !== 'wide'
    const { level, search } = this.filter
    const counts = this.data?.counts
    const options = LEVELS.map((value) => {
      const count = counts?.[value]
      const label = LEVEL_LABEL[value]
      // The narrow select shows its choice without the count, which would be cut; the foot has it.
      const written = count !== undefined && !(this.fit === 'narrow' && value === level)
      return folded
        ? { value, label: written ? `${label} (${formatNumber(count)})` : label }
        : { value, label, count }
    })
    const total = this.#hits.total
    const levels = raw
      ? nothing
      : folded
        ? html`<lintje-select
            class="lintje-log-viewer__level"
            label="Niveau"
            hide-label
            stacked
            .value=${level}
            .options=${options}
            @lintje-change=${(event: CustomEvent<{ value: string }>) => {
              event.stopPropagation()
              this.askFilter({ level: event.detail.value as LogLevel | 'all' })
            }}
          ></lintje-select>`
        : html`<lintje-segmented
            class="lintje-log-viewer__level"
            label="Niveau"
            hide-label
            .value=${level}
            .options=${options}
            @lintje-change=${(event: CustomEvent<{ value: string }>) => {
              event.stopPropagation()
              this.askFilter({ level: event.detail.value as LogLevel | 'all' })
            }}
          ></lintje-segmented>`
    // Narrow, the search opens on its own line under the level: last in the source too, so Tab goes
    // as it shows.
    const below = this.fit === 'narrow' && !raw
    // Hidden, not gone: WebKit leaves the media queries of an element that is not on the page as they
    // were, so a field drawn anew in a wide row would keep the phone's form.
    const find = html`<lintje-find
      class="lintje-log-viewer__find"
      ?hidden=${below && !this.findOpen}
      label="Zoeken in log"
      .value=${search}
      .total=${this.term ? total : null}
      .current=${total ? Math.min(this.hit, total) : 0}
      @lintje-change=${(event: CustomEvent<{ value: string }>) => {
        event.stopPropagation()
        // Emptied from inside, a field that a term held open stays under the reader's hands.
        this.searching = true
        this.askFilter({ search: event.detail.value })
      }}
      @lintje-find-step=${this.onStep}
    ></lintje-find>`
    return html`<div
      class=${classMap({
        'lintje-log-viewer__filters': true,
        [`is-${this.fit}`]: true,
        'is-raw': raw,
      })}
    >
      ${levels}${below ? nothing : find} ${this.renderTools(raw)}${below ? find : nothing}
    </div>`
  }

  private renderFrame(raw: boolean, mobile: boolean): TemplateResult {
    return html`<div class="lintje-log-viewer__frame">
        ${this.renderLines(raw, mobile, 'tile')} ${this.renderFoot()}
      </div>
      <p class="visually-hidden" role="status" aria-atomic="false">${this.#live.text}</p>`
  }

  private renderLines(raw: boolean, mobile: boolean, place: Place): TemplateResult {
    const data = this.data
    const shown = this.shown
    const { lines, total } = this.#hits
    const hit = total ? Math.min(this.hit, total) : 0
    const inTile = place === 'tile'
    const activeId = shown.some((entry) => entry.id === this.activeId)
      ? this.activeId
      : (shown.at(-1)?.id ?? null)
    const hidden = this.clearedAfter ? this.entries.length - shown.length : 0
    const unread = !this.following && this.unreadFrom
    const newCount = unread ? shown.length - shown.findIndex((e) => e.id === this.unreadFrom) : 0

    // The active row is the one tab stop, in the tile and the modal alike; -1 keeps Firefox from
    // making the scroller a second one. Keys on that row still scroll it.
    return html`<div
        class=${classMap({
          'lintje-log-viewer__log': true,
          'focus-inset': true,
          'lintje-log-viewer__log--expanded': !inTile,
          'is-nowrap': !this.view.wrap && !mobile,
        })}
        tabindex="-1"
        @scroll=${inTile ? this.onScroll : nothing}
        @keydown=${this.onRowsKeydown}
      >
      <div
        class="lintje-log-viewer__rows"
        ${styleProps({ '--lintje-log-number': numberWidth(this.entries.at(-1)?.line) })}
      >
        ${
          data?.truncated
            ? html`<p class="lintje-log-viewer__note">
              ${formatNumber(data.truncated)} oudere ${data.truncated === 1 ? 'regel' : 'regels'} niet getoond
            </p>`
            : nothing
        }
        ${
          hidden
            ? html`<p class="lintje-log-viewer__note">
              Venster leeggemaakt${
                this.clearedTime ? ` om ${this.clearedTime}` : ''
              }. ${lineCount(hidden)} verborgen.
              <lintje-button
                variant="link"
                size="compact"
                @click=${(event: Event) => {
                  // The note goes with what it hid: the focus goes to the active line beside it.
                  const button = event.currentTarget as Element
                  const log = button.closest('.lintje-log-viewer__log')!
                  const line = (): HTMLElement | null =>
                    this.activeIn([...log.querySelectorAll<HTMLElement>('.lintje-log-viewer__row')])
                  const near = line()
                  const held = holdsFocus(button)
                  if (near) passFocus(button, [near])
                  this.showCleared()
                  // Everything was cleared: the lines stand only after this update.
                  if (held && !near)
                    void this.updateComplete.then(() => {
                      const active = deepActiveElement()
                      if (!active || standsIn(this, active)) line()?.focus()
                    })
                }}
                >Weer tonen</lintje-button
              >
            </p>`
            : nothing
        }
        ${
          shown.length
            ? html`<div class="lintje-log-viewer__grid" role="grid" aria-label=${data?.title ?? 'Log'}>
              ${repeat(
                shown,
                (entry) => entry.id,
                (entry, index) =>
                  this.renderRow(entry, {
                    raw,
                    ...lines[index]!,
                    hit,
                    active: entry.id === activeId,
                    place,
                    divider: unread && entry.id === this.unreadFrom ? newCount : 0,
                  }),
              )}
            </div>`
            : this.renderEmpty()
        }
      </div>
    </div>${
      inTile
        ? nothing
        : html`<p class="visually-hidden" role="status" aria-atomic="false">${this.#modalLive.text}</p>`
    }`
  }

  private showCleared(): void {
    const hidden = this.entries.length - this.shown.length
    this.clearedAfter = null
    this.#live.say(`${lineCount(hidden)} weer getoond`)
  }

  private get clearedTime(): string | undefined {
    return this.entries.find((entry) => entry.id === this.clearedAfter)?.time
  }

  private renderEmpty(): TemplateResult {
    if (this.filtered && !this.entries.length) {
      // The log's own window is the frame that holds the lines' place.
      return html`<lintje-empty-state
        class="lintje-log-viewer__empty"
        heading="Geen regels voor dit filter"
        icon="functioneel-zoek"
        text="Kies een ander niveau of pas de zoektekst aan."
      >
        <lintje-button
          variant="secondary"
          @click=${() => {
            this.#asked = true
            this.#toActive = true
            this.emit('lintje-log-filter-change', { level: 'all', search: '', onlyHits: false })
          }}
          >Filter wissen</lintje-button
        >
      </lintje-empty-state>`
    }
    return html`<lintje-empty-state
      class="lintje-log-viewer__empty"
      compact
      text=${this.clearedAfter ? 'Wachten op nieuwe regels…' : 'Wachten op de eerste regel…'}
    ></lintje-empty-state>`
  }

  private renderRow(
    entry: LogEntry,
    o: {
      raw: boolean
      first: number
      hits: number
      hit: number
      active: boolean
      place: Place
      divider: number
    },
  ): TemplateResult {
    const text = plain(entry.message)
    const folded = fold(text)
    const shownHits = folded.hidden ? countHits(folded.shown, this.term) : o.hits
    // A current hit in the folded part opens it.
    const hitHidden = o.hit >= o.first + shownHits && o.hit < o.first + o.hits
    const open = !this.view.fold || !folded.hidden || this.unfolded.has(entry.id) || hitHidden
    const body = open ? text : folded.shown
    const tab = o.active ? '0' : '-1'
    const selected = this.data?.selected === entry.id
    const message = html`<span class="lintje-log-viewer__body"
        >${splitHits(body, this.term, o.first).map((part) =>
          part.hit === undefined
            ? part.text
            : html`<lintje-highlight kind="match" ?current=${part.hit === o.hit}
                >${part.text}</lintje-highlight
              >`,
        )}</span
      >${
        folded.hidden && this.view.fold && !hitHidden
          ? html`<button
              type="button"
              class="lintje-log-viewer__more"
              tabindex=${tab}
              aria-expanded=${String(open)}
              @click=${() => this.toggle('unfolded', entry.id)}
            >
              ${open ? 'Minder tonen' : `${lineCount(folded.hidden)} meer`}
            </button>`
          : nothing
      }`
    const details = this.opened.has(entry.id)
    // The divider is a row of the grid too: a grid holds only rows.
    return html`${
      o.divider
        ? html`<div class="lintje-log-viewer__divider" role="row">
            <span role="gridcell">${formatNumber(o.divider)} nieuw</span>
          </div>`
        : nothing
    }<div
      class=${classMap({
        'lintje-log-viewer__row': true,
        'focus-inset': true,
        'lintje-log-viewer__row--error': entry.level === 'error',
        'lintje-log-viewer__row--raw': o.raw,
        'is-selected': selected,
      })}
      role="row"
      data-id=${entry.id}
      tabindex=${tab}
      aria-selected=${String(selected)}
      @focus=${() => (this.activeId = entry.id)}
      @click=${(event: MouseEvent) => this.onRowClick(event, entry.id, o.place)}
    >
      ${
        o.raw
          ? html`<span class="lintje-log-viewer__number" role="gridcell">${entry.line ?? ''}</span
              ><span class="lintje-log-viewer__message" role="gridcell">${message}</span>`
          : this.renderCells(entry, message, tab, details)
      }
      ${
        details && entry.details
          ? html`<div class="lintje-log-viewer__details" role="gridcell">
              <lintje-code .text=${entry.details} label="Details van de regel"></lintje-code>
            </div>`
          : nothing
      }
    </div>`
  }

  // The row is the pointer's target, as in a list; a control inside it and a text selection are not.
  private onRowClick(event: MouseEvent, id: string, place: Place): void {
    if (
      (event.target as Element).closest('button, a, lintje-code, lintje-button, lintje-icon-button')
    )
      return
    if (selectsText(event)) return
    this.select(this.data?.selected === id ? null : id, place)
  }

  private renderCells(
    entry: LogEntry,
    message: TemplateResult,
    tab: string,
    details: boolean,
  ): TemplateResult {
    const { columns, time } = this.view
    const first = this.entries.find((line) => line.at)
    const moment = time === 'since' ? (since(entry.at, first?.at) ?? entry.time) : entry.time
    const level = entry.level ? LEVEL_TONE[entry.level] : null
    // Narrow, the clock leaves its milliseconds out; since the start they are what one reads.
    const [, clock = moment, fraction = ''] =
      (time === 'clock' && /^(.*:\d\d)([.,]\d+)$/.exec(moment ?? '')) || []
    return html`<span class="lintje-log-viewer__toggle" role="gridcell">
        ${
          entry.details
            ? html`<button
                type="button"
                class="lintje-log-viewer__open"
                tabindex=${tab}
                aria-expanded=${String(details)}
                aria-label="Details"
                @click=${() => this.toggle('opened', entry.id)}
              >
                ${renderIcon('functioneel-delta-omlaag', { size: 16, rotate: details ? undefined : 270 })}
              </button>`
            : nothing
        }
      </span>
      ${
        columns.time
          ? html`<span class="lintje-log-viewer__time" role="gridcell"
              >${moment ? html`<time datetime=${entry.at ?? nothing}>${clock}${fraction ? html`<span class="lintje-log-viewer__fraction">${fraction}</span>` : nothing}</time>` : nothing}</span
            >`
          : nothing
      }
      ${
        columns.level
          ? html`<span
              class=${classMap({
                'lintje-log-viewer__level-cell': true,
                'lintje-log-viewer__level-cell--info': entry.level === 'info',
              })}
              role="gridcell"
              >${
                level && entry.level
                  ? renderBadge({
                      value: LEVEL_WORD[entry.level],
                      tone: level.tone,
                      icon: level.icon,
                    })
                  : nothing
              }</span
            >`
          : nothing
      }
      ${
        columns.source
          ? html`<span class="lintje-log-viewer__source" role="gridcell">${entry.source ?? ''}</span>`
          : nothing
      }
      <span class="lintje-log-viewer__message" role="gridcell">${message}</span>`
  }

  private toggle(set: 'unfolded' | 'opened', id: string): void {
    const next = new Set(this[set])
    if (!next.delete(id)) next.add(id)
    this[set] = next
  }

  private renderFoot(): TemplateResult {
    const data = this.data
    const shown = this.shown
    const chosen = data?.selected ? this.entries.find((e) => e.id === data.selected) : undefined
    const unreadAt = this.unreadFrom ? shown.findIndex((e) => e.id === this.unreadFrom) : -1
    const unread = !this.following && unreadAt !== -1 ? shown.length - unreadAt : 0
    const filtered = this.filtered
    const all = data?.counts?.all
    const count =
      filtered && all !== undefined
        ? `${formatNumber(shown.length)} van ${lineCount(all)}`
        : lineCount(all ?? shown.length)

    if (chosen) {
      return html`<div class="lintje-log-viewer__foot is-selected">
        <span class="lintje-log-viewer__state">Regel van ${chosen.time ?? chosen.line ?? ''} gekozen</span>
        <span class="lintje-log-viewer__foot-actions">
          <lintje-button
            variant="tertiary"
            size="compact"
            @click=${() => void this.copy(lineText(chosen), 'line')}
            >${this.copied === 'line' ? 'Gekopieerd' : 'Regel kopiëren'}</lintje-button
          >
          <lintje-button
            variant="tertiary"
            size="compact"
            @click=${() => void this.copy(window.location.href, 'link')}
            >${this.copied === 'link' ? 'Gekopieerd' : 'Link naar regel'}</lintje-button
          >
          <lintje-icon-button
            class="lintje-log-viewer__deselect"
            icon="functioneel-kruis"
            label="Keuze opheffen"
            variant="flat"
            @click=${(event: Event) => {
              // The foot goes with the choice: the focus goes to the line that was chosen.
              const row = this.rows.find((line) => line.dataset.id === chosen.id)
              passFocus(event.currentTarget as Element, [row])
              this.select(null)
            }}
          ></lintje-icon-button>
        </span>
      </div>`
    }
    const live = Boolean(data?.live)
    // The word carries it; the dot only repeats it in the colour of a recording.
    const liveMark = live
      ? html`<span class="lintje-log-viewer__live"
          ><span class="lintje-log-viewer__dot" aria-hidden="true"></span>Live</span
        ><span class="lintje-log-viewer__sep" aria-hidden="true">·</span>`
      : nothing
    if (unread) {
      return html`<div class="lintje-log-viewer__foot is-away">
        <span class="lintje-log-viewer__state"
          >${liveMark}${renderBadge({ value: formatNumber(unread), variant: 'count' })}
          ${unread === 1 ? 'nieuwe regel onder' : 'nieuwe regels onder'}</span
        >
        <span class="lintje-log-viewer__count">${count}</span>
        <div class="lintje-log-viewer__latest">
          <span class="lintje-log-viewer__latest-button">
            <lintje-button
              variant="tertiary"
              size="chrome"
              icon="functioneel-pijl-omlaag"
              @click=${(event: Event) => {
                // The button goes once the log follows again: the focus goes to the newest line,
                // as End takes it there.
                passFocus(event.currentTarget as Element, [this.rows.at(-1)])
                this.toLatest()
              }}
              >Naar nieuwste</lintje-button
            >
          </span>
        </div>
      </div>`
    }
    return html`<div class="lintje-log-viewer__foot">
      <span class="lintje-log-viewer__state">
        ${liveMark}${
          !live
            ? 'Er komen geen regels meer bij.'
            : this.following
              ? 'Volgt de nieuwste regel. Scrol omhoog om stil te staan.'
              : 'Staat stil. Scrol helemaal naar onder om weer te volgen.'
        }
      </span>
      <span class="lintje-log-viewer__count">${count}</span>
    </div>`
  }
}

define('lintje-log-viewer', LintjeLogViewer)

declare global {
  interface HTMLElementTagNameMap {
    'lintje-log-viewer': LintjeLogViewer
  }
}
