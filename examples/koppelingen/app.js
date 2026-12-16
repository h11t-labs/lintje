/**
 * Koppelingenbeheer — the page's half of the application. It sets `data` on the tags and answers
 * their events, and plays the server: a run started again moves on with a timer. The night, the
 * open link and the log's filter live in the URL; a run started again lives in the page.
 */
import { handOff, toast } from '../_shared/page.js'
import { answerLogout, applyStyle, carry, emblem, modeOf, searchWith, shellSettingsOf, themeOf } from '../_shared/settings.js'
import { FIRST_NIGHT, LINKS, STATE, TODAY, linkOf, logOf, runOf, shift } from './data.js'

let params = new URLSearchParams(location.search)
const root = document.documentElement
// Mode, theme and style stand on <html> before the elements load; the elements follow a change.
function applySettings() {
  root.dataset.mode = modeOf(location.search)
  root.dataset.theme = themeOf(location.search)
  applyStyle()
}
applySettings()

// The host API and the categories this page draws from, not the whole bundle: the shortcut
// overview (`_shared/shortcuts.js`) shares the register of `core.js`.
const { registerShortcut, setIconSource } = await import('../../dist-elements/core.js')
await Promise.all(
  ['frame', 'layout', 'overlays', 'actions', 'content', 'feedback', 'tables', 'charts', 'inputs'].map((category) => import(`../../dist-elements/${category}.js`)),
)
setIconSource({ base: '../../dist-icons/' })
const { shortcutOverview } = await import('../_shared/shortcuts.js')

const $ = (id) => document.getElementById(id)
const number = (n) => (n === null ? null : n.toLocaleString('nl-NL'))
const pad = (n) => String(n).padStart(2, '0')

/* The URL ---------------------------------------------------------------------------------- */

const isNight = (text) => /^\d{4}-\d{2}-\d{2}$/.test(text ?? '') && shift(text, 0) === text && text >= FIRST_NIGHT && text <= TODAY
const nightOf = () => (isNight(params.get('nacht')) ? params.get('nacht') : TODAY)
const openLink = () => linkOf(params.get('koppeling')) ?? null
const LEVELS = ['error', 'warning', 'info', 'debug']
const logFilter = () => ({
  level: LEVELS.includes(params.get('niveau')) ? params.get('niveau') : 'all',
  search: params.get('zoek') ?? '',
  onlyHits: params.get('treffers') === 'ja',
})

/** Writes changed keys into the URL; a default writes nothing, so a link without the key follows it. */
function change(values) {
  for (const [key, value] of Object.entries(values)) {
    if (value === null || value === '' || value === false) params.delete(key)
    else params.set(key, value === true ? 'ja' : value)
  }
  const query = params.toString()
  history.replaceState(null, '', `${location.pathname}${query ? `?${query}` : ''}`)
}

/** Another night: the panel and the log's filter belong to the night that was. */
function goToNight(night) {
  if (!isNight(night)) return
  change({ nacht: night === TODAY ? null : night, koppeling: null, niveau: null, zoek: null, treffers: null })
  draw()
}

/* Runs started again: the page plays the server ------------------------------------------- */

// Per link of last night, the run started again: busy with its progress, then done.
const reruns = new Map()

/** A link's run on a night, with a run started again in its place. */
function runFor(link, night) {
  const again = night === TODAY ? reruns.get(link.id) : undefined
  const base = runOf(link, night)
  if (!again) return base.state === 'skipped' ? { ...base, reason: skippedReason(base) } : base
  const minutes = 8 * 60 + 40
  const start = `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`
  if (again.progress < 100) {
    return { ...base, start, state: 'busy', records: null, duration: null, progress: again.progress, reason: `Opnieuw gestart: ${again.progress}% verwerkt` }
  }
  return { ...base, start, state: 'done', records: link.normal, duration: 212, reason: undefined, again: true }
}

/** Why a run was skipped, as the link it waited for stands now. */
function skippedReason({ blockedBy, night }) {
  const { state } = runFor(blockedBy, night)
  if (state === 'busy') return `Overgeslagen: ${blockedBy.name} draait opnieuw`
  if (state === 'done') return `Overgeslagen: ${blockedBy.name} mislukte en is nu geslaagd`
  return `Overgeslagen: ${blockedBy.name} is niet geslaagd`
}

/**
 * Only last night's run starts again, an older night's data is long overwritten: a failed one, or a
 * skipped one once the link it waited for is done.
 */
const canStartAgain = (run, night) =>
  night === TODAY && (run.state === 'error' || (run.state === 'skipped' && runFor(run.blockedBy, night).state === 'done'))

