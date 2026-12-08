/**
 * Zaakdossier — the page's half of the application. It sets `data` on the tags and answers their
 * events. Without a case in the URL it lists the reader's cases; with one it shows that case,
 * one part per tab; an unknown number is the page that says so. The tab, the folder and the open
 * document stand in the URL, so a colleague opens the same view. Everything is fictional; the
 * page plays the server.
 */
import { handOff, toast } from '../_shared/page.js'
import { answerLogout, applyStyle, carry, emblem, modeOf, searchWith, shellSettingsOf, themeOf } from '../_shared/settings.js'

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

/** A link on this page: the reader's settings travel along. */
const here = (query) => carry(`${location.pathname}${query ? `?${query}` : ''}`)

/* The people and the cases -------------------------------------------------------------------- */

const PEOPLE = {
  yilmaz: { name: 'S. Yilmaz', initials: 'SY', role: 'Behandelaar subsidies' },
  visser: { name: 'R. Visser', initials: 'RV', role: 'Teamleider subsidies' },
  degroot: { name: 'A. de Groot', initials: 'AG', role: 'Inspecteur' },
  jansen: { name: 'M. Jansen', initials: 'MJ', role: 'Juridisch adviseur' },
  bakker: { name: 'L. Bakker', initials: 'LB', role: 'Financieel controller' },
  smit: { name: 'K. Smit', initials: 'KS', role: 'Behandelaar subsidies' },
}
const ME = PEOPLE.yilmaz

// A status as the case page's dot and the list's badge both say it.
const STATUSES = {
  nieuw: { label: 'Nieuw', tone: 'info' },
  behandeling: { label: 'In behandeling', tone: 'busy' },
  aanvulling: { label: 'Aanvulling gevraagd', tone: 'warning' },
  besloten: { label: 'Besluit verstuurd', tone: 'success' },
}

const KB = 1024

/** A document in a case's file; `lines` are the headings of its pages, drawn on the stand-ins. */
const doc = (id, folder, name, size, added, by, lines) => ({ id, folder, name, size, added, by, lines })

/** The two documents every application starts with. */
const intake = (submitted) => [
  doc('aanvraagformulier', 'aanvraag', 'Aanvraagformulier.pdf', 398 * KB, submitted, null, ['Aanvraagformulier subsidie', 'Gegevens van de aanvrager', 'Het project']),
  doc('ontvangstbevestiging', 'correspondentie', 'Ontvangstbevestiging.pdf', 92 * KB, submitted, 'Systeem', ['Ontvangstbevestiging van uw aanvraag']),
]

// The applicant is no person: its name with a building in the circle.
const applicantOf = (item) => ({ name: item.applicant, icon: 'gebouwen-basis-kantoorgebouw' })

/** The first moments of every application: it came in and was confirmed. */
const arrival = (item, when, at) => [
  { when, at, title: 'diende de aanvraag in via het subsidieportaal', who: applicantOf(item), value: 'aanvraagformulier' },
  { when, at, title: 'verstuurde de ontvangstbevestiging', who: 'Systeem' },
]

