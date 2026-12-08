/**
 * Koppelingen — the catalogue's page for whoever runs the platform: the nightly links that fill
 * its products, how they depend on each other, the order they run in and their log. The day or
 * the period, the log's filter and the link the log is about stand in the URL; the order is the
 * page's own, where a real application would ask its server. Every run and line is fictional.
 */
import { registerShortcut } from '../../dist-elements/core.js'
import { shortcutOverview } from '../_shared/shortcuts.js'

/* The links ---------------------------------------------------------------------------------- */

const KINDS = [
  { key: 'bron', label: 'Inlezen', plural: 'Inlezen', icon: 'computer-en-internet-server' },
  { key: 'bewerking', label: 'Bewerking', plural: 'Bewerkingen', icon: 'computer-en-internet-basisregistratie' },
  { key: 'levering', label: 'Levering', plural: 'Leveringen', icon: 'computer-en-internet-applicatie' },
]

// `after`: the links that must have run first. `records`: what a run writes on an ordinary night.
// `code`: the log's source column. `weekly`: runs on Mondays only.
const LINKS = [
  { id: 'organisatie', code: 'org', title: 'Organisatieregister inlezen', kind: 'bron', from: 'Organisatieregister', to: 'Dataplatform', start: '01:00', after: [], records: 1240 },
  { id: 'personeel', code: 'hr', title: 'HR-systeem inlezen', kind: 'bron', from: 'HR-systeem', to: 'Dataplatform', start: '01:10', after: [], records: 18400 },
  { id: 'vastgoed', code: 'vastgoed', title: 'Vastgoedsysteem inlezen', kind: 'bron', from: 'Vastgoedsysteem', to: 'Dataplatform', start: '01:20', after: [], records: 3815, weekly: true },
  { id: 'inkoop', code: 'inkoop', title: 'Financieel systeem inlezen', kind: 'bron', from: 'Financieel systeem', to: 'Dataplatform', start: '01:30', after: [], records: 5200 },
  { id: 'pseudonimiseren', code: 'pseudo', title: 'Personeel pseudonimiseren', kind: 'bewerking', from: 'Dataplatform', to: 'Personeelsbestand', start: '01:45', after: ['personeel'], records: 18400 },
  { id: 'verzuim', code: 'verzuim', title: 'Verzuim berekenen', kind: 'bewerking', from: 'Dataplatform', to: 'Verzuim', start: '02:00', after: ['pseudonimiseren', 'organisatie'], records: 9600 },
  { id: 'bezetting', code: 'bezetting', title: 'Personeelsbezetting verversen', kind: 'levering', from: 'Dataplatform', to: 'Dashboard Personeelsbezetting', start: '02:15', after: ['pseudonimiseren', 'organisatie'], records: 640 },
  { id: 'vergunningen', code: 'zaken', title: 'Dashboard Vergunningen verversen', kind: 'levering', from: 'Zaaksysteem', to: 'Dashboard Vergunningen', start: '02:30', after: ['organisatie'], records: 2100 },
]

const linkOf = (id) => LINKS.find((link) => link.id === id)

/* Days ----------------------------------------------------------------------------------------- */

// The catalogue's own today; the log goes back two weeks, no further.
export const TODAY = '2026-10-07'
const KEPT_DAYS = 14

/** An ISO day moved by a number of days. */
function shift(iso, days) {
  const date = new Date(`${iso}T00:00:00Z`)
  date.setUTCDate(date.getUTCDate() + days)
  return date.toISOString().slice(0, 10)
}

const FIRST_DAY = shift(TODAY, -(KEPT_DAYS - 1))
const isDay = (text) => /^\d{4}-\d{2}-\d{2}$/.test(text ?? '') && shift(text, 0) === text
const weekday = (iso) => new Date(`${iso}T00:00:00Z`).getUTCDay()
const dayText = (iso) =>
  new Date(`${iso}T00:00:00`).toLocaleDateString('nl-NL', { day: 'numeric', month: 'long', year: 'numeric' })
const shortDay = (iso) => new Date(`${iso}T00:00:00`).toLocaleDateString('nl-NL', { day: 'numeric', month: 'short' })

/** The days from `from` to `to`, both counted. */
function daysOf({ from, to }) {
  const days = []
  for (let day = from; day <= to; day = shift(day, 1)) days.push(day)
  return days
}