function startAgain(link) {
  reruns.set(link.id, { progress: 0 })
  draw()
  toast(`${link.name} is opnieuw gestart.`)
  const step = setInterval(() => {
    const again = reruns.get(link.id)
    again.progress = Math.min(100, again.progress + 20)
    if (again.progress === 100) {
      clearInterval(step)
      toast(`${link.name} is geslaagd: ${number(link.normal)} records geschreven.`)
    }
    draw()
  }, 1500)
}

/* The shell -------------------------------------------------------------------------------- */

const shell = $('shell')
function renderShell() {
  shell.data = {
    name: 'Koppelingenbeheer',
    emblem: emblem(themeOf(location.search)),
    navigation: [{ label: 'Nachtelijke controle', href: carry(location.pathname), active: true }],
    view: shellSettingsOf(location.search).view,
    user: { name: 'J. de Vries', role: 'Beheerder dataplatform', initials: 'JV' },
    userMenu: [{ value: 'start', label: 'Lintje-startpagina' }],
  }
}
renderShell()
answerLogout(shell)
shell.addEventListener('lintje-view-change', (event) => {
  params = new URLSearchParams(searchWith(params.toString(), event.detail))
  const query = params.toString()
  history.replaceState(null, '', `${location.pathname}${query ? `?${query}` : ''}`)
  applySettings()
  renderShell()
})
shell.addEventListener('lintje-action', (event) => {
  if (event.detail.value === 'start') location.href = carry('../')
})
document.addEventListener('lintje-navigate', (event) => {
  event.preventDefault()
  location.href = event.detail.href
})

/* The night -------------------------------------------------------------------------------- */

const nightPicker = $('night')
Object.assign(nightPicker, { min: FIRST_NIGHT, max: TODAY, today: TODAY })
nightPicker.addEventListener('lintje-date-change', (event) => goToNight(event.detail.value))

/** "de nacht van 6 op 7 oktober": a night runs into the day it is named after. */
function nightText(night) {
  const date = (iso, month) => new Date(`${iso}T00:00:00`).toLocaleDateString('nl-NL', month ? { day: 'numeric', month: 'long' } : { day: 'numeric' })
  const before = shift(night, -1)
  const sameMonth = before.slice(5, 7) === night.slice(5, 7)
  return `de nacht van ${date(before, !sameMonth)} op ${date(night, true)}`
}

/* The list ---------------------------------------------------------------------------------- */

// What needs attention first: what broke, what it held up, what looks wrong, what runs late.
const ORDER = ['error', 'skipped', 'deviant', 'late', 'busy']

function draw() {
  const night = nightOf()
  const runs = LINKS.map((link) => runFor(link, night))
  const attention = runs.filter((run) => run.state !== 'done').sort((a, b) => ORDER.indexOf(a.state) - ORDER.indexOf(b.state))
  const fine = runs.filter((run) => run.state === 'done')
  const count = (...states) => runs.filter((run) => states.includes(run.state)).length
  const previous = night > FIRST_NIGHT ? LINKS.map((link) => runFor(link, shift(night, -1))) : null
  const before = (...states) => (previous ? `De nacht ervoor: ${previous.filter((run) => states.includes(run.state)).length}` : undefined)

  nightPicker.value = night
  const title = night === TODAY ? 'Vannacht' : `Nacht van ${new Date(`${night}T00:00:00`).toLocaleDateString('nl-NL', { day: 'numeric', month: 'long' })}`
  $('header').data = {
    title,
    description: attention.length
      ? `Wat de koppelingen deden in ${nightText(night)}. ${attention.length} van de ${runs.length} ${attention.length === 1 ? 'vraagt' : 'vragen'} aandacht; de rest draaide zoals gewoonlijk.`
      : `Wat de koppelingen deden in ${nightText(night)}. Elke koppeling draaide zoals gewoonlijk.`,
  }
  document.title = `${title} — Koppelingenbeheer`

  $('kpis').data = {
    columns: 4,
    kpis: [
      { label: 'Geslaagd', value: count('done'), suffix: `van ${runs.length}`, note: before('done') },
      { label: 'Mislukt of overgeslagen', value: count('error', 'skipped'), note: before('error', 'skipped') },
      { label: 'Afwijkend of te laat', value: count('deviant', 'late'), note: before('deviant', 'late') },
      { label: 'Nog bezig', value: count('busy') },
    ],
  }

  $('attention-list').items = attention.map((run) => ({
    id: run.link.id,
    title: run.link.name,
    sub: `${run.link.system} · ${run.reason}`,
    meta: run.start,
    status: { label: STATE[run.state].label, tone: STATE[run.state].tone },
    ...(run.state === 'busy' ? { progress: run.progress } : {}),
    ...(canStartAgain(run, night) ? { action: { label: 'Opnieuw starten', value: 'opnieuw' } } : {}),
  }))
  $('fine').heading = `Draaide zoals gewoonlijk (${fine.length})`
  $('fine-list').items = fine.map((run) => ({
    id: run.link.id,
    title: run.link.name,
    sub: run.again ? `${run.link.system} · opnieuw gestart` : run.link.system,
    meta: `${number(run.records)} records`,
  }))

  drawPanel(night)
}

