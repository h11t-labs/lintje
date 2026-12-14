/**
 * Rijksloket — the page's half of a public website: a citizen makes an appointment at a counter.
 * It sets `data` on the tags and answers their events. The views are chosen by the URL: the start
 * page (also in English), the appointment in four steps, the confirmation and the page that does
 * not exist. The counters, times and answers are fictional; nothing is sent anywhere.
 */
import { focusOn } from '../_shared/page.js'
import { applyStyle, carry, emblem, modeOf, searchWith, shellSettingsOf, themeOf } from '../_shared/settings.js'

let params = new URLSearchParams(location.search)
const root = document.documentElement
function applySettings() {
  root.dataset.mode = modeOf(location.search)
  root.dataset.theme = themeOf(location.search)
  applyStyle()
}
applySettings()

const lintje = await import('../../dist-elements/lintje.js')
lintje.setIconSource({ base: '../../dist-icons/' })

const $ = (id) => document.getElementById(id)

/** A link on this site: the reader's settings travel along. */
const here = (query) => carry(`${location.pathname}${query ? `?${query}` : ''}`)

/* What the site offers ------------------------------------------------------------------------ */

const TOPICS = [
  { value: 'document', label: 'Een document ophalen', minutes: 10 },
  { value: 'aanvraag', label: 'Vragen over een aanvraag die loopt', minutes: 15 },
  { value: 'formulier', label: 'Hulp bij het invullen van een formulier', minutes: 20 },
  { value: 'gegevens', label: 'Een wijziging in je gegevens doorgeven', minutes: 10 },
]

const COUNTERS = [
  { value: 'den-haag', label: 'Den Haag, Plein 1' },
  { value: 'utrecht', label: 'Utrecht, Stationsplein 10' },
  { value: 'zwolle', label: 'Zwolle, Spoorlaan 5' },
  { value: 'groningen', label: 'Groningen, Grote Markt 3' },
]

// The weeks a reader can book in: fixed dates, so the example looks the same on every day.
const WEEKS = ['2027-01-11', '2027-01-18', '2027-01-25']
const TIMES = ['09:00', '09:30', '10:00', '10:30', '11:00', '13:30', '14:00', '14:30', '15:00']
// A day the counters are closed: it shows "Geen tijden".
const CLOSED = '2027-01-20'

const addDays = (iso, count) => {
  const day = new Date(`${iso}T12:00:00Z`)
  day.setUTCDate(day.getUTCDate() + count)
  return day.toISOString().slice(0, 10)
}

/** A week's five working days at one counter; which times are taken differs per counter. */
function daysOf(week, counter) {
  const seed = Math.max(0, COUNTERS.findIndex((item) => item.value === counter))
  return [0, 1, 2, 3, 4].map((offset) => {
    const date = addDays(week, offset)
    const slots =
      date === CLOSED
        ? []
        : TIMES.map((time, index) => ({
            value: `${date}T${time}`,
            label: time,
            full: (WEEKS.indexOf(week) * 5 + offset + index + seed) % 4 === 0,
          }))
    return { date, slots }
  })
}