const CASES = [
  {
    number: 'SUB-2026-01482',
    title: 'Verduurzaming dorpshuis De Linde',
    applicant: 'Stichting Dorpshuis De Linde',
    amount: '€ 48.500',
    submitted: '3 oktober 2026',
    deadline: '12 december 2026',
    status: 'behandeling',
    handler: ME,
    readers: [PEOPLE.visser, PEOPLE.degroot, PEOPLE.jansen, PEOPLE.bakker, PEOPLE.smit],
    documents: [
      ...intake('3 okt 2026'),
      doc('begroting', 'aanvraag', 'Begroting.pdf', 186 * KB, '3 okt 2026', null, ['Begroting van het project', 'Toelichting op de kosten']),
      doc('plattegrond', 'aanvraag', 'Plattegrond dorpshuis.pdf', 1.8 * KB * KB, '3 okt 2026', null, ['Plattegrond begane grond']),
      doc('verzoek-aanvulling', 'correspondentie', 'Verzoek om aanvulling.pdf', 104 * KB, '14 okt 2026', PEOPLE.yilmaz, ['Verzoek om aanvulling', 'Wat wij nog van u nodig hebben']),
      doc('offerte-isolatie', 'aanvullingen', 'Offerte dakisolatie.pdf', 268 * KB, '28 okt 2026', null, ['Offerte dakisolatie', 'Specificatie en voorwaarden']),
      doc('inspectierapport', 'inspectie', 'Inspectierapport.pdf', 734 * KB, '21 nov 2026', PEOPLE.degroot, ['Inspectierapport', 'Bevindingen per onderdeel', 'Foto-overzicht', 'Conclusie en advies']),
    ],
    unread: ['aanvullingen'],
    inspection: {
      when: '18 november 2026',
      place: 'Dorpsstraat 12, Voorbeeldstad',
      photos: [
        ['Voorgevel', 'De voorgevel van het dorpshuis met de nieuwe kozijnen'],
        ['Zolder', 'De zolder onder het dak, nog zonder isolatie'],
        ['Technische ruimte', 'De cv-ketel in de technische ruimte'],
        ['Grote zaal', 'De grote zaal met enkel glas in de ramen'],
      ],
      captions: [
        { start: 0, text: 'We beginnen bij de voorgevel. De kozijnen zijn vorig jaar vervangen.' },
        { start: 14, text: 'Op de zolder ligt nog geen isolatie; de offerte gaat over dit deel.' },
        { start: 32, text: 'De ketel in de technische ruimte is van 2009 en blijft voorlopig staan.' },
        { start: 51, text: 'In de grote zaal zit nog enkel glas. Dat valt buiten deze aanvraag.' },
        { start: 70, text: 'Conclusie: het dak past bij de regeling, het glas niet.' },
      ],
    },
    note: '**Advies:** toekennen voor het dak, het glas valt buiten de regeling.\n\n- Offerte dakisolatie past binnen het maximum\n- Inspectie bevestigt de situatie',
    // A colleague changed the note on the server; the reader's first save meets it.
    theirs: { who: PEOPLE.jansen, when: '10:40', note: '**Advies:** toekennen voor het dak; het glas valt buiten de regeling.\n\n- Offerte dakisolatie past binnen het maximum\n- Inspectie bevestigt de situatie\n- Juridisch getoetst, geen bezwaar' },
    moments: (item) => [
      ...arrival(item, '3 oktober 2026', '2026-10-03'),
      { when: '7 oktober 2026', at: '2026-10-07', title: 'wees de zaak toe aan S. Yilmaz', who: PEOPLE.visser },
      { when: '14 oktober 2026', at: '2026-10-14', title: 'vroeg om een offerte voor de dakisolatie', text: 'De beslistermijn staat stil tot de aanvulling binnen is.', who: PEOPLE.yilmaz, value: 'verzoek-aanvulling' },
      { when: '28 oktober 2026', at: '2026-10-28', title: 'stuurde de offerte voor de dakisolatie', text: 'De beslistermijn loopt weer.', who: applicantOf(item), value: 'offerte-isolatie' },
      { when: '18 november 2026', at: '2026-11-18', title: 'inspecteerde het dorpshuis ter plaatse', who: PEOPLE.degroot, link: { label: 'Naar de inspectie', href: caseHref(item, 'inspectie') } },
      { when: '21 november 2026', at: '2026-11-21', title: 'voegde het inspectierapport toe', who: PEOPLE.degroot, value: 'inspectierapport' },
    ],
  },
  {
    number: 'SUB-2026-01507',
    title: 'Zonnepanelen op sporthal Het Veld',
    applicant: 'Sportvereniging Het Veld',
    amount: '€ 31.200',
    submitted: '10 oktober 2026',
    deadline: '19 december 2026',
    status: 'aanvulling',
    handler: ME,
    readers: [PEOPLE.visser],
    documents: [
      ...intake('10 okt 2026'),
      doc('verzoek-aanvulling', 'correspondentie', 'Verzoek om aanvulling.pdf', 98 * KB, '20 nov 2026', PEOPLE.yilmaz, ['Verzoek om aanvulling']),
    ],
    moments: (item) => [
      ...arrival(item, '10 oktober 2026', '2026-10-10'),
      { when: '13 oktober 2026', at: '2026-10-13', title: 'wees de zaak toe aan S. Yilmaz', who: PEOPLE.visser },
      { when: '20 november 2026', at: '2026-11-20', title: 'vroeg om een constructieberekening van het dak', text: 'De beslistermijn staat stil tot de aanvulling binnen is.', who: PEOPLE.yilmaz, value: 'verzoek-aanvulling' },
    ],
  },
  {
    number: 'SUB-2026-01519',
    title: 'Warmtepomp voor de muziekschool',
    applicant: 'Stichting Muziekschool Voorbeeldstad',
    amount: '€ 22.750',
    submitted: '18 november 2026',
    deadline: '13 januari 2027',
    status: 'nieuw',
    handler: ME,
    readers: [],
    documents: intake('18 nov 2026'),
    moments: (item) => [
      ...arrival(item, '18 november 2026', '2026-11-18'),
      { when: '20 november 2026', at: '2026-11-20', title: 'wees de zaak toe aan S. Yilmaz', who: PEOPLE.visser },
    ],
  },
  {
    number: 'SUB-2026-01533',
    title: 'Ledverlichting in de bibliotheek',
    applicant: 'Openbare Bibliotheek Voorbeeldstad',
    amount: '€ 9.800',
    submitted: '21 november 2026',
    deadline: '16 januari 2027',
    status: 'nieuw',
    handler: null,
    readers: [],
    documents: intake('21 nov 2026'),
    moments: (item) => arrival(item, '21 november 2026', '2026-11-21'),
  },
  {
    number: 'SUB-2026-01390',
    title: 'Isolatie buurthuis De Brug',
    applicant: 'Stichting Buurthuis De Brug',
    amount: '€ 36.400',
    submitted: '2 september 2026',
    deadline: '11 november 2026',
    decided: '6 november 2026',
    status: 'besloten',
    handler: ME,
    readers: [PEOPLE.visser, PEOPLE.bakker],
    documents: [
      ...intake('2 sep 2026'),
      doc('besluit', 'besluit', 'Besluit tot toekenning.pdf', 156 * KB, '6 nov 2026', PEOPLE.yilmaz, ['Besluit op uw aanvraag', 'Voorwaarden en betaling']),
    ],
    moments: (item) => [
      ...arrival(item, '2 september 2026', '2026-09-02'),
      { when: '4 september 2026', at: '2026-09-04', title: 'wees de zaak toe aan S. Yilmaz', who: PEOPLE.visser },
      { when: '6 november 2026', at: '2026-11-06', title: 'verstuurde het besluit: toegekend', who: PEOPLE.yilmaz, value: 'besluit' },
    ],
  },
]