for (const list of [$('attention-list'), $('fine-list')]) {
  list.addEventListener('lintje-row-click', (event) => {
    event.preventDefault()
    change({ koppeling: event.detail.id, niveau: null, zoek: null, treffers: null })
    drawPanel(nightOf())
  })
}
$('attention-list').addEventListener('lintje-row-action', (event) => {
  if (event.detail.action === 'opnieuw') startAgain(linkOf(event.detail.id))
})

/* The panel: one link's run ----------------------------------------------------------------- */

const drawer = $('drawer')
const log = $('log')
const rerun = $('rerun')

function drawPanel(night) {
  const link = openLink()
  drawer.open = Boolean(link)
  if (!link) return
  const run = runFor(link, night)
  const state = STATE[run.state]
  Object.assign(drawer, { heading: link.name, subtitle: `${link.system} · ${nightText(night)}` })

  // The run as it stands: a spinner while it runs, else a dot with the reason.
  const holder = $('state')
  const kind = run.state === 'busy' ? 'lintje-spinner' : 'lintje-status-dot'
  const shown = holder.firstElementChild?.localName === kind ? holder.firstElementChild : document.createElement(kind)
  if (shown.parentNode !== holder) holder.replaceChildren(shown)
  if (run.state === 'busy') shown.label = run.reason
  else Object.assign(shown, { tone: state.tone, label: run.reason ?? state.label })

  const difference = run.records === null ? null : Math.round((run.records / link.normal - 1) * 100)
  $('facts').items = [
    { label: 'Bron', value: link.system },
    { label: 'Toestand', value: state.label },
    { label: 'Start', value: run.start === link.start ? run.start : `${run.start} (gewoonlijk ${link.start})` },
    // A run that wrote nothing has no figure: the list draws what is missing, never a nought.
    { label: 'Duur', value: run.duration === null ? null : `${Math.floor(run.duration / 60)} min ${run.duration % 60} s` },
    { label: 'Records', value: number(run.records) },
    { label: 'Gewoonlijk', value: number(link.normal) },
    { label: 'Verschil', value: difference === null ? null : `${difference > 0 ? '+' : ''}${difference}%` },
    { label: 'Wacht op', value: link.after.map((id) => linkOf(id).name).join(', ') || 'Niets' },
  ]
  // In the panel only while it applies: without it the panel has no bar of actions.
  if (canStartAgain(run, night)) {
    if (!rerun.isConnected) drawer.append(rerun)
  } else {
    handOff(rerun, holder)
    rerun.remove()
  }
  drawLog(run)
}

function drawLog(run = runFor(openLink(), nightOf())) {
  const filter = logFilter()
  const all = logOf(run)
  const term = filter.search.trim().toLocaleLowerCase('nl')
  log.data = {
    title: 'Log',
    subtitle: run.state === 'busy' ? 'Komt nog binnen' : undefined,
    entries: all.filter(
      (line) =>
        (filter.level === 'all' || line.level === filter.level) &&
        (!filter.onlyHits || !term || line.message.toLocaleLowerCase('nl').includes(term)),
    ),
    counts: { all: all.length, ...Object.fromEntries(LEVELS.map((level) => [level, all.filter((line) => line.level === level).length])) },
    filter,
    live: run.state === 'busy',
  }
}

log.addEventListener('lintje-log-filter-change', (event) => {
  const { level, search, onlyHits } = event.detail
  change({ niveau: level === 'all' ? null : level, zoek: search, treffers: onlyHits })
  drawLog()
})
drawer.addEventListener('lintje-close', () => {
  change({ koppeling: null, niveau: null, zoek: null, treffers: null })
  drawer.open = false
})
rerun.addEventListener('click', () => {
  const link = openLink()
  if (link) startAgain(link)
})

/* Shortcuts ---------------------------------------------------------------------------------- */

const showShortcuts = shortcutOverview($('shortcuts'))
$('show-shortcuts').addEventListener('click', () => showShortcuts())
registerShortcut({ keys: '[', description: 'De nacht ervoor', handler: () => goToNight(shift(nightOf(), -1)) })
registerShortcut({ keys: ']', description: 'De nacht erna', handler: () => goToNight(shift(nightOf(), 1)) })
registerShortcut({ keys: 'v', description: 'Naar vannacht', handler: () => goToNight(TODAY) })

draw()

// Back and forward within the page: draw it from the URL they bring.
addEventListener('popstate', () => {
  params = new URLSearchParams(location.search)
  applySettings()
  renderShell()
  draw()
})