const longDay = (iso) =>
  new Date(`${iso}T12:00:00`).toLocaleDateString('nl-NL', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
const shortDay = (iso) => new Date(`${iso}T12:00:00`).toLocaleDateString('nl-NL', { day: 'numeric', month: 'long' })
const withoutYear = (iso) => longDay(iso).replace(/ \d{4}$/, '')
const labelOf = (options, value) => options.find((option) => option.value === value)?.label

/* Which page ---------------------------------------------------------------------------------- */

const STEPS = ['Onderwerp', 'Loket en tijd', 'Je gegevens', 'Controleren']
const LANGUAGES = ['nl', 'en']
const PAGES = ['start', 'afspraak', 'bevestiging', 'geannuleerd']

const language = () => params.get('taal') ?? 'nl'
const page = () => params.get('pagina') ?? 'start'
const step = () => Number(params.get('stap') ?? 1)

/** The address leads nowhere: an unknown page, step or language, or English beyond the start page. */
function missing() {
  if (!LANGUAGES.includes(language()) || !PAGES.includes(page())) return true
  if (language() === 'en' && page() !== 'start') return true
  if (params.has('stap') && (page() !== 'afspraak' || ![1, 2, 3, 4].includes(step()))) return true
  return false
}

/** Moves to another view of this page without loading it again: the form keeps what was typed. */
function go(query, { replace = false, field = '' } = {}) {
  const href = here(query)
  history[replace ? 'replaceState' : 'pushState'](null, '', href)
  params = new URLSearchParams(location.search)
  render()
  // The view that held the focus may be gone: the keyboard and a screen reader start at the
  // content, or at the field a "Wijzigen" link names.
  const control = field ? form.querySelector(`[name="${field}"]`) : null
  requestAnimationFrame(() => {
    if (!control) return shell.focusContent()
    control.scrollIntoView({ block: 'center' })
    focusOn(control)
  })
}

/* Words in two languages ---------------------------------------------------------------------- */

const WORDS = {
  nl: {
    name: 'Rijksloket',
    start: 'Start',
    book: 'Afspraak maken',
    hero: {
      heading: 'Maak een afspraak aan het loket',
      intro:
        'Kom je iets ophalen, heb je een vraag over een aanvraag of wil je hulp bij een formulier? Maak een afspraak, dan sta je niet in de rij.',
      action: 'Afspraak maken',
    },
    tagline: 'Rijksloket — een voorbeeld van een publieke website met fictieve gegevens',
  },
  en: {
    name: 'Rijksloket',
    start: 'Home',
    book: 'Make an appointment',
    hero: {
      heading: 'Make an appointment at the counter',
      intro:
        'Collecting a document, a question about an application or help with a form? Make an appointment and skip the queue. The appointment form is in Dutch.',
      action: 'Make an appointment (in Dutch)',
    },
    tagline: 'Rijksloket — an example of a public website with fictional data',
  },
}

const words = () => WORDS[language()] ?? WORDS.nl

/* The shell, the language and the footer ------------------------------------------------------- */

const shell = $('shell')

function renderShell() {
  const settings = shellSettingsOf(location.search)
  const current = missing() ? '' : page()
  shell.data = {
    name: words().name,
    emblem: emblem(themeOf(location.search)),
    home: here(language() === 'en' ? 'taal=en' : ''),
    navigation: [
      { label: words().start, href: here(language() === 'en' ? 'taal=en' : ''), active: current === 'start' },
      { label: words().book, href: here('pagina=afspraak'), active: current === 'afspraak' || current === 'bevestiging' },
    ],
    view: settings.view,
  }
  const nav = $('language')
  nav.label = language() === 'en' ? 'Language' : 'Taal'
  nav.languages = [
    { code: 'nl', label: 'Nederlands', href: here('') },
    { code: 'en', label: 'English', href: here('taal=en') },
  ]
  nav.current = LANGUAGES.includes(language()) ? language() : 'nl'
}

function renderFooter() {
  const en = language() === 'en'
  $('footer').data = {
    tagline: words().tagline,
    columns: [
      {
        heading: en ? 'Appointments' : 'Afspraken',
        links: [
          { label: words().book, href: here('pagina=afspraak') },
          { label: en ? 'Opening hours' : 'Openingstijden', href: here(en ? 'taal=en' : '') },
        ],
      },
      {
        heading: en ? 'Help' : 'Hulp',
        links: [
          { label: en ? 'Frequently asked questions (Dutch)' : 'Veelgestelde vragen', href: `${here('')}#faq-title` },
          { label: 'Contact', href: 'mailto:loket@example.org' },
        ],
      },
    ],
    links: [
      { label: 'Privacy', href: '#privacy' },
      { label: en ? 'Accessibility' : 'Toegankelijkheid', href: '#toegankelijkheid' },
      { label: 'Cookies', href: '#cookies' },
    ],
  }
}

// The reader's settings stand in the URL; the page stays, its links carry the new settings.
shell.addEventListener('lintje-view-change', (event) => {
  params = new URLSearchParams(searchWith(params.toString(), event.detail))
  const query = params.toString()
  history.replaceState(null, '', `${location.pathname}${query ? `?${query}` : ''}`)
  applySettings()
  render()
})

// Every link to this page is a view of it; a link elsewhere is followed.
document.addEventListener('lintje-navigate', (event) => {
  event.preventDefault()
  const target = new URL(event.detail.href, location.href)
  const query = new URLSearchParams(target.search)
  // "Wijzigen" on the check points at a step and its field: in this page, or what was typed is gone.
  if (target.pathname === location.pathname && (!target.hash || query.get('pagina') === 'afspraak')) {
    for (const key of ['theme', 'mode', 'style', 'corner']) query.delete(key)
    go(query.toString(), { field: target.hash.slice(1) })
  } else location.href = target.href
})

addEventListener('popstate', () => {
  params = new URLSearchParams(location.search)
  applySettings()
  render()
})

/* The start page ------------------------------------------------------------------------------ */

const FAQ = [
  {
    question: 'Kan ik zonder afspraak langskomen?',
    answer:
      'Nee. Aan het loket helpen we alleen mensen met een afspraak. Zo hoef je niet te wachten en hebben we tijd voor je vraag.',
  },
  {
    question: 'Hoe verzet of annuleer ik mijn afspraak?',
    answer:
      'In de bevestiging die je per e-mail krijgt, staat een link. Daarmee verzet of annuleer je je afspraak tot een uur van tevoren.',
  },
  {
    question: 'Mag iemand anders voor mij komen?',
    answer:
      'Ja, met een machtiging die jij hebt ondertekend en een kopie van jouw identiteitsbewijs. Neem ook het eigen identiteitsbewijs van die persoon mee.',
  },
  {
    question: 'Kost een afspraak iets?',
    answer: 'Nee, een afspraak is gratis. Voor sommige documenten betaal je wel leges; dat kan aan het loket met je pinpas.',
  },
  {
    question: 'Is het loket toegankelijk met een rolstoel?',
    answer:
      'Ja, elk loket is gelijkvloers of met een lift bereikbaar. Heb je hulp nodig, zet dat dan bij je afspraak; dan staat er iemand voor je klaar.',
  },
]

function renderStart() {
  const en = language() === 'en'
  const hero = $('hero')
  hero.heading = words().hero.heading
  hero.intro = words().hero.intro
  hero.action = words().hero.action
  hero.href = here('pagina=afspraak')

  $('bring-title').textContent = en ? 'What to bring' : 'Wat neem je mee?'
  $('bring').html = en
    ? '<p>Bring a valid passport, identity card or driving licence. Collecting a document? Bring the letter you received too.</p><p>Come five minutes early. If you are more than ten minutes late, we may have to make a new appointment.</p>'
    : '<p>Neem een geldig paspoort, identiteitskaart of rijbewijs mee. Kom je een document ophalen? Neem dan ook de brief mee die je kreeg.</p><p>Kom vijf minuten van tevoren. Ben je meer dan tien minuten te laat, dan moeten we misschien een nieuwe afspraak maken.</p>'
  $('hours-tile').heading = en ? 'Opening hours' : 'Openingstijden'
  $('hours').items = [
    { label: en ? 'Monday to Friday' : 'Maandag tot en met vrijdag', value: en ? '9:00 to 16:00, by appointment' : '9.00 tot 16.00 uur, op afspraak' },
    { label: en ? 'Saturday and Sunday' : 'Zaterdag en zondag', value: en ? 'Closed' : 'Gesloten' },
  ]

  // The questions and answers are in Dutch only.
  $('faq-section').hidden = en
  const faq = $('faq')
  if (!faq.children.length) {
    faq.append(
      ...FAQ.map(({ question, answer }) => {
        const row = document.createElement('lintje-expander')
        row.heading = question
        const text = document.createElement('lintje-prose')
        text.text = answer
        row.append(text)
        return row
      }),
    )
  }
}

/* The appointment ------------------------------------------------------------------------------- */

const form = $('form')
$('closed-notice').data = {
  kind: 'info',
  title: `Op ${withoutYear(CLOSED)} zijn alle loketten dicht`,
  text: 'Die dag kun je geen afspraak maken. Kies een andere dag.',
}
const picker = form.querySelector('[name=tijd]')
form.querySelector('[name=onderwerp]').options = TOPICS
form.querySelector('[name=loket]').options = COUNTERS

let week = WEEKS[0]

const blank = (value) => value == null || (Array.isArray(value) ? value.length === 0 : String(value).trim() === '')

/** What each step asks; the page checks it before it moves on. */
function check(number, values) {
  const fields = {}
  if (number === 1 && blank(values.onderwerp)) fields.onderwerp = 'Kies waarvoor je komt'
  if (number === 2) {
    if (blank(values.loket)) fields.loket = 'Kies een loket'
    else if (blank(values.tijd)) fields.tijd = 'Kies een dag en een tijd die nog vrij is'
  }
  if (number === 3) {
    if (blank(values.naam)) fields.naam = 'Vul je naam in'
    if (blank(values.email)) fields.email = 'Vul je e-mailadres in'
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email)) fields.email = 'Vul een e-mailadres in zoals naam@voorbeeld.nl'
    if (!blank(values.telefoon) && !/^[+0-9 ()-]{10,}$/.test(values.telefoon)) {
      fields.telefoon = 'Vul een telefoonnummer in zoals 06 12345678, of laat het veld leeg'
    }
  }
  return fields
}