const SCHEME = 'Verduurzaming maatschappelijk vastgoed'
const TODAY = { label: 'Vandaag, 24 november', at: '2026-11-24' }

const FOLDERS = [
  { id: 'aanvraag', label: 'Aanvraag' },
  { id: 'correspondentie', label: 'Correspondentie' },
  { id: 'aanvullingen', label: 'Aanvullingen' },
  { id: 'inspectie', label: 'Inspectie' },
  { id: 'besluit', label: 'Besluit' },
]

/** A case's whole log: what happened, then the decision still to come. */
function momentsOf(item) {
  const happened = item.moments(item)
  if (item.decided) return happened
  return [...happened, { when: `Uiterlijk ${item.deadline}`, title: 'Besluit op de aanvraag', planned: true }]
}

/* Stand-ins: the demo has no PDFs, photos or recordings --------------------------------------- */

const pageCache = new Map()

/** A document's page images: plain paper with its heading and grey lines for the text. */
function pagesOf(item, entry) {
  const key = `${item.number}/${entry.id}`
  if (pageCache.has(key)) return pageCache.get(key)
  // Paper is white in both modes, as a printed page is: not a colour of the interface.
  const pages = entry.lines.map((heading, index) => {
    const canvas = document.createElement('canvas')
    canvas.width = 595
    canvas.height = 842
    const context = canvas.getContext('2d')
    context.fillStyle = '#ffffff'
    context.fillRect(0, 0, 595, 842)
    context.fillStyle = '#1a1a1a'
    context.font = 'bold 20px sans-serif'
    context.fillText(heading, 64, 96)
    context.font = '14px sans-serif'
    context.fillText(`${item.number} · ${item.applicant}`, 64, 124)
    context.fillStyle = '#b4b4b4'
    for (let row = 0; row < 26; row++) {
      const width = row % 6 === 5 ? 260 : 467 - (((row + index) * 37) % 90)
      context.fillRect(64, 176 + row * 22, width, 8)
    }
    context.fillStyle = '#696969'
    context.font = '12px sans-serif'
    context.fillText(`Pagina ${index + 1} van ${entry.lines.length}`, 64, 800)
    return canvas.toDataURL('image/png')
  })
  pageCache.set(key, pages)
  return pages
}

