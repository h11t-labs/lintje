/**
 * Zaakdossier — the page's half of the application. It sets `data` on the tags and answers their
 * events. One case, chosen by the URL; an unknown number is the page that says so. The folder
 * and the open document stand in the URL, so a colleague opens the same view. The case, the
 * people and the documents are fictional; the page plays the server.
 */
import { toast, handOff } from '../_shared/page.js'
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

/* The case ---------------------------------------------------------------------------------- */

const CASE = {
  number: 'SUB-2026-01482',
  title: 'Verduurzaming dorpshuis De Linde',
  applicant: 'Stichting Dorpshuis De Linde',
  scheme: 'Verduurzaming maatschappelijk vastgoed',
  amount: '€ 48.500',
  submitted: '3 oktober 2026',
  deadline: '12 december 2026',
}

const PEOPLE = {
  yilmaz: { name: 'S. Yilmaz', initials: 'SY', role: 'Behandelaar subsidies' },
  visser: { name: 'R. Visser', initials: 'RV', role: 'Teamleider subsidies' },
  degroot: { name: 'A. de Groot', initials: 'AG', role: 'Inspecteur' },
  jansen: { name: 'M. Jansen', initials: 'MJ', role: 'Juridisch adviseur' },
  bakker: { name: 'L. Bakker', initials: 'LB', role: 'Financieel controller' },
  smit: { name: 'K. Smit', initials: 'KS', role: 'Behandelaar subsidies' },
}
const ME = PEOPLE.yilmaz

const FOLDERS = [
  { id: 'aanvraag', label: 'Aanvraag' },
  { id: 'correspondentie', label: 'Correspondentie' },
  { id: 'aanvullingen', label: 'Aanvullingen', status: { label: 'Nieuw document', tone: 'attention' } },
  { id: 'inspectie', label: 'Inspectie' },
  { id: 'besluit', label: 'Besluit' },
]

// `lines` are the first lines of each page, drawn on the stand-in page images.
const KB = 1024
const DOCUMENTS = [
  { id: 'aanvraagformulier', folder: 'aanvraag', name: 'Aanvraagformulier.pdf', size: 412 * KB,
    lines: ['Aanvraagformulier subsidie', 'Gegevens van de aanvrager', 'Het project', 'Verklaring en ondertekening'] },
  { id: 'begroting', folder: 'aanvraag', name: 'Begroting.pdf', size: 186 * KB,
    lines: ['Begroting van het project', 'Toelichting op de kosten'] },
  { id: 'plattegrond', folder: 'aanvraag', name: 'Plattegrond dorpshuis.pdf', size: 1.8 * KB * KB,
    lines: ['Plattegrond begane grond'] },
  { id: 'ontvangstbevestiging', folder: 'correspondentie', name: 'Ontvangstbevestiging.pdf', size: 92 * KB,
    lines: ['Ontvangstbevestiging van uw aanvraag'] },
  { id: 'verzoek-aanvulling', folder: 'correspondentie', name: 'Verzoek om aanvulling.pdf', size: 104 * KB,
    lines: ['Verzoek om aanvulling', 'Wat wij nog van u nodig hebben'] },
  { id: 'offerte-isolatie', folder: 'aanvullingen', name: 'Offerte dakisolatie.pdf', size: 268 * KB,
    lines: ['Offerte dakisolatie', 'Specificatie en voorwaarden'] },
  { id: 'inspectierapport', folder: 'inspectie', name: 'Inspectierapport.pdf', size: 734 * KB,
    lines: ['Inspectierapport', 'Bevindingen per onderdeel', 'Foto-overzicht', 'Conclusie en advies'] },
]

/* Pages: the demo has no PDFs, so each page is an image drawn once in the browser ------------ */

const pageCache = new Map()