/** The first step that still misses something: a reader cannot skip ahead of it. */
function firstOpen(values) {
  for (const number of [1, 2, 3]) if (Object.keys(check(number, values)).length) return number
  return 4
}

/** The days of the week shown, at the chosen counter; the buttons stop at the first and last. */
function renderWeek(values = form.collect()) {
  $('when').hidden = blank(values.loket)
  picker.days = daysOf(week, values.loket)
  $('closed-notice').hidden = addDays(week, 4) < CLOSED || week > CLOSED
  const at = WEEKS.indexOf(week)
  $('week-label').textContent = `Week van ${shortDay(week)} tot en met ${shortDay(addDays(week, 4))}`
  $('week-back').disabled = at === 0
  $('week-on').disabled = at === WEEKS.length - 1
  const minutes = TOPICS.filter((topic) => values.onderwerp?.includes(topic.value)).reduce((sum, topic) => sum + topic.minutes, 0)
  picker.hint = minutes
    ? `Je afspraak duurt ongeveer ${minutes} minuten. Een tijd met "Vol" is al bezet.`
    : 'Een tijd met "Vol" is al bezet.'
}

// Not one of the icons the bundle carries: named once the icons know where to come from.
$('week-back').icon = 'functioneel-delta-naar-links'
$('week-back').addEventListener('click', () => {
  week = WEEKS[Math.max(0, WEEKS.indexOf(week) - 1)]
  renderWeek()
})
$('week-on').addEventListener('click', () => {
  week = WEEKS[Math.min(WEEKS.length - 1, WEEKS.indexOf(week) + 1)]
  renderWeek()
})