/** A silent recording of 90 seconds stands in for the video of the inspection. */
function silentRecording(seconds = 90) {
  const rate = 8000
  const samples = rate * seconds
  const buffer = new ArrayBuffer(44 + samples)
  const view = new DataView(buffer)
  const text = (offset, value) => [...value].forEach((char, index) => view.setUint8(offset + index, char.charCodeAt(0)))
  text(0, 'RIFF')
  view.setUint32(4, 36 + samples, true)
  text(8, 'WAVE')
  text(12, 'fmt ')
  view.setUint32(16, 16, true)
  view.setUint16(20, 1, true)
  view.setUint16(22, 1, true)
  view.setUint32(24, rate, true)
  view.setUint32(28, rate, true)
  view.setUint16(32, 1, true)
  view.setUint16(34, 8, true)
  text(36, 'data')
  view.setUint32(40, samples, true)
  new Uint8Array(buffer, 44).fill(128)
  return URL.createObjectURL(new Blob([buffer], { type: 'audio/wav' }))
}

const PHOTO = '../styleguide/media/afbeelding.svg'

/* What the URL asks for ------------------------------------------------------------------------- */

const number = params.get('zaak')
const current = CASES.find((item) => item.number === number)

/** The parts of a case, as tabs; the inspection only when there was one. */
function partsOf(item) {
  return [
    { value: 'overzicht', label: 'Overzicht' },
    { value: 'dossier', label: 'Dossier', count: item.documents.length },
    ...(item.inspection ? [{ value: 'inspectie', label: 'Inspectie' }] : []),
    { value: 'notitie', label: 'Notitie' },
    { value: 'logboek', label: 'Logboek' },
  ]
}
function caseHref(item, part = 'overzicht') {
  return here(`zaak=${item.number}${part === 'overzicht' ? '' : `&tab=${part}`}`)
}
const tab = current && partsOf(current).some((part) => part.value === params.get('tab')) ? params.get('tab') : 'overzicht'

/* The shell ------------------------------------------------------------------------------------- */

const shell = $('shell')

function renderShell() {
  shell.data = {
    name: 'Subsidies',
    emblem: emblem(themeOf(location.search)),
    navigation: [{ label: 'Mijn zaken', href: here(''), active: true }],
    view: shellSettingsOf(location.search).view,
    user: { name: ME.name, role: ME.role, initials: ME.initials },
    userMenu: [{ value: 'start', label: 'Lintje-startpagina' }],
  }
}
renderShell()
answerLogout(shell)

shell.addEventListener('lintje-view-change', (event) => {
  params = new URLSearchParams(searchWith(params.toString(), event.detail))
  writeUrl()
  applySettings()
  renderShell()
  relink()
})
shell.addEventListener('lintje-action', (event) => {
  if (event.target !== shell && event.target.localName !== 'lintje-user-menu') return
  if (event.detail.value === 'start') location.href = carry('../')
})

// Every link on the page comes here and is followed: there is no router to hand it to.
document.addEventListener('lintje-navigate', (event) => {
  event.preventDefault()
  location.href = event.detail.href
})

/** The view in the URL, without a reload. */
function writeUrl() {
  const query = params.toString()
  history.replaceState(null, '', `${location.pathname}${query ? `?${query}` : ''}`)
}

/* Mijn zaken ------------------------------------------------------------------------------------ */

const GROUPS = ['In behandeling bij jou', 'Nog niet toegewezen', 'Afgehandeld']

/** A case as a row: what it is, whose it is, where it stands and when it must be decided. */
function caseRow(item) {
  return {
    id: item.number,
    title: item.title,
    href: caseHref(item),
    sub: `${item.number} · ${item.applicant}`,
    meta: item.decided ? `Besloten ${item.decided}` : `Besluit uiterlijk ${item.deadline}`,
    person: item.handler,
    status: STATUSES[item.status],
    group: item.decided ? GROUPS[2] : item.handler ? GROUPS[0] : GROUPS[1],
  }
}