/** A document's page images, plain paper with its heading and grey lines for the text. */
function pagesOf(document_) {
  if (pageCache.has(document_.id)) return pageCache.get(document_.id)
  // Paper is white in both modes, as a printed page is: not a colour of the interface.
  const pages = document_.lines.map((heading, index) => {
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
    context.fillText(`${CASE.number} · ${CASE.applicant}`, 64, 124)
    context.fillStyle = '#b4b4b4'
    for (let row = 0; row < 26; row++) {
      const width = row % 6 === 5 ? 260 : 467 - (((row + index) * 37) % 90)
      context.fillRect(64, 176 + row * 22, width, 8)
    }
    context.fillStyle = '#696969'
    context.font = '12px sans-serif'
    context.fillText(`Pagina ${index + 1} van ${document_.lines.length}`, 64, 800)
    return canvas.toDataURL('image/png')
  })
  pageCache.set(document_.id, pages)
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

/* The shell --------------------------------------------------------------------------------- */

const shell = $('shell')
const number = params.get('zaak') ?? CASE.number
const found = number === CASE.number

function renderShell() {
  shell.data = {
    name: 'Subsidies',
    emblem: emblem(themeOf(location.search)),
    navigation: [{ label: 'Mijn zaken', href: here(''), active: true }],
    view: shellSettingsOf(location.search).view,
    user: { name: ME.name, role: ME.role, initials: ME.initials },
    userMenu: [{ value: 'start', label: 'Lintje-startpagina' }],
  }
  $('crumbs').items = [{ label: 'Mijn zaken', href: here('') }, { label: CASE.number }]
}
renderShell()
answerLogout(shell)

shell.addEventListener('lintje-view-change', (event) => {
  params = new URLSearchParams(searchWith(params.toString(), event.detail))
  writeUrl()
  applySettings()
  renderShell()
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

/* A case that does not exist ---------------------------------------------------------------- */

function renderNotFound() {
  // The error page carries its own heading; a page header above it would say it twice.
  $('case').hidden = true
  $('page-header').hidden = true
  Object.assign($('not-found'), {
    hidden: false,
    text: `Er is geen zaak met nummer “${number}”, of je mag hem niet inzien. Controleer het nummer in de link die je kreeg.`,
    links: [
      { label: 'Mijn zaken', href: here('') },
      { label: `Zaak ${CASE.number}`, href: here(`zaak=${CASE.number}`) },
    ],
  })
  document.title = 'Zaak niet gevonden — Subsidies'
}

/* The facts and the people ------------------------------------------------------------------- */

function renderFacts() {
  $('page-header').data = {
    title: CASE.title,
    description: `Subsidieaanvraag van ${CASE.applicant}.`,
  }
  Object.assign($('status'), { tone: 'busy', label: 'In behandeling' })
  $('facts').items = [
    { label: 'Status', slot: 'status' },
    { label: 'Zaaknummer', value: CASE.number },
    { label: 'Aanvrager', value: CASE.applicant },
    { label: 'Regeling', value: CASE.scheme },
    { label: 'Aangevraagd bedrag', value: CASE.amount },
    { label: 'Ingediend', value: CASE.submitted },
    { label: 'Besluit uiterlijk', value: CASE.deadline },
  ]
  $('handler').person = ME
  $('readers').people = [PEOPLE.visser, PEOPLE.degroot, PEOPLE.jansen, PEOPLE.bakker, PEOPLE.smit]
  $('readers').max = 4
  $('handling').items = [
    { label: 'Behandelaar', slot: 'handler' },
    { label: 'Meelezers', slot: 'readers' },
    { label: 'Team', value: 'Subsidies maatschappelijk vastgoed' },
  ]
  document.title = `${CASE.number} — Subsidies`
}

/* The case file: folders, their documents, one open in the window ----------------------------- */

const folderOf = () => (FOLDERS.some((folder) => folder.id === params.get('map')) ? params.get('map') : 'aanvraag')
const documentsIn = (folder) => DOCUMENTS.filter((item) => item.folder === folder)

function renderFile() {
  const folder = folderOf()
  Object.assign($('folders'), {
    selectedId: folder,
    nodes: FOLDERS.map((item) => ({
      id: item.id,
      label: `${item.label} (${documentsIn(item.id).length})`,
      icon: 'op-kantoor-map',
      status: item.status,
    })),
  })
  const documents = documentsIn(folder)
  $('documents').replaceChildren(
    ...documents.map((item) => {
      const row = document.createElement('li')
      row.className = 'file__item'
      const chip = document.createElement('lintje-attachment')
      chip.data = { id: item.id, name: item.name, size: item.size, type: 'application/pdf', state: 'done' }
      row.append(chip)
      return row
    }),
  )
  $('documents').hidden = !documents.length
  $('documents').setAttribute('aria-label', `Documenten in ${FOLDERS.find((item) => item.id === folder).label}`)
  Object.assign($('no-documents'), { hidden: Boolean(documents.length), text: 'In deze map staan nog geen documenten.' })
}

$('folders').addEventListener('lintje-change', (event) => {
  if (event.detail.value === 'aanvraag') params.delete('map')
  else params.set('map', event.detail.value)
  writeUrl()
  renderFile()
})

// A chip opens nothing itself: the page opens its document in the window.
document.addEventListener('lintje-file-open', (event) => openDocument(event.detail.id))

let opener = null

function openDocument(id) {
  const item = DOCUMENTS.find((entry) => entry.id === id)
  if (!item) return
  opener = document.activeElement
  params.set('document', id)
  writeUrl()
  const viewer = $('viewer')
  Object.assign(viewer, { name: item.name, pages: pagesOf(item), texts: item.lines.map((line, index) => `${item.name}, pagina ${index + 1}: ${line}.`), page: 1 })
  Object.assign($('viewer-window'), { heading: item.name, subtitle: `${CASE.number} · ${FOLDERS.find((folder) => folder.id === item.folder).label}`, open: true })
}

$('viewer-window').addEventListener('lintje-close', () => {
  $('viewer-window').open = false
  params.delete('document')
  writeUrl()
  opener?.focus?.()
})
$('viewer').addEventListener('lintje-download', () => toast('Downloaden kan niet in dit voorbeeld.', 'info'))

/* The inspection ----------------------------------------------------------------------------- */

const PHOTO = '../styleguide/media/afbeelding.svg'

function renderInspection() {
  $('photos').items = [
    { src: PHOTO, alt: 'De voorgevel van het dorpshuis met de nieuwe kozijnen', caption: 'Voorgevel' },
    { src: PHOTO, alt: 'De zolder onder het dak, nog zonder isolatie', caption: 'Zolder' },
    { src: PHOTO, alt: 'De cv-ketel in de technische ruimte', caption: 'Technische ruimte' },
    { src: PHOTO, alt: 'De grote zaal met enkel glas in de ramen', caption: 'Grote zaal' },
  ]
  Object.assign($('recording'), {
    src: silentRecording(),
    duration: 90,
    segments: [
      { start: 0, text: 'We beginnen bij de voorgevel. De kozijnen zijn vorig jaar vervangen.' },
      { start: 14, text: 'Op de zolder ligt nog geen isolatie; de offerte gaat over dit deel.' },
      { start: 32, text: 'De ketel in de technische ruimte is van 2009 en blijft voorlopig staan.' },
      { start: 51, text: 'In de grote zaal zit nog enkel glas. Dat valt buiten deze aanvraag.' },
      { start: 70, text: 'Conclusie: het dak past bij de regeling, het glas niet.' },
    ],
  })
}

/* The note, and a colleague who changed it meanwhile ------------------------------------------- */

const NOTE = '**Advies:** toekennen voor het dak, het glas valt buiten de regeling.\n\n- Offerte dakisolatie past binnen het maximum\n- Inspectie bevestigt de situatie'
const THEIRS = '**Advies:** toekennen voor het dak; het glas valt buiten de regeling.\n\n- Offerte dakisolatie past binnen het maximum\n- Inspectie bevestigt de situatie\n- Juridisch getoetst, geen bezwaar'

let savedNote = NOTE
// The colleague's change is waiting on the server until the reader saves once.
let theirsPending = true
const note = $('note')
note.value = NOTE
note.addEventListener('lintje-change', (event) => (note.value = event.detail.value))

function saveNote() {
  if (note.value === savedNote) return toast('De notitie is niet gewijzigd.', 'info')
  if (theirsPending) return showConflict()
  savedNote = note.value
  addMoment({ when: 'Vandaag, 24 november', at: '2026-11-24', title: 'wijzigde de notitie', who: ME })
  toast('Notitie opgeslagen.')
}
$('note-save').addEventListener('click', saveNote)

/** Made anew each time: the alert takes the focus when it appears. */
function showConflict() {
  const alert = document.createElement('lintje-conflict-alert')
  Object.assign(alert, {
    who: PEOPLE.jansen.name,
    when: '10:40',
    item: 'de notitie',
    changes: [{ label: 'Notitie', mine: note.value, theirs: THEIRS }],
  })
  const settle = (choice) => {
    alert.busy = choice
    // The server answers after a moment.
    setTimeout(() => {
      theirsPending = false
      if (choice === 'theirs') note.value = THEIRS
      savedNote = note.value
      handOff(alert, note)
      alert.remove()
      addMoment({ when: 'Vandaag, 24 november', at: '2026-11-24', title: choice === 'mine' ? 'overschreef de notitie van M. Jansen' : 'nam de notitie van M. Jansen over', who: ME })
      toast(choice === 'mine' ? 'Jouw notitie is opgeslagen.' : 'De notitie van M. Jansen staat er nu.')
    }, 800)
  }
  alert.addEventListener('lintje-conflict-keep-mine', () => settle('mine'))
  alert.addEventListener('lintje-conflict-take-theirs', () => settle('theirs'))
  $('conflict-place').replaceChildren(alert)
}

/* The log ------------------------------------------------------------------------------------ */

const attachmentChip = (id) => {
  const item = DOCUMENTS.find((entry) => entry.id === id)
  const chip = document.createElement('lintje-attachment')
  chip.slot = id
  chip.data = { id, name: item.name, size: item.size, type: 'application/pdf', state: 'done' }
  return chip
}

const MOMENTS = [
  { when: '3 oktober 2026', at: '2026-10-03', title: 'ontving de aanvraag via het subsidieportaal', who: 'Systeem', value: 'aanvraagformulier' },
  { when: '3 oktober 2026', at: '2026-10-03', title: 'verstuurde de ontvangstbevestiging', who: 'Systeem' },
  { when: '7 oktober 2026', at: '2026-10-07', title: 'wees de zaak toe aan S. Yilmaz', who: PEOPLE.visser },
  { when: '14 oktober 2026', at: '2026-10-14', label: 'Termijn opgeschort', title: 'vroeg om een offerte voor de dakisolatie', who: PEOPLE.yilmaz, value: 'verzoek-aanvulling' },
  { when: '28 oktober 2026', at: '2026-10-28', label: 'Termijn loopt weer', title: 'ontving de aanvulling van de aanvrager', who: 'Systeem', value: 'offerte-isolatie' },
  { when: '18 november 2026', at: '2026-11-18', title: 'inspecteerde het dorpshuis ter plaatse', who: PEOPLE.degroot, link: { label: 'Naar de inspectie', href: '#inspectie' } },
  { when: '21 november 2026', at: '2026-11-21', title: 'voegde het inspectierapport toe', who: PEOPLE.degroot, value: 'inspectierapport' },
  { when: `Uiterlijk ${CASE.deadline}`, at: '2026-12-12', title: 'Besluit op de aanvraag', planned: true },
]

function renderLog() {
  const log = $('log')
  log.replaceChildren(...MOMENTS.filter((moment) => moment.value).map((moment) => attachmentChip(moment.value)))
  Object.assign(log, { moments: [...MOMENTS], today: 'Vandaag, 24 november', todayAt: '2026-11-24' })
}

/** A new moment stands before the planned ones, as the last that happened. */
function addMoment(moment) {
  MOMENTS.splice(MOMENTS.findIndex((item) => item.planned), 0, moment)
  $('log').moments = [...MOMENTS]
}

/* The view the URL asks for -------------------------------------------------------------------- */

if (!found) renderNotFound()
else {
  renderFacts()
  renderFile()
  renderInspection()
  renderLog()
  if (params.get('document')) openDocument(params.get('document'))
  if (params.get('demo') === 'conflict') note.value = `${NOTE}\n- Gebeld met de aanvrager over de planning`
}