// The picker's choice is the form's; the counter changes which times are free.
picker.addEventListener('lintje-change', (event) => (picker.value = event.detail.value))
form.querySelector('[name=loket]').addEventListener('lintje-change', (event) => {
  form.forget('tijd')
  picker.value = ''
  // The form hears the choice after this listener: until then it still holds the counter before.
  renderWeek({ ...form.collect(), loket: event.detail.value })
})

$('back').addEventListener('click', () => {
  go(stepQuery(step() - 1))
})

form.addEventListener('lintje-submit', ({ detail }) => {
  const current = step()
  const fields = check(current, detail.values)
  if (Object.keys(fields).length) {
    form.errors = { fields }
    return
  }
  form.errors = undefined
  if (current < STEPS.length) {
    go(stepQuery(current + 1))
    return
  }
  form.busy = true
  setTimeout(() => {
    form.busy = false
    const moving = Boolean(booked?.moving)
    keep({ ...detail.values, number: moving ? booked.number : 'AF-2027-04812', state: moving ? 'moved' : 'made' })
    // A next appointment starts empty.
    form.values = empty()
    form.discardDraft()
    go('pagina=bevestiging', { replace: true })
  }, 900)
})

/** The address without a step starts a new appointment; moving one names its first step too. */
const stepQuery = (number) => `pagina=afspraak${number > 1 || booked?.moving ? `&stap=${number}` : ''}`