// ISO to the date range's own dd-mm-yyyy, and back.
const toPicker = (iso) => (iso ? iso.split('-').reverse().join('-') : null)
const fromPicker = (text) => (text ? text.split('-').reverse().join('-') : null)
const localDate = (iso) => new Date(`${iso}T00:00:00`)

/* Runs: what each link did on a day ----------------------------------------------------------- */

// The nights something went wrong; a link after a failed one is skipped.
const INCIDENTS = {
  '2026-09-29': { organisatie: 'failed' },
  '2026-10-02': { personeel: 'warning' },
  '2026-10-05': { inkoop: 'failed', personeel: 'warning' },
}
// Tonight: the links before this one have run, it runs now, the later ones wait.
const RUNNING = 'pseudonimiseren'
const STEPS = 9
// The batch it is at; the page moves it on while it is open, as a log that still comes in.
let progress = 4

// A run's state: its word and its tone, for the badge and the dot in the diagram.
export const STATES = {
  done: { label: 'Geslaagd', tone: 'success' },
  warning: { label: 'Met meldingen', tone: 'warning' },
  failed: { label: 'Mislukt', tone: 'error' },
  skipped: { label: 'Overgeslagen', tone: 'subtle' },
  running: { label: 'Bezig', tone: 'busy' },
  waiting: { label: 'Wacht', tone: 'neutral' },
  none: { label: 'Geen run', tone: 'subtle' },
  unknown: { label: 'Niet bewaard', tone: 'subtle' },
}

/** What one link did on one day: its state and, once it wrote anything, how many records. */
function runOf(link, day) {
  if (day > TODAY || day < FIRST_DAY) return null
  if (link.weekly && weekday(day) !== 1) return { state: 'none', records: null }
  if (day === TODAY) {
    if (link.id === RUNNING) return { state: 'running', records: null, step: progress, steps: STEPS }
    if (link.start > linkOf(RUNNING).start) return { state: 'waiting', records: null }
  }
  const incidents = INCIDENTS[day] ?? {}
  const own = incidents[link.id]
  if (own === 'failed') return { state: 'failed', records: null }
  const blocked = link.after.some((id) => ['failed', 'skipped'].includes(runOf(linkOf(id), day)?.state))
  if (blocked) return { state: 'skipped', records: null }
  // The same link writes a little more or less from night to night.
  const wobble = ((Number(day.slice(8)) * 37 + link.records) % 21) - 10
  return { state: own === 'warning' ? 'warning' : 'done', records: Math.round(link.records * (1 + wobble / 1000)) }
}

/* The log ------------------------------------------------------------------------------------- */

const pad = (n, width = 2) => String(n).padStart(width, '0')

/** The lines one run wrote, oldest first. */
function linesOf(link, day, withDay) {
  const run = runOf(link, day)
  if (!run || run.state === 'none' || run.state === 'waiting') return []
  const [hours, minutes] = link.start.split(':').map(Number)
  let ms = (hours * 3600 + minutes * 60) * 1000 + ((Number(day.slice(8)) * 131) % 900)
  const lines = []
  const say = (level, message, details) => {
    ms += 380 + ((lines.length * 977 + Number(day.slice(8))) % 2600)
    const clock = `${pad(Math.floor(ms / 3600000))}:${pad(Math.floor(ms / 60000) % 60)}:${pad(Math.floor(ms / 1000) % 60)}.${pad(ms % 1000, 3)}`
    lines.push({
      id: `${day}-${link.id}-${lines.length}`,
      at: `${day}T${clock}`,
      time: withDay ? `${shortDay(day)} ${clock.slice(0, 8)}` : clock,
      level,
      source: link.code,
      message,
      ...(details ? { details } : {}),
    })
  }
  const records = link.records.toLocaleString('nl-NL')
  say('info', `Start: ${link.from} naar ${link.to}`)
  if (run.state === 'skipped') {
    const cause = link.after.map(linkOf).find((other) => ['failed', 'skipped'].includes(runOf(other, day)?.state))
    say('warning', `Overgeslagen: ${cause.title} is niet geslaagd`)
    return lines
  }
  say('debug', `Verbinding met ${link.from} geopend (pool 2 van 4)`)
  if (run.state === 'failed') {
    say('info', 'Batch 1 van 9 gelezen')
    say('error', `Timeout na 30000 ms bij lezen uit ${link.from} (poging 3 van 3)`, JSON.stringify({ bron: link.from, timeoutMs: 30000, poging: 3 }, null, 2))
    say('error', 'Afgebroken; niets geschreven, de gegevens van gisteren blijven staan')
    return lines
  }
  const steps = run.state === 'running' ? run.step : 9
  for (let step = 1; step <= steps; step++) {
    say('info', `Batch ${step} van 9 gelezen`)
    if (step === 3) say('debug', `Schema 2.4 toegepast op batch ${step}`)
    if (step === 5 && run.state === 'warning') say('warning', `Batch ${step}: 14 records zonder organisatiecode, overgeslagen`)
  }
  if (run.state === 'running') return lines
  say('info', `Klaar: ${run.records.toLocaleString('nl-NL')} records geschreven (gewoonlijk ${records})`)
  return lines
}