function renderCases() {
  $('page-header').data = { title: 'Mijn zaken', description: `Subsidieaanvragen van de regeling ${SCHEME}.` }
  $('cases').items = CASES.map(caseRow).sort((a, b) => GROUPS.indexOf(a.group) - GROUPS.indexOf(b.group))
  document.title = 'Mijn zaken — Subsidies'
}

$('cases').addEventListener('lintje-row-click', (event) => {
  event.preventDefault()
  if (event.detail.href) location.href = event.detail.href
})

/* A case that does not exist --------------------------------------------------------------------- */

function renderNotFound() {
  // The error page carries its own heading; a page header above it would say it twice.
  $('page-header').hidden = true
  Object.assign($('not-found'), {
    hidden: false,
    text: `Er is geen zaak met nummer “${number}”, of je mag hem niet inzien. Controleer het nummer in de link die je kreeg.`,
    links: [{ label: 'Mijn zaken', href: here('') }],
  })
  document.title = 'Zaak niet gevonden — Subsidies'
}

/* A case: the head and its tabs -------------------------------------------------------------------- */

function renderHead(item) {
  $('page-header').data = { title: item.title, description: `Subsidieaanvraag ${item.number} van ${item.applicant}.` }
  Object.assign($('crumbs'), { hidden: false, items: [{ label: 'Mijn zaken', href: here('') }, { label: item.number }] })
  Object.assign($('tabs'), {
    hidden: false,
    value: tab,
    tabs: partsOf(item).map((part) => ({ ...part, href: caseHref(item, part.value) })),
  })
  const part = partsOf(item).find((entry) => entry.value === tab)
  document.title = `${tab === 'overzicht' ? '' : `${part.label} · `}${item.number} — Subsidies`
}

/* Overzicht --------------------------------------------------------------------------------------- */

function renderOverview(item) {
  Object.assign($('status'), STATUSES[item.status])
  $('facts').items = [
    { label: 'Status', slot: 'status' },
    { label: 'Aanvrager', value: item.applicant },
    { label: 'Regeling', value: SCHEME },
    { label: 'Aangevraagd bedrag', value: item.amount },
    { label: 'Ingediend', value: item.submitted },
    item.decided ? { label: 'Besloten', value: item.decided } : { label: 'Besluit uiterlijk', value: item.deadline },
  ]
  $('handler').person = item.handler
  Object.assign($('readers'), { people: item.readers, max: 4 })
  $('handling').items = [
    { label: 'Behandelaar', slot: 'handler' },
    { label: 'Meelezers', slot: 'readers' },
    { label: 'Team', value: 'Subsidies maatschappelijk vastgoed' },
  ]
  // The last three that happened, and what is still to come.
  const all = momentsOf(item)
  drawTimeline($('recent'), item, [...all.filter((moment) => !moment.planned).slice(-3), ...all.filter((moment) => moment.planned)])
  $('to-log').href = caseHref(item, 'logboek')
}

/* Dossier: every document, under its folder unless sorted otherwise -------------------------------- */

const SORTS = [
  { value: 'map', label: 'Sorteren op map' },
  { value: 'datum', label: 'Sorteren op datum' },
  { value: 'naam', label: 'Sorteren op naam' },
]
const sortOf = () => (SORTS.some((sort) => sort.value === params.get('sorteer')) ? params.get('sorteer') : 'map')
const sizeText = (bytes) =>
  bytes >= KB * KB ? `${(bytes / KB / KB).toLocaleString('nl-NL', { maximumFractionDigits: 1 })} MB` : `${Math.round(bytes / KB)} kB`