function renderBooking() {
  if (booked?.moving && !params.has('stap')) stopMoving()
  const values = form.collect()
  // A step ahead of what is filled in (a reload, a shared link) goes back to the first open one.
  const open = firstOpen(values)
  if (step() > open) {
    go(stepQuery(open), { replace: true })
    return
  }
  const current = step()
  const title = booked?.moving ? 'Afspraak verzetten' : 'Afspraak maken'
  $('page-header').data = { title }
  $('crumbs').items = booked?.moving
    ? [{ label: 'Start', href: here('') }, { label: 'Je afspraak', href: here('pagina=bevestiging') }, { label: title }]
    : [{ label: 'Start', href: here('') }, { label: title }]
  $('stepper').steps = STEPS.map((label, index) => {
    const number = index + 1
    if (number < current) return { label, href: here(`pagina=afspraak&stap=${number}`), state: 'done' }
    return { label, state: number === current ? 'current' : 'next' }
  })
  for (const part of form.querySelectorAll('[data-step]')) part.hidden = Number(part.dataset.step) !== current
  $('back').hidden = current === 1
  $('next').textContent = current === STEPS.length ? title : 'Volgende stap'
  if (current === 4) renderReview(values)
  if (current === 2) {
    // The week of the chosen time, else the first.
    const chosen = picker.value?.slice(0, 10)
    week = (chosen && WEEKS.findLast((start) => start <= chosen)) || week
    renderWeek()
  }
  document.title = `${title}, stap ${current} van ${STEPS.length}: ${STEPS[current - 1]} — Rijksloket`
}

/** The check before sending: every answer, with the way back to its field. */
function renderReview(values) {
  const change = (number, field) => ({ href: here(`pagina=afspraak&stap=${number}#${field}`) })
  const [date, time] = values.tijd.split('T')
  $('review').items = [
    { label: 'Waarvoor', value: values.onderwerp.map((value) => labelOf(TOPICS, value)).join(', '), action: change(1, 'onderwerp') },
    { label: 'Loket', value: labelOf(COUNTERS, values.loket), action: change(2, 'loket') },
    { label: 'Wanneer', value: `${longDay(date)}, ${time} uur`, action: change(2, 'tijd') },
    { label: 'Naam', value: values.naam, action: change(3, 'naam') },
    { label: 'E-mailadres', value: values.email, action: change(3, 'email') },
    { label: 'Telefoonnummer', value: blank(values.telefoon) ? 'Niet opgegeven' : values.telefoon, action: change(3, 'telefoon') },
  ]
}

/* The confirmation ------------------------------------------------------------------------------- */

const STORE = 'rijksloket-afspraak'

/**
 * The appointment made in this tab, with its `state` (made, moved, cancelled) and `moving` while
 * a new time is chosen. Nothing is sent anywhere: it lives in the tab, so a reload keeps it.
 */
let booked = stored()

/** What the tab kept; nothing when that is not an appointment. */
function stored() {
  try {
    const kept = JSON.parse(sessionStorage.getItem(STORE))
    return typeof kept?.tijd === 'string' && Array.isArray(kept.onderwerp) ? kept : null
  } catch {
    return null
  }
}

function keep(appointment) {
  booked = appointment
  sessionStorage.setItem(STORE, JSON.stringify(appointment))
}

const empty = () => ({ onderwerp: [], loket: '', tijd: '', naam: '', email: '', telefoon: '' })

/** The same subject, counter and details in the form; only the time is chosen again. */
function fillToMove() {
  const { onderwerp, loket, naam, email, telefoon } = booked
  form.values = { onderwerp, loket, tijd: '', naam, email, telefoon }
}