const LEVELS = ['error', 'warning', 'info', 'debug']

/* The page ------------------------------------------------------------------------------------ */

/**
 * Draws the page and answers its elements. `params` is the page's URL search, read fresh;
 * `write` puts a changed search in the URL.
 */
export function renderLinks({ $, params, write }) {
  // The order the links run in; the page's own until the next load.
  let order = LINKS.map((link) => link.id)
  let chosenLine = null

  /** The day, or the period, the URL asks for; what it holds wrongly is today. */
  function windowOf() {
    const [from, to, ...rest] = (params().get('periode') ?? '').split('..')
    if (!rest.length && isDay(from) && isDay(to) && from <= to && from <= TODAY) {
      // A period wholly before the kept days stays as asked: it shows that nothing was kept.
      return { from: from < FIRST_DAY && to >= FIRST_DAY ? FIRST_DAY : from, to: to > TODAY ? TODAY : to, period: true }
    }
    const day = params().get('dag')
    const chosen = isDay(day) && day >= FIRST_DAY && day <= TODAY ? day : TODAY
    return { from: chosen, to: chosen, period: false }
  }

  function filterOf() {
    const level = params().get('niveau')
    return {
      level: LEVELS.includes(level) ? level : 'all',
      search: params().get('zoek') ?? '',
      onlyHits: params().get('treffers') === 'ja',
    }
  }

  const chosenLink = () => linkOf(params().get('koppeling'))?.id ?? null

  /** Changes the URL and draws again, only the log when only its filter changed; a default writes nothing. */
  function change(values, { logOnly = false } = {}) {
    const next = new URLSearchParams(params())
    for (const [key, value] of Object.entries(values)) {
      if (value === null || value === '' || value === false) next.delete(key)
      else next.set(key, value === true ? 'ja' : value)
    }
    write(next)
    if (logOnly) drawLog()
    else draw()
  }

  /** One day: the period goes, and today is never written. */
  const goToDay = (day) => change({ dag: day === TODAY ? null : day, periode: null })
  const stepDay = (days) => {
    const day = shift(windowOf().to, days)
    if (day >= FIRST_DAY && day <= TODAY) goToDay(day)
  }

  /* The day or the period ----------------------------------------------------------------- */

  const stepper = $('links-day')
  Object.assign(stepper, { min: FIRST_DAY, max: TODAY, today: TODAY })
  stepper.addEventListener('lintje-date-change', (event) => goToDay(event.detail.value))

  const range = $('links-period')
  Object.assign(range, { today: localDate(TODAY), maxDate: localDate(TODAY) })
  range.addEventListener('lintje-change', (event) => {
    const from = fromPicker(event.detail.value.from)
    const to = fromPicker(event.detail.value.to)
    if (from && to) change({ periode: `${from}..${to}`, dag: null })
    else change({ periode: null })
  })

  /* The states, explained ------------------------------------------------------------------ */

  const legend = $('links-legend')
  const legendButton = $('links-legend-button')
  legend.anchor = legendButton
  legendButton.addEventListener('click', () => {
    legend.open = !legend.open
    legendButton.expanded = legend.open
  })
  legend.addEventListener('lintje-close', () => {
    legend.open = false
    legendButton.expanded = false
  })
  $('links-legend-states').replaceChildren(
    ...Object.values(STATES).map((state) => {
      const dot = document.createElement('lintje-status-dot')
      Object.assign(dot, { tone: state.tone, label: state.label })
      return dot
    }),
  )

  /* Shortcuts ------------------------------------------------------------------------------- */

  const showShortcuts = shortcutOverview($('shortcuts'))
  $('links-shortcuts').addEventListener('click', () => showShortcuts())
  registerShortcut({ keys: '[', description: 'Een dag terug', handler: () => stepDay(-1) })
  registerShortcut({ keys: ']', description: 'Een dag verder', handler: () => stepDay(1) })
  registerShortcut({ keys: 't', description: 'Naar vandaag', handler: () => goToDay(TODAY) })

  /* The dependencies ------------------------------------------------------------------------ */

  const graph = $('links-graph')
  graph.addEventListener('lintje-node-select', (event) => change({ koppeling: event.detail.id }))

  /* The order ------------------------------------------------------------------------------- */

  const list = $('links-order')
  // One body per link, made once: its parts are set again on every draw.
  const bodies = new Map(
    LINKS.map((link) => {
      const body = document.createElement('div')
      body.slot = `koppeling-${link.id}`
      body.className = 'link-body'
      body.innerHTML = `<div class="link-body__state"></div>
        <lintje-description-list></lintje-description-list>
        <lintje-button variant="secondary" size="compact">Log tonen</lintje-button>`
      body.querySelector('lintje-button').addEventListener('click', () => {
        change({ koppeling: link.id })
        $('links-log').scrollIntoView({ block: 'start' })
      })
      list.append(body)
      return [link.id, body]
    }),
  )
  list.addEventListener('lintje-change', (event) => {
    order = event.detail.value
    draw()
  })

  /* The log --------------------------------------------------------------------------------- */

  const log = $('links-log')
  log.addEventListener('lintje-log-filter-change', (event) => {
    const { level, search, onlyHits } = event.detail
    change({ niveau: level === 'all' ? null : level, zoek: search, treffers: onlyHits }, { logOnly: true })
  })
  log.addEventListener('lintje-log-select', (event) => {
    chosenLine = event.detail.id
    drawLog()
  })
  log.addEventListener('lintje-log-action', (event) => {
    if (event.detail.value === 'alle') change({ koppeling: null })
  })

  /* Drawing --------------------------------------------------------------------------------- */

  /** A link's state in the span: its run on the last day, and how often it failed before. */
  function stateOf(link, span) {
    const run = runOf(link, span.to) ?? { state: 'unknown', records: null }
    const failed = daysOf(span).filter((day) => runOf(link, day)?.state === 'failed').length
    return { run, failed }
  }

  /** The line in a link's body: the spinner while it runs, else the delivery as a dot. */
  function drawState(holder, link, run) {
    // The same spinner and dot stay in place: a spinner put back starts its turn again.
    const kind = run.state === 'running' ? 'lintje-spinner' : 'lintje-status-dot'
    const shown = holder.firstElementChild?.localName === kind ? holder.firstElementChild : document.createElement(kind)
    if (shown.parentNode !== holder) holder.replaceChildren(shown)
    if (run.state === 'running') {
      shown.label = `Bezig: batch ${run.step} van ${run.steps}`
      return
    }
    // The product's data: up to date, still yesterday's, or missing after a failure.
    const delivery = {
      done: ['complete', 'Gegevens bijgewerkt'],
      warning: ['complete', 'Gegevens bijgewerkt, met meldingen'],
      none: ['complete', 'Gegevens van de laatste maandag'],
      waiting: ['delayed', 'Nog de gegevens van gisteren'],
      failed: ['outage', 'Niet bijgewerkt'],
      skipped: ['outage', 'Niet bijgewerkt'],
      unknown: ['subtle', 'Niet bewaard'],
    }[run.state]
    Object.assign(shown, { tone: delivery[0], label: delivery[1] })
  }

  const whenText = (span) => (span.period ? `${dayText(span.from)} tot en met ${dayText(span.to)}` : dayText(span.to))

  function draw() {
    const span = windowOf()
    const focus = chosenLink()

    stepper.value = span.to
    range.range = span.period ? { from: toPicker(span.from), to: toPicker(span.to) } : { from: null, to: null }
    range.bold = span.period

    const states = new Map(LINKS.map((link) => [link.id, stateOf(link, span)]))

    graph.data = {
      title: 'Afhankelijkheden',
      subtitle: span.period ? `Stand op ${dayText(span.to)}` : whenText(span),
      types: KINDS,
      nodes: LINKS.map((link) => {
        const state = STATES[states.get(link.id).run.state]
        return { id: link.id, label: link.title, type: link.kind, status: { label: state.label.toLowerCase(), tone: state.tone } }
      }),
      // A line carries what the link before it wrote; a night it wrote nothing has no figure.
      edges: LINKS.flatMap((link) =>
        link.after.map((id) => {
          const records = states.get(id).run.records
          return { from: id, to: link.id, ...(records === null ? {} : { value: records, unit: 'records' }) }
        }),
      ),
      layout: 'layered-right',
      lines: 'orthogonal',
      selected: focus,
      height: 420,
      description:
        'Vier koppelingen lezen bronnen in; de bewerkingen en leveringen wachten op de koppelingen waar hun pijl vandaan komt. De dikte van een lijn is het aantal records dat de vorige koppeling schreef.',
      footnote: 'Kies een koppeling om alleen haar log te zien.',
    }

    list.items = order.map((id) => {
      const link = linkOf(id)
      const { run, failed } = states.get(id)
      const state = STATES[run.state]
      const body = bodies.get(id)
      drawState(body.querySelector('.link-body__state'), link, run)
      body.querySelector('lintje-description-list').items = [
        { label: 'Van', value: link.from },
        { label: 'Naar', value: link.to },
        { label: 'Start', value: link.weekly ? `Maandag ${link.start}` : `Elke nacht ${link.start}` },
        { label: 'Wacht op', value: link.after.map((other) => linkOf(other).title).join(', ') || 'Niets' },
        // A run that wrote nothing has no count, never a nought: the list draws what is missing.
        { label: 'Records', value: run.records === null ? null : run.records.toLocaleString('nl-NL') },
        ...(span.period ? [{ label: 'Mislukt in de periode', value: failed ? `${failed} keer` : 'Geen keer' }] : []),
      ]
      return {
        id,
        label: link.title,
        sub: `${KINDS.find((kind) => kind.key === link.kind).label} · ${link.weekly ? 'maandag' : 'elke nacht'} ${link.start}`,
        status: { label: state.label, tone: state.tone },
        content: body.slot,
        // The run in progress opens, so its spinner shows without a click.
        open: run.state === 'running',
      }
    })

    drawLog()
  }

  function drawLog() {
    const span = windowOf()
    const filter = filterOf()
    const focus = chosenLink()
    const entries = daysOf(span)
      .flatMap((day) => LINKS.flatMap((link) => (focus && link.id !== focus ? [] : linesOf(link, day, span.period))))
      .sort((a, b) => a.at.localeCompare(b.at))
    const term = filter.search.trim().toLocaleLowerCase('nl')
    const shown = entries.filter(
      (entry) =>
        (filter.level === 'all' || entry.level === filter.level) &&
        (!filter.onlyHits || !term || entry.message.toLocaleLowerCase('nl').includes(term)),
    )
    const counts = { all: entries.length, ...Object.fromEntries(LEVELS.map((level) => [level, entries.filter((entry) => entry.level === level).length])) }
    const running = !span.period && span.to === TODAY && (!focus || focus === RUNNING)
    log.data = {
      title: focus ? `Log van ${linkOf(focus).title}` : 'Log van alle koppelingen',
      subtitle: whenText(span),
      entries: shown,
      counts,
      filter,
      live: running,
      selected: shown.some((entry) => entry.id === chosenLine) ? chosenLine : null,
      actions: focus ? [{ value: 'alle', label: 'Alle koppelingen tonen' }] : [],
      ...(entries.length ? {} : { state: 'empty', message: emptyText(span, focus) }),
    }
  }

  /** Why the log is empty: nothing kept that long ago, or nothing written. */
  function emptyText(span, focus) {
    if (span.to < FIRST_DAY) return `De log gaat terug tot ${dayText(FIRST_DAY)}; van eerder is niets bewaard.`
    const when = span.period ? 'In deze periode' : 'Op deze dag'
    return focus ? `${when} schreef deze koppeling niets.` : `${when} schreven de koppelingen niets.`
  }

  // A batch every few seconds, never the last: tonight's run stays busy while the page is open.
  // Only its spinner and the log change; the diagram and the order are left as the reader has them.
  setInterval(() => {
    if (progress >= STEPS - 1) return
    progress += 1
    if (windowOf().to !== TODAY) return
    drawState(bodies.get(RUNNING).querySelector('.link-body__state'), linkOf(RUNNING), runOf(linkOf(RUNNING), TODAY))
    drawLog()
  }, 6000)

  draw()
  return draw
}