const byText = (by) => (by ? `toegevoegd door ${by.name ?? by}` : 'van de aanvrager')
const countText = (count) => (count === 1 ? '1 document' : `${count} documenten`)
const MONTHS = ['jan', 'feb', 'mrt', 'apr', 'mei', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dec']
const dayOf = (text) => {
  const [day, month, year] = text.split(' ')
  return Number(year) * 10000 + (MONTHS.indexOf(month.slice(0, 3)) + 1) * 100 + Number(day)
}
// On a phone the row keeps its title: Downloaden moves into the row's menu.
const phone = matchMedia('(max-width: 767.98px)')

const EMPTY_FOLDER = {
  aanvraag: 'Nog geen documenten.',
  correspondentie: 'Nog geen brieven.',
  aanvullingen: 'Nog geen documenten. Een aanvulling van de aanvrager komt hier.',
  inspectie: 'Nog geen documenten. Het rapport komt hier na de inspectie.',
  besluit: 'Nog geen documenten. Het besluit komt hier als het verstuurd is.',
}

function documentRow(item, entry, group) {
  const download = { value: 'downloaden', label: 'Downloaden' }
  return {
    id: entry.id,
    title: entry.name,
    truncate: 'middle',
    icon: 'op-kantoor-document-met-lijnen',
    sub: `PDF · ${sizeText(entry.size)} · ${byText(entry.by)}`,
    meta: entry.added,
    status: item.unread?.includes(entry.folder) ? { label: 'Nieuw', tone: 'info' } : undefined,
    group,
    ...(phone.matches ? { actions: [{ value: 'openen', label: 'Openen' }, download] } : { action: download }),
  }
}

function renderFile(item) {
  const term = (params.get('zoek') ?? '').trim().toLowerCase()
  const sort = sortOf()
  const found = item.documents.filter((entry) => !term || entry.name.toLowerCase().includes(term))
  Object.assign($('search'), { value: params.get('zoek') ?? '' })
  Object.assign($('sort'), { options: SORTS, value: sort })
  $('count').textContent = term ? `${countText(found.length)} gevonden` : countText(found.length)

  let rows
  if (sort === 'map') {
    rows = FOLDERS.flatMap((folder) => {
      const inFolder = found.filter((entry) => entry.folder === folder.id)
      // While searching, a folder without hits stays out; otherwise an empty folder says why.
      if (term && inFolder.length === 0) return []
      const group = `${folder.label} · ${countText(inFolder.length)}`
      if (inFolder.length === 0) {
        return [{ id: `leeg-${folder.id}`, title: `${folder.label} is leeg`, text: EMPTY_FOLDER[folder.id], slot: `leeg-${folder.id}`, group }]
      }
      return inFolder.map((entry) => documentRow(item, entry, group))
    })
  } else {
    const order =
      sort === 'datum'
        ? (one, two) => dayOf(two.added) - dayOf(one.added)
        : (one, two) => one.name.localeCompare(two.name, 'nl')
    rows = [...found].sort(order).map((entry) => documentRow(item, entry))
  }
  $('documents').replaceChildren(
    ...rows
      .filter((row) => row.slot)
      .map((row) => Object.assign(document.createElement('p'), { slot: row.slot, className: 'empty-folder', textContent: row.text })),
  )
  Object.assign($('documents'), {
    emptyText: `Geen document gevonden met "${params.get('zoek') ?? ''}".`,
    items: rows,
  })
}

function setParam(name, value, fallback = '') {
  if (!value || value === fallback) params.delete(name)
  else params.set(name, value)
  writeUrl()
  renderFile(current)
}

$('search').addEventListener('lintje-change', (event) => setParam('zoek', event.detail.value.trim()))
$('sort').addEventListener('lintje-change', (event) => setParam('sorteer', event.detail.value, 'map'))
$('add').addEventListener('click', () => toast('Een document toevoegen kan niet in dit voorbeeld.', 'info'))
phone.addEventListener('change', () => current && tab === 'dossier' && renderFile(current))

$('documents').addEventListener('lintje-row-click', (event) => {
  event.preventDefault()
  openDocument(current, event.detail.id)
})
$('documents').addEventListener('lintje-row-action', (event) => {
  if (event.detail.action === 'openen') openDocument(current, event.detail.id)
  else toast('Downloaden kan niet in dit voorbeeld.', 'info')
})

// A chip in the log opens nothing itself: the page opens its document in the window.
document.addEventListener('lintje-file-open', (event) => openDocument(current, event.detail.id))

let opener = null

function openDocument(item, id) {
  const entry = item.documents.find((candidate) => candidate.id === id)
  if (!entry) return
  opener = document.activeElement
  params.set('document', id)
  writeUrl()
  Object.assign($('viewer'), {
    name: entry.name,
    pages: pagesOf(item, entry),
    texts: entry.lines.map((line, index) => `${entry.name}, pagina ${index + 1}: ${line}.`),
    page: 1,
  })
  const folder = FOLDERS.find((candidate) => candidate.id === entry.folder).label
  Object.assign($('viewer-window'), { heading: entry.name, subtitle: `${item.number} · ${folder}`, open: true })
}

$('viewer-window').addEventListener('lintje-close', () => {
  $('viewer-window').open = false
  params.delete('document')
  writeUrl()
  opener?.focus?.()
})
$('viewer').addEventListener('lintje-download', () => toast('Downloaden kan niet in dit voorbeeld.', 'info'))

/* Inspectie ---------------------------------------------------------------------------------------- */

/** On the inspection's tab the head says when and where it was. */
function describeInspection({ inspection }) {
  $('page-header').data = { ...$('page-header').data, description: `Inspectie ter plaatse op ${inspection.when}, ${inspection.place}.` }
}

function renderInspection(item) {
  const { inspection } = item
  describeInspection(item)
  $('photos').items = inspection.photos.map(([caption, alt]) => ({ src: PHOTO, alt, caption }))
  Object.assign($('recording'), {
    name: `Rondgang ${inspection.when}`,
    src: silentRecording(),
    duration: 90,
    segments: inspection.captions,
  })
}

/* Notitie, and a colleague who changed it meanwhile -------------------------------------------------- */

const note = $('note')
let savedNote = ''
let theirs = null

function renderNote(item) {
  savedNote = item.note ?? ''
  theirs = item.theirs ?? null
  note.value = params.get('demo') === 'conflict' ? `${savedNote}\n- Gebeld met de aanvrager over de planning` : savedNote
}
note.addEventListener('lintje-change', (event) => (note.value = event.detail.value))

$('note-save').addEventListener('click', () => {
  if (note.value === savedNote) return toast('De notitie is niet gewijzigd.', 'info')
  if (theirs) return showConflict()
  savedNote = note.value
  toast('Notitie opgeslagen.')
})

/** Made anew each time: the alert takes the focus when it appears. */
function showConflict() {
  const alert = document.createElement('lintje-conflict-alert')
  Object.assign(alert, {
    who: theirs.who.name,
    when: theirs.when,
    item: 'de notitie',
    changes: [{ label: 'Notitie', mine: note.value, theirs: theirs.note }],
  })
  const settle = (choice) => {
    alert.busy = choice
    // The server answers after a moment.
    setTimeout(() => {
      const who = theirs.who.name
      if (choice === 'theirs') note.value = theirs.note
      savedNote = note.value
      theirs = null
      handOff(alert, note)
      alert.remove()
      toast(choice === 'mine' ? 'Jouw notitie is opgeslagen.' : `De notitie van ${who} staat er nu.`)
    }, 800)
  }
  alert.addEventListener('lintje-conflict-keep-mine', () => settle('mine'))
  alert.addEventListener('lintje-conflict-take-theirs', () => settle('theirs'))
  $('conflict-place').replaceChildren(alert)
}

/* Logboek ------------------------------------------------------------------------------------------ */

/** A timeline with a chip under each moment that brought a document. */
function drawTimeline(timeline, item, moments) {
  timeline.replaceChildren(
    ...moments
      .filter((moment) => moment.value)
      .map((moment) => {
        const entry = item.documents.find((candidate) => candidate.id === moment.value)
        const chip = document.createElement('lintje-attachment')
        chip.slot = moment.value
        chip.data = { id: entry.id, name: entry.name, size: entry.size, type: 'application/pdf', state: 'done' }
        return chip
      }),
  )
  Object.assign(timeline, { moments, today: TODAY.label, todayAt: TODAY.at })
}

/* The page ------------------------------------------------------------------------------------------ */

const RENDER = {
  overzicht: renderOverview,
  dossier: renderFile,
  inspectie: renderInspection,
  notitie: renderNote,
  logboek: (item) => drawTimeline($('log'), item, momentsOf(item)),
}

// A head with a row of tabs sticks by that row: only a case's page has one.
if (!current) $('tabs').remove()

if (!number) {
  $('cases-view').hidden = false
  renderCases()
} else if (!current) {
  renderNotFound()
} else {
  renderHead(current)
  $(`${tab}-view`).hidden = false
  RENDER[tab](current)
  if (params.get('document')) openDocument(current, params.get('document'))
}

/** The links carry the reader's settings: draw them again after a change. */
function relink() {
  if (!number) renderCases()
  else if (!current) renderNotFound()
  else {
    renderHead(current)
    if (tab === 'inspectie') describeInspection(current)
    if (tab === 'overzicht') $('to-log').href = caseHref(current, 'logboek')
  }
}