/** Left without choosing a new time: the appointment stays as it was. */
function stopMoving() {
  keep({ ...booked, moving: false })
  form.values = empty()
  form.discardDraft()
}

function renderDone() {
  if (booked.moving) stopMoving()
  const [date, time] = booked.tijd.split('T')
  const moved = booked.state === 'moved'
  $('page-header').data = { title: moved ? 'Je afspraak is verzet' : 'Je afspraak is gemaakt' }
  $('crumbs').items = [{ label: 'Start', href: here('') }, { label: 'Je afspraak' }]
  $('done-notice').data = {
    kind: 'ok',
    title: `${moved ? 'Verzet naar' : 'Tot'} ${longDay(date)} om ${time}`,
    text: `We hebben de bevestiging gestuurd naar ${booked.email}.`,
  }
  $('done-facts').items = [
    { label: 'Afspraaknummer', value: booked.number },
    { label: 'Wanneer', value: `${longDay(date)}, ${time} uur` },
    { label: 'Waar', value: labelOf(COUNTERS, booked.loket) },
    { label: 'Waarvoor', value: booked.onderwerp.map((value) => labelOf(TOPICS, value)).join(', ') },
    { label: 'Naam', value: booked.naam },
  ]
  const minutes = booked.onderwerp.reduce((sum, value) => sum + (TOPICS.find((topic) => topic.value === value)?.minutes ?? 0), 0)
  $('done-calendar').href = calendarFile(booked, minutes)
  $('done-calendar').download = 'afspraak-rijksloket.ics'
  $('done-code').value = booked.number
  $('done-code').caption = booked.number
  $('done-code').label = `QR-code met je afspraaknummer ${booked.number}`
  $('done-check-in').text = `Laat de code scannen bij de zuil in de hal, of noem je afspraaknummer bij de balie.`
  $('done-next').moments = [
    { when: 'Zojuist', title: moved ? 'Nieuwe tijd bevestigd' : 'Bevestiging verstuurd', text: `Naar ${booked.email}, met je afspraaknummer.` },
    { when: withoutYear(addDays(date, -1)), title: 'Herinnering per e-mail', text: 'Met het adres en wat je meeneemt.', planned: true },
    { when: withoutYear(date), title: `Je afspraak aan het loket, om ${time} uur`, text: `${labelOf(COUNTERS, booked.loket)}. Duurt ongeveer ${minutes} minuten.`, planned: true },
  ]
  $('done-home').href = here('')
  document.title = `${moved ? 'Je afspraak is verzet' : 'Je afspraak is gemaakt'} — Rijksloket`
}

$('done-move').addEventListener('click', () => {
  fillToMove()
  keep({ ...booked, moving: true })
  go('pagina=afspraak&stap=2')
})

const cancelDialog = $('cancel-dialog')

$('done-cancel').addEventListener('click', () => {
  const [date, time] = booked.tijd.split('T')
  $('cancel-text').textContent = `Je afspraak op ${longDay(date)} om ${time} uur vervalt. Dat kun je niet ongedaan maken.`
  cancelDialog.open = true
})
cancelDialog.addEventListener('lintje-close', () => (cancelDialog.open = false))
cancelDialog.querySelector('[data-keep]').addEventListener('click', () => (cancelDialog.open = false))
cancelDialog.querySelector('[data-cancel]').addEventListener('click', () => {
  cancelDialog.busy = true
  setTimeout(() => {
    cancelDialog.busy = false
    cancelDialog.open = false
    keep({ ...booked, state: 'cancelled' })
    go('pagina=geannuleerd', { replace: true })
  }, 600)
})

function renderCancelled() {
  const [date, time] = booked.tijd.split('T')
  $('page-header').data = { title: 'Je afspraak is geannuleerd' }
  $('crumbs').items = [{ label: 'Start', href: here('') }, { label: 'Afspraak geannuleerd' }]
  $('cancelled-notice').data = {
    kind: 'ok',
    title: `Je afspraak van ${withoutYear(date)} om ${time} is geannuleerd`,
    text: `We hebben een bevestiging gestuurd naar ${booked.email}. Wil je toch komen? Maak dan een nieuwe afspraak.`,
  }
  $('cancelled-again').href = here('pagina=afspraak')
  document.title = 'Je afspraak is geannuleerd — Rijksloket'
}

let calendarUrl = ''

/** The appointment as a calendar file, made in the page: a blob URL, nothing is sent. */
function calendarFile(appointment, minutes) {
  const [date, time] = appointment.tijd.split('T')
  const stamp = (iso, clock) => `${iso.replaceAll('-', '')}T${clock.replace(':', '')}00`
  const end = new Date(`${date}T${time}:00`)
  end.setMinutes(end.getMinutes() + minutes)
  const endClock = end.toTimeString().slice(0, 5)
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Rijksloket//Voorbeeld//NL',
    'BEGIN:VEVENT',
    `UID:${appointment.number}@rijksloket.example`,
    `DTSTAMP:${stamp(date, '00:00')}`,
    `DTSTART:${stamp(date, time)}`,
    `DTEND:${stamp(date, endClock)}`,
    `SUMMARY:Afspraak aan het loket (${appointment.number})`,
    `LOCATION:${labelOf(COUNTERS, appointment.loket).replaceAll(',', '\\,')}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ]
  const blob = new Blob([`${lines.join('\r\n')}\r\n`], { type: 'text/calendar' })
  if (calendarUrl) URL.revokeObjectURL(calendarUrl)
  calendarUrl = URL.createObjectURL(blob)
  return calendarUrl
}

/* The page that does not exist ------------------------------------------------------------------ */

function renderMissing() {
  const missingPage = $('missing')
  missingPage.heading = 'Deze pagina bestaat niet'
  missingPage.text = 'Het adres klopt niet, of de pagina is verplaatst. Controleer het adres, of ga verder via een van de pagina’s hieronder.'
  missingPage.links = [
    { label: 'De startpagina', href: here('') },
    { label: 'Een afspraak maken', href: here('pagina=afspraak') },
    { label: 'Veelgestelde vragen', href: `${here('')}#faq-title` },
  ]
  document.title = 'Pagina niet gevonden — Rijksloket'
}

/* The view the URL asks for --------------------------------------------------------------------- */

/** The view and step on screen: their errors go with them. */
let shown = ''

function render() {
  const lost = missing()
  // Without an appointment made in this tab, the confirmation is the form again.
  if (!lost && page() === 'bevestiging' && (!booked || booked.state === 'cancelled')) {
    go('pagina=afspraak', { replace: true })
    return
  }
  if (!lost && page() === 'geannuleerd' && booked?.state !== 'cancelled') {
    go('', { replace: true })
    return
  }
  const view = lost ? 'missing' : page()
  if (shown !== `${view} ${step()}`) form.errors = undefined
  shown = `${view} ${step()}`
  root.lang = !lost && language() === 'en' ? 'en' : 'nl'
  renderShell()
  renderFooter()
  $('hero').hidden = view !== 'start'
  $('page-header').hidden = view === 'start' || view === 'missing'
  $('start-view').hidden = view !== 'start'
  $('booking-view').hidden = view !== 'afspraak'
  $('done-view').hidden = view !== 'bevestiging'
  $('cancelled-view').hidden = view !== 'geannuleerd'
  $('missing-view').hidden = view !== 'missing'

  if (view === 'start') {
    renderStart()
    document.title = `${words().start} — Rijksloket`
  } else if (view === 'afspraak') renderBooking()
  else if (view === 'bevestiging') renderDone()
  else if (view === 'geannuleerd') renderCancelled()
  else renderMissing()
}

// A reload while moving the appointment starts from the appointment again.
if (booked?.moving) fillToMove()
render()

// The browser looked for the place an address names before the elements above it had their height.
const place = location.hash && page() === 'start' && $(location.hash.slice(1))
if (place) {
  await Promise.all([...document.querySelectorAll(':not(:defined)')].map((element) => customElements.whenDefined(element.localName)))
  requestAnimationFrame(() => place.scrollIntoView())
}
