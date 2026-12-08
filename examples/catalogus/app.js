/**
 * Datacatalogus — the page's half of the application. It sets `data` on the tags and answers
 * their events. Five views on one page, chosen by the URL: the start page, the catalogue with
 * its filters, one product, the page about the platform and the links that fill it
 * (`koppelingen.js`). The products, owners and figures are fictional. The reader's favourites stand in localStorage, where a real application would ask
 * its server.
 */
import { handOff, holdsFocus } from '../_shared/page.js'
import { renderLinks } from './koppelingen.js'
import { THEMES, answerLogout, applyStyle, carry, emblem, modeOf, searchWith, shellSettingsOf, themeOf } from '../_shared/settings.js'

let params = new URLSearchParams(location.search)
const root = document.documentElement
// The application's own theme unless the reader picked one of Lintje's; the emblem follows.
const organisation = () => (params.has('theme') ? themeOf(location.search) : 'rijksoverheid')
// Mode and theme stand on <html> before the elements load; the elements follow a change.
function applySettings() {
  root.dataset.mode = modeOf(location.search)
  root.dataset.theme = params.has('theme') ? themeOf(location.search) : 'catalogus'
  applyStyle()
}
applySettings()

// The host API and the categories this page draws from, not the whole bundle: the shortcut
// overview (`_shared/shortcuts.js`) shares the register of `core.js`.
const { setIconSource } = await import('../../dist-elements/core.js')
await Promise.all(
  ['frame', 'layout', 'overlays', 'actions', 'content', 'feedback', 'inputs', 'filters', 'graph', 'tables', 'chat'].map(
    (category) => import(`../../dist-elements/${category}.js`),
  ),
)
setIconSource({ base: '../../dist-icons/' })

const $ = (id) => document.getElementById(id)

/** A link on this page: the reader's settings travel along. */
const here = (query) => carry(`${location.pathname}${query ? `?${query}` : ''}`)

/* The products --------------------------------------------------------------------------- */

const KINDS = {
  data: { label: 'Dataproduct', plural: 'Dataproducten', text: 'Gegevens om zelf mee te analyseren, met afspraken over het gebruik.' },
  ai: { label: 'AI-dienst', plural: 'AI-diensten', text: 'Diensten die tekst, spraak en documenten voor je verwerken.' },
  dashboard: { label: 'Dashboard', plural: 'Dashboards', text: 'Stuurinformatie per organisatieonderdeel, zoals voor vergunningverlening en toezicht.' },
}

// `access`: whether this reader may use it. Requests go by mail or the owner's own system.
// `updated` is an ISO date, `users` the number of people who use it, `topics` keys of TOPICS.
const PRODUCTS = [
  { id: 'vertalen', kind: 'ai', title: 'Vertalen', owner: 'Team AI-diensten', contact: 'M. Bakker', access: true, updated: '2026-10-01', users: 840, topics: ['taal', 'documenten'], popular: 3,
    words: 'vertalen vertaling vertaal taal talen engels document documenten',
    screens: [{ src: 'media/vertalen.jpg', alt: 'Het scherm Tekst vertalen', caption: 'Brontekst en vertaling naast elkaar, met wat je eerder vertaalde ernaast.' }],
    description: 'Vertaalt teksten en documenten tussen het Nederlands en andere talen, met behoud van opmaak.' },
  { id: 'transcriptie', kind: 'ai', title: 'Transcriptie', owner: 'Team AI-diensten', contact: 'M. Bakker', access: true, updated: '2026-09-28', users: 960, topics: ['taal'], popular: 1,
    words: 'audio spraak opname opnames omzetten uitschrijven transcriberen geluid gesprek overleg',
    screens: [{ src: 'media/transcriptie.jpg', alt: 'Het scherm van een opname met transcript', caption: 'Een opname met de sprekers, de speler en het transcript.' }],
    description: 'Zet opnames van overleggen en interviews om in tekst, met sprekers en tijdcodes.' },
  { id: 'samenvatten', kind: 'ai', title: 'Samenvatten', owner: 'Team AI-diensten', contact: 'M. Bakker', access: false, updated: '2026-09-22', users: 310, topics: ['taal', 'documenten'],
    words: 'samenvatten samenvatting kort korter lang document documenten',
    description: 'Maakt een samenvatting van lange documenten, met verwijzingen naar de bron.' },
  { id: 'documentherkenning', kind: 'ai', title: 'Documentherkenning', owner: 'Team AI-diensten', contact: 'S. Yilmaz', access: false, updated: '2026-09-15', users: 95, topics: ['documenten'],
    words: 'scan scannen ocr formulier formulieren uitlezen',
    description: 'Leest gescande documenten en formulieren uit naar doorzoekbare tekst.' },
  { id: 'vergunningen', kind: 'dashboard', title: 'Dashboard Vergunningen', owner: 'Dienst Vergunningen', contact: 'R. Visser', access: true, updated: '2026-10-05', users: 420, topics: ['toezicht'], popular: 2,
    screens: [
      { src: 'media/dashboard.jpg', alt: 'Het overzicht van het dashboard', caption: 'Het overzicht: kerncijfers en meldingen bovenaan.' },
      { src: 'media/dashboard-2.jpg', alt: 'Grafieken en de tabel per loket', caption: 'Het verloop per uur, de afwijzingen en de tabel per loket.' },
      { src: 'media/dashboard-3.jpg', alt: 'De kaart en de duiding van de analist', caption: 'De aanvragen uit het buitenland op de kaart en de duiding van de analist.' },
    ],
    description: 'Aanvragen, wachttijden en afwijzingen bij de loketten, per regio en loket.' },
  { id: 'toezicht', kind: 'dashboard', title: 'Dashboard Toezicht', owner: 'Directie Toezicht', contact: 'A. de Groot', access: false, updated: '2026-10-04', users: 180, topics: ['toezicht'], popular: 4,
    description: 'Stuurinformatie voor toezicht: inspecties, doorlooptijden en werkvoorraad.' },
  { id: 'bezetting', kind: 'dashboard', title: 'Personeelsbezetting', owner: 'Team HR-informatie', contact: 'L. Jansen', access: false, updated: '2026-10-02', users: 64, topics: ['personeel', 'organisatie'],
    description: 'Bezetting en openstaande vacatures per organisatieonderdeel, per maand.' },
  { id: 'organisatie', kind: 'data', title: 'Organisatiestructuur', owner: 'Team Dataplatform', contact: 'K. Smit', access: true, updated: '2026-10-06', users: 530, topics: ['organisatie'],
    refresh: 'Dagelijks', rows: '1.240', description: 'Actuele hiërarchie van organisatieonderdelen, met codes en geldigheid.' },
  { id: 'locaties', kind: 'data', title: 'Locaties en gebouwen', owner: 'Team Vastgoed', contact: 'P. Mulder', access: true, updated: '2026-09-30', users: 140, topics: ['vastgoed'],
    refresh: 'Wekelijks', rows: '3.815', description: 'Adressen, functies en gebruik van locaties en gebouwen.' },
  { id: 'inkoop', kind: 'data', title: 'Inkooptransacties', owner: 'Team Financiën', contact: 'E. de Boer', access: false, updated: '2026-10-03', users: 38, topics: ['financien'],
    refresh: 'Dagelijks', rows: null, description: 'Inkooporders en facturen, per leverancier en kostenplaats.' },
  { id: 'personeel', kind: 'data', title: 'Personeelsbestand (gepseudonimiseerd)', owner: 'Team HR-informatie', contact: 'L. Jansen', access: false, updated: '2026-10-01', users: 22, topics: ['personeel'],
    refresh: 'Maandelijks', rows: null, description: 'Medewerkers zonder direct herleidbare gegevens, voor analyse en onderzoek.' },
  { id: 'verzuim', kind: 'data', title: 'Verzuim', owner: 'Team HR-informatie', contact: 'L. Jansen', access: true, updated: '2026-09-29', users: 210, topics: ['personeel'],
    refresh: 'Maandelijks', rows: '9.600', description: 'Verzuim per organisatieonderdeel en periode, geaggregeerd.' },
]

// The topics a product is about; the catalogue filters on them.
const TOPICS = {
  documenten: 'Documenten',
  personeel: 'Personeel',
  taal: 'Taal',
  organisatie: 'Organisatie',
  toezicht: 'Toezicht',
  financien: 'Financiën',
  vastgoed: 'Vastgoed',
}

/** An ISO date as a reader reads it: "1 okt 2026". */
const dateText = (iso) => new Date(`${iso}T00:00:00`).toLocaleDateString('nl-NL', { day: 'numeric', month: 'short', year: 'numeric' })

const productHref = (product) => here(`product=${product.id}`)

/* Favourites: the reader's own, kept in this browser ------------------------------------- */

const FAVOURITES_KEY = 'lintje-catalogus-favorieten'

/** Storage can be refused (a private window, blocked site data); then there are none yet. */
function readFavourites() {
  try {
    const stored = JSON.parse(localStorage.getItem(FAVOURITES_KEY) ?? '[]')
    return new Set(Array.isArray(stored) ? stored.filter((id) => PRODUCTS.some((item) => item.id === id)) : [])
  } catch {
    return new Set()
  }
}

let favourites = readFavourites()
const isFavourite = (item) => favourites.has(item.id)

function setFavourite(id, on) {
  const next = new Set(favourites)
  if (on) next.add(id)
  else next.delete(id)
  favourites = next
  try {
    localStorage.setItem(FAVOURITES_KEY, JSON.stringify([...favourites]))
  } catch {
    // Kept for this page only; the reader still sees the change.
  }
  redraw()
}

// Every card's heart asks here; the cards keep nothing.
document.addEventListener('lintje-card-action', (event) => {
  if (event.detail.value === 'favoriet') setFavourite(event.detail.id, event.detail.pressed)
})
// Another tab of the catalogue changed them.
addEventListener('storage', (event) => {
  if (event.key !== FAVOURITES_KEY) return
  favourites = readFavourites()
  redraw()
})

/** A product as a card: the way in when the reader has access, the way to ask when not. */
function card(product) {
  const details = { label: 'Details', href: productHref(product), variant: 'link' }
  return {
    id: product.id,
    title: product.title,
    href: productHref(product),
    iconActions: [
      {
        value: 'favoriet',
        label: 'Favoriet',
        icon: 'functioneel-favoriet-outline',
        iconPressed: 'functioneel-favoriet',
        pressed: isFavourite(product),
      },
    ],
    meta: [KINDS[product.kind].label, product.owner],
    description: product.description,
    facts: product.refresh ? [{ label: 'Verversing', value: product.refresh }, { label: 'Rijen', value: product.rows }] : undefined,
    status: product.access
      ? { label: 'Je hebt toegang', tone: 'success' }
      : { label: 'Geen toegang', icon: 'gebruiksvoorwerpen-hangslot-dicht' },
    actions: product.access
      ? [{ label: 'Openen', href: `https://example.org/catalogus/${product.id}`, variant: 'primary', external: true }, details]
      : [{ label: 'Toegang aanvragen', href: `${productHref(product)}#toegang` }, details],
  }
}

/* The shell ------------------------------------------------------------------------------- */

const shell = $('shell')
const productId = params.get('product')
const product = PRODUCTS.find((item) => item.id === productId)
const PAGES = { catalogus: 'catalogue', over: 'about', koppelingen: 'links' }
const view = product ? 'product' : (PAGES[params.get('pagina')] ?? 'start')

// "Weergave" offers the application's own purple beside Lintje's themes.
const THEME_LABELS = { catalogus: 'Catalogus' }

function renderShell() {
  const settings = shellSettingsOf(location.search)
  shell.data = {
    name: 'Datacatalogus',
    emblem: emblem(organisation()),
    navigation: [
      { label: 'Start', href: here(''), active: view === 'start' },
      { label: 'Catalogus', href: here('pagina=catalogus'), active: view === 'catalogue' || view === 'product' },
      { label: 'Over het platform', href: here('pagina=over'), active: view === 'about' },
      { label: 'Koppelingen', href: here('pagina=koppelingen'), active: view === 'links' },
    ],
    view: {
      ...settings.view,
      themes: [{ value: 'catalogus', label: THEME_LABELS.catalogus }, ...settings.view.themes],
      theme: root.dataset.theme,
    },
    search: true,
    user: { name: 'J. de Vries', role: 'Analist', initials: 'JV' },
    userMenu: [{ value: 'start', label: 'Lintje-startpagina' }],
  }
}
renderShell()
answerLogout(shell)

// The reader's settings stand in the URL; the application's own theme is the default here, so it
// is never written. The page stays, and its links carry the new settings.
shell.addEventListener('lintje-view-change', (event) => {
  const { theme, ...rest } = event.detail
  params = new URLSearchParams(searchWith(params.toString(), rest))
  if (theme === 'catalogus') params.delete('theme')
  else if (theme && THEMES.includes(theme)) params.set('theme', theme)
  const query = params.toString()
  history.replaceState(null, '', `${location.pathname}${query ? `?${query}` : ''}`)
  applySettings()
  relink()
})

// Every link on the page comes here and is followed: there is no router to hand it to.
document.addEventListener('lintje-navigate', (event) => {
  event.preventDefault()
  location.href = event.detail.href
})

/* Search: one field over every product, behind the shell's button and "/" ----------------- */

const search = $('search')
const result = (item) => ({ id: item.id, label: item.title, meta: `${KINDS[item.kind].label} · ${item.owner}`, href: productHref(item) })
const RECENT = () => [{ label: 'Veel gebruikt', items: PRODUCTS.filter((item) => item.popular).map(result) }]

/** The results for a term; without one, the products used most. */
function searchFor(text) {
  const term = text.trim()
  if (!term) {
    search.groups = RECENT()
    return
  }
  const scored = PRODUCTS.map((item) => [item, score(item, term)]).filter(([, points]) => points > 0)
  scored.sort((a, b) => b[1] - a[1])
  search.groups = scored.length ? [{ label: 'Producten', items: scored.slice(0, 6).map(([item]) => result(item)) }] : []
}
search.groups = RECENT()
// The start page opens the way this one looks.
shell.addEventListener('lintje-action', (event) => {
  if (event.target !== shell && event.target.localName !== 'lintje-user-menu') return
  if (event.detail.value === 'start') location.href = carry('../')
})
shell.addEventListener('lintje-search-open', () => (search.open = true))
search.addEventListener('lintje-open', () => (search.open = true))
search.addEventListener('lintje-close', () => (search.open = false))
search.addEventListener('lintje-search', (event) => searchFor(event.detail.query))
search.addEventListener('lintje-action', (event) => {
  const item = PRODUCTS.find((entry) => entry.id === event.detail.value)
  if (item) location.href = productHref(item)
})

/* The question: the same words in the hero and in the shell's search ----------------------- */

// Words a question in plain language is made of, but that say nothing about a product.
const STOPWORDS = new Set(['welke', 'zijn', 'voor', 'naar', 'kan', 'ik', 'een', 'het', 'de', 'er', 'met', 'van', 'mijn', 'wat', 'hoe', 'mag', 'tekst', 'laten'])

/** How well a product answers the question: the number of its words the question names. */
function score(item, question) {
  const words = question.toLowerCase().match(/[a-zà-ÿ0-9-]+/g)?.filter((word) => word.length > 1 && !STOPWORDS.has(word)) ?? []
  const haystack = `${item.title} ${item.description} ${item.owner} ${KINDS[item.kind].plural} ${item.words ?? ''}`.toLowerCase()
  return words.filter((word) => haystack.includes(word)).length
}

/** The products that answer a question best; a question nothing answers has none. */
function answering(question, items = PRODUCTS) {
  const scored = items.map((item) => [item, score(item, question)])
  const best = Math.max(0, ...scored.map(([, points]) => points))
  return best ? scored.filter(([, points]) => points === best).map(([item]) => item) : []
}

/** A question is answered on the start page; the URL keeps it, so the answer can be shared. */
const ask = (text) => {
  if (text.trim()) location.href = here(`q=${encodeURIComponent(text.trim())}`)
}

/** The answer in words, made from the products found: what answers it, and whether you may use it. */
function answerText(found) {
  if (!found.length) {
    return 'Ik vond geen product dat bij je vraag past. Probeer het met andere woorden, of blader door de catalogus.'
  }
  if (found.length === 1) {
    const [item] = found
    const access = item.access
      ? 'Je hebt er toegang toe.'
      : `Je hebt er nog geen toegang toe; die vraag je aan bij de eigenaar, ${item.owner}.`
    return `Daarvoor is ${item.title}. ${item.description} ${access}`
  }
  const names = found.map((item) => item.title)
  const list = `${names.slice(0, -1).join(', ')} en ${names.at(-1)}`
  const open = found.filter((item) => item.access).length
  const access = open === found.length ? 'Je hebt overal toegang toe.' : open === 0 ? 'Je hebt er nog geen toegang toe.' : `Bij ${open} van de ${found.length} heb je toegang.`
  return `Er zijn ${found.length} producten die bij je vraag passen: ${list}. ${access}`
}

/** A product as a row of the answer: its kind and owner under it, its access beside it, and what
    the reader can do in the row's menu. */
function row(item) {
  const actions = item.access
    ? [{ value: 'openen', label: 'Openen', icon: 'functioneel-externe-link' }]
    : [{ value: 'aanvragen', label: 'Toegang aanvragen', icon: 'gebruiksvoorwerpen-hangslot-dicht' }]
  return {
    id: item.id,
    title: item.title,
    href: productHref(item),
    sub: `${KINDS[item.kind].label} · ${item.owner}`,
    meta: item.access ? 'Je hebt toegang' : 'Geen toegang',
    actions: [...actions, { value: 'details', label: 'Details', icon: 'functioneel-info' }],
  }
}

function renderAnswer(question) {
  const found = answering(question)
  const answer = $('answer')
  answer.hidden = false
  answer.heading = question
  $('answer-clear').href = here('')
  $('answer-text').text = answerText(found)
  $('answer-products').hidden = !found.length
  $('answer-products').items = found.slice(0, 5).map(row)
  const more = $('answer-more')
  more.href = found.length ? here(`pagina=catalogus&q=${encodeURIComponent(question)}`) : here('pagina=catalogus')
  more.label = found.length ? 'Alle producten bij je vraag in de catalogus' : 'Blader door de catalogus'
}

/* The start page ---------------------------------------------------------------------------- */

const EXAMPLES = [
  'Welke dashboards zijn er voor toezicht?',
  'Kan ik audio naar tekst omzetten?',
  'Kan ik een document vertalen?',
  'Kan ik een lang document laten samenvatten?',
  'Welke dashboards zijn er voor vergunningen?',
]

function renderStart() {
  // A row opens its product's page; the list leaves the following to the host.
  $('answer-products').addEventListener('lintje-row-click', (event) => {
    event.preventDefault()
    if (event.detail.href) location.href = event.detail.href
  })
  $('answer-products').addEventListener('lintje-row-action', (event) => {
    const item = PRODUCTS.find((entry) => entry.id === event.detail.id)
    if (!item) return
    if (event.detail.action === 'openen') window.open(`https://example.org/catalogus/${item.id}`, '_blank', 'noopener')
    else if (event.detail.action === 'aanvragen') location.href = `${productHref(item)}#toegang`
    else location.href = productHref(item)
  })
  $('question').addEventListener('lintje-message-send', (event) => ask(event.detail.text ?? ''))
  $('examples').items = EXAMPLES.map((label) => ({ label }))
  $('examples').addEventListener('lintje-suggestion-select', (event) => ask(event.detail.value))
  drawStart()
}

/** What the start page links to; again after the settings changed. */
function drawStart() {
  $('hero').href = here('pagina=catalogus')
  const question = (params.get('q') ?? '').trim()
  if (question) renderAnswer(question)
  $('kinds').items = Object.entries(KINDS).map(([kind, info]) => {
    const count = PRODUCTS.filter((item) => item.kind === kind).length
    return { id: kind, title: info.plural, href: here(`pagina=catalogus&soort=${kind}`), meta: [`${count} producten`], description: info.text }
  })
  drawStartCards()
}

/** The cards of the start page, again after a heart changed. */
function drawStartCards() {
  const mine = PRODUCTS.filter(isFavourite).sort((a, b) => a.title.localeCompare(b.title, 'nl'))
  // The last heart goes with its section; the focus goes to the section after it.
  if (!mine.length) handOff($('favourites-section'), $('kinds-title'))
  $('favourites-section').hidden = !mine.length
  $('favourites').items = mine.map(card)
  $('popular').items = PRODUCTS.filter((item) => item.popular)
    .sort((a, b) => a.popular - b.popular)
    .slice(0, 3)
    .map(card)
}

/* The catalogue ------------------------------------------------------------------------------ */

// The demo's own today: the fictional dates must keep falling in the same periods.
const TODAY = '2026-10-07'

/** An ISO date a number of days earlier. */
function daysBefore(iso, days) {
  const date = new Date(`${iso}T00:00:00Z`)
  date.setUTCDate(date.getUTCDate() - days)
  return date.toISOString().slice(0, 10)
}

const isDate = (text) => /^\d{4}-\d{2}-\d{2}$/.test(text ?? '') && daysBefore(text, 0) === text

// The scale of users, and the stretch between two steps a product falls in; the last step
// belongs to the last stretch.
const USER_STEPS = [0, 50, 100, 250, 500, 1000]
const stretchOf = (users) => Math.min(USER_STEPS.length - 2, USER_STEPS.findLastIndex((step) => users >= step))

const team = (name) => ({ value: name, label: name })
// The owners as the organisation hangs together; a directorate with teams is never a value.
const OWNER_TREE = [
  team('Dienst Vergunningen'),
  { ...team('Directie Bedrijfsvoering'), children: ['Team Financiën', 'Team HR-informatie', 'Team Vastgoed'].map(team) },
  { ...team('Directie Informatie'), children: ['Team AI-diensten', 'Team Dataplatform'].map(team) },
  team('Directie Toezicht'),
]

// The topics, the most used first: a fixed order, so choosing never moves a word.
const topicCount = (topic) => PRODUCTS.filter((item) => item.topics.includes(topic)).length
const TOPIC_OPTIONS = Object.entries(TOPICS)
  .map(([value, label]) => ({ value, label }))
  .sort((a, b) => topicCount(b.value) - topicCount(a.value) || a.label.localeCompare(b.label, 'nl'))

// The question is not a filter: it comes from the hero or the shell's search and stands above
// the results, with the way to clear it. Nothing checked is everything, so no list says "Alle".
const FILTERS = [
  { key: 'zoek', label: 'Zoeken', kind: 'text', default: '', placeholder: 'Titel of beschrijving' },
  {
    key: 'soort', label: 'Soort', kind: 'multiselect', default: [],
    options: Object.entries(KINDS).map(([value, info]) => ({ value, label: info.plural })),
  },
  {
    key: 'toegang', label: 'Toegang', kind: 'segmented', default: 'alle',
    options: [{ value: 'alle', label: 'Alle' }, { value: 'ja', label: 'Met' }, { value: 'nee', label: 'Zonder' }],
  },
  {
    key: 'favoriet', label: 'Favorieten', kind: 'toggle', default: false,
    options: [{ value: 'ja', label: 'Alleen mijn favorieten' }],
  },
  { key: 'thema', label: 'Thema', kind: 'tags', default: [], options: TOPIC_OPTIONS, collapsed: true },
  {
    key: 'bijgewerkt', label: 'Bijgewerkt', kind: 'date-range', default: { from: null, to: null }, max: TODAY, collapsed: true,
    presets: [
      { label: 'Laatste 7 dagen', from: daysBefore(TODAY, 7), to: TODAY },
      { label: 'Laatste 14 dagen', from: daysBefore(TODAY, 14), to: TODAY },
    ],
  },
  {
    key: 'gebruikers', label: 'Gebruikers', kind: 'range', default: [0, USER_STEPS.length - 1], collapsed: true,
    steps: USER_STEPS.map((step) => step.toLocaleString('nl-NL')),
  },
  { key: 'eigenaar', label: 'Eigenaar', kind: 'tree', default: [], options: OWNER_TREE, collapsed: true },
]

/** Whether a product passes a filter's choice; asked only when the filter is not at its default. */
const TESTS = {
  zoek: (item, text) => `${item.title} ${item.description}`.toLocaleLowerCase('nl').includes(text.trim().toLocaleLowerCase('nl')),
  soort: (item, kinds) => kinds.includes(item.kind),
  toegang: (item, access) => item.access === (access === 'ja'),
  favoriet: (item) => isFavourite(item),
  thema: (item, topics) => topics.some((topic) => item.topics.includes(topic)),
  bijgewerkt: (item, period) => item.updated >= period.from && item.updated <= period.to,
  gebruikers: (item, [from, to]) => stretchOf(item.users) >= from && stretchOf(item.users) < to,
  eigenaar: (item, owners) => owners.includes(item.owner),
}

/** The options that can be a value: a parent's children instead of the parent. */
const leaves = (filter) => (filter.options ?? []).flatMap((option) => option.children ?? [option])

/** Whether a filter lets everything through. */
function atDefault(filter, value) {
  switch (filter.kind) {
    case 'text':
      return !value.trim()
    case 'toggle':
      return !value
    case 'segmented':
      return value === filter.default
    case 'date-range':
      return !value.from || !value.to
    case 'range':
      return value[0] === filter.default[0] && value[1] === filter.default[1]
    default:
      return !value.length
  }
}

/**
 * The products the filters and the question leave. Within a filter any chosen option will do,
 * between filters every one must hold, and a filter at its default holds for all.
 */
function remaining(items, values, question) {
  const found = items.filter((item) =>
    FILTERS.every((filter) => atDefault(filter, values[filter.key]) || TESTS[filter.key](item, values[filter.key])),
  )
  return question ? answering(question, found) : found
}

/**
 * The filters with their counts: per option, period and stretch, how many products would remain
 * with it as its filter's only choice, the other filters keeping theirs. A filter is never counted
 * against its own choice, so choosing in it leaves its own counts as they were. A parent counts
 * the products of its children.
 */
function withCounts(items, values, question) {
  const countWith = (filter, value) => remaining(items, { ...values, [filter.key]: value }, question).length
  const counted = (filter, option) => {
    if (option.children) {
      const children = option.children.map((child) => counted(filter, child))
      return { ...option, children, count: countWith(filter, option.children.map((child) => child.value)) }
    }
    const only = filter.kind === 'toggle' ? true : [option.value]
    return { ...option, count: countWith(filter, only) }
  }
  return FILTERS.map((filter) => {
    const shown = { ...filter, value: values[filter.key] }
    // A segment's words stand beside each other in the column: there is no room for counts.
    if (filter.options && filter.kind !== 'segmented') shown.options = filter.options.map((option) => counted(filter, option))
    if (filter.presets) {
      shown.presets = filter.presets.map((preset) => ({ ...preset, count: countWith(filter, { from: preset.from, to: preset.to }) }))
    }
    if (filter.kind === 'range') {
      const others = remaining(items, { ...values, [filter.key]: filter.default }, question)
      shown.distribution = USER_STEPS.slice(1).map((_, stretch) => others.filter((item) => stretchOf(item.users) === stretch).length)
    }
    return shown
  })
}

/** "12 producten" while nothing narrows them, else "3 van 12 producten". */
function countText(shown, total, narrowed) {
  const noun = total === 1 ? 'product' : 'producten'
  return narrowed ? `${shown} van ${total} ${noun}` : `${total} ${noun}`
}

/**
 * A filter's value as the URL holds it: a key once per chosen option (`soort=data&soort=ai`),
 * `favoriet=ja`, a period as `bijgewerkt=2026-09-30..2026-10-07`, the users as two steps of the
 * scale (`gebruikers=100-500`). What the URL holds wrongly is the default.
 */
function valueOf(filter) {
  const text = params.get(filter.key)
  switch (filter.kind) {
    case 'text':
      return text ?? ''
    case 'toggle':
      return params.getAll(filter.key).includes('ja')
    case 'segmented':
      return filter.options.some((option) => option.value === text) ? text : filter.default
    case 'date-range': {
      const [from, to, ...rest] = (text ?? '').split('..')
      return !rest.length && isDate(from) && isDate(to) && from <= to ? { from, to } : filter.default
    }
    case 'range': {
      // Both grips on one step is a choice too, an empty one: read it as it was written.
      if (!/^\d+-\d+$/.test(text ?? '')) return filter.default
      const [from, to] = text.split('-').map((step) => USER_STEPS.indexOf(Number(step)))
      return from >= 0 && to >= from ? [from, to] : filter.default
    }
    default: {
      const texts = params.getAll(filter.key)
      return leaves(filter).filter((option) => texts.includes(option.value)).map((option) => option.value)
    }
  }
}

/** A value into the URL; a default writes nothing, so a link without the key follows it. */
function writeValue(filter, value = filter.default) {
  params.delete(filter.key)
  if (filter.kind === 'text') {
    // As typed, so the field keeps its spaces while the reader types on.
    if (value) params.set(filter.key, value)
    return
  }
  if (atDefault(filter, value)) return
  switch (filter.kind) {
    case 'toggle':
      return params.set(filter.key, 'ja')
    case 'segmented':
      return params.set(filter.key, value)
    case 'date-range':
      return params.set(filter.key, `${value.from}..${value.to}`)
    case 'range':
      return params.set(filter.key, `${USER_STEPS[value[0]]}-${USER_STEPS[value[1]]}`)
    default:
      for (const option of leaves(filter)) if (value.includes(option.value)) params.append(filter.key, option.value)
  }
}

function withoutQuestion() {
  const next = new URLSearchParams(params)
  next.delete('q')
  return `${location.pathname}?${next}`
}

function renderCatalogue() {
  const values = Object.fromEntries(FILTERS.map((filter) => [filter.key, valueOf(filter)]))
  const question = (params.get('q') ?? '').trim()
  const found = remaining(PRODUCTS, values, question).sort((a, b) => a.title.localeCompare(b.title, 'nl'))
  const narrowed = Boolean(question) || FILTERS.some((filter) => !atDefault(filter, values[filter.key]))
  // The column says the count above the cards, and says it again to a reader when it changes.
  $('filters').data = {
    filters: withCounts(PRODUCTS, values, question),
    count: countText(found.length, PRODUCTS.length, narrowed),
  }
  $('page-header').data = {
    title: 'Productcatalogus',
    description: question
      ? `Producten bij je vraag “${question}”.`
      : 'Toegang vraag je aan bij de eigenaar van een product.',
  }
  $('clear-question').hidden = !question
  $('clear-question').href = withoutQuestion()
  $('catalogue').items = found.map(card)
}

/** The filters stand in the URL, so the page can be shared and reloaded as it is. */
function writeFilters() {
  const query = params.toString()
  history.replaceState(null, '', `${location.pathname}${query ? `?${query}` : ''}`)
  renderCatalogue()
}

// The filters live in the URL (rule 14): write it, then draw again from it.
$('filters').addEventListener('lintje-values-change', (event) => {
  for (const filter of FILTERS) if (filter.key in event.detail) writeValue(filter, event.detail[filter.key])
  writeFilters()
})

$('reset').addEventListener('click', async () => {
  // "Alle filters wissen" goes with the empty result: the focus goes to the filters it cleared,
  // once the column has drawn them without the chips it held; else to the content.
  const hadFocus = holdsFocus($('reset'))
  for (const key of ['q', ...FILTERS.map((filter) => filter.key)]) params.delete(key)
  writeFilters()
  if (!hadFocus) return
  await $('filters').updateComplete
  $('filters').focus()
  if (!holdsFocus($('filters'))) shell.focusContent()
})

/* A product's page ---------------------------------------------------------------------------- */

/** The heart in the product's page header, as a card's: filled while it is a favourite. */
function drawProductFavourite(item) {
  const favourite = isFavourite(item)
  Object.assign($('favourite'), {
    hidden: false,
    icon: favourite ? 'functioneel-favoriet' : 'functioneel-favoriet-outline',
    label: `Favoriet: ${item.title}`,
    pressed: favourite,
    active: favourite,
  })
}

function renderProduct(item) {
  const kind = KINDS[item.kind]
  $('page-header').data = { title: item.title, description: item.description }
  drawProductFavourite(item)
  $('favourite').addEventListener('click', () => setFavourite(item.id, !isFavourite(item)))
  drawCrumbs(item)
  $('crumbs').hidden = false
  $('facts').items = [
    { label: 'Soort', value: kind.label },
    { label: 'Eigenaar', value: item.owner },
    { label: 'Contactpersoon', value: item.contact },
    { label: 'Thema', value: item.topics.map((topic) => TOPICS[topic]).join(', ') },
    { label: 'Laatst bijgewerkt', value: dateText(item.updated) },
    { label: 'Gebruikers', value: item.users.toLocaleString('nl-NL') },
    ...(item.refresh ? [{ label: 'Verversing', value: item.refresh }, { label: 'Rijen', value: item.rows }] : []),
  ]

  if (item.screens?.length) {
    $('screens').hidden = false
    Object.assign($('gallery'), { items: item.screens, label: `Schermafbeeldingen van ${item.title}` })
  }

  const badge = $('access-badge')
  badge.tone = item.access ? 'success' : 'neutral'
  badge.textContent = item.access ? 'Je hebt toegang' : 'Geen toegang'
  $('access-text').text = item.access
    ? 'Je opent het product in een nieuw tabblad.'
    : `Toegang geeft de eigenaar, ${item.owner}. Je vraagt het aan buiten de catalogus: in het aanvraagsysteem of per mail. Vermeld waarvoor je het nodig hebt en voor hoe lang.`
  const ways = item.access
    ? [{ label: 'Openen', href: `https://example.org/catalogus/${item.id}`, variant: 'primary', icon: 'functioneel-externe-link', target: '_blank' }]
    : [
        { label: 'Aanvragen in het aanvraagsysteem', href: `https://example.org/aanvragen/${item.id}`, variant: 'primary', icon: 'functioneel-externe-link', target: '_blank' },
        { label: `Mail ${item.contact}`, href: `mailto:eigenaar@example.org?subject=${encodeURIComponent(`Toegang tot ${item.title}`)}`, variant: 'secondary', icon: 'functioneel-mail' },
      ]
  for (const way of ways) {
    const button = document.createElement('lintje-button')
    Object.assign(button, { variant: way.variant, href: way.href, label: way.label, iconRight: way.icon })
    if (way.target) button.target = way.target
    $('access-ways').append(button)
  }
}

function drawCrumbs(item) {
  $('crumbs').items = [
    { label: 'Catalogus', href: here('pagina=catalogus') },
    { label: KINDS[item.kind].plural, href: here(`pagina=catalogus&soort=${item.kind}`) },
    { label: item.title },
  ]
}

/* About the platform -------------------------------------------------------------------- */

function renderAbout() {
  $('page-header').data = {
    title: 'Over het dataplatform',
    description: 'Het dataplatform achter de catalogus: wat het is, wat erop staat en wie je kunt vragen.',
  }
  $('about-text').html = $('about-source').innerHTML
  $('about-facts').items = [
    { label: 'Team', value: 'Team Dataplatform' },
    { label: 'Product aanmelden', value: 'dataplatform@example.org', href: 'mailto:dataplatform@example.org?subject=Product%20aanmelden' },
    { label: 'Vragen over toegang', value: 'Bij de eigenaar van het product' },
    { label: 'Storingen', value: 'De servicedesk, via het intranet' },
    { label: 'Producten in de catalogus', value: String(PRODUCTS.length) },
  ]
}

/* The links of the platform ---------------------------------------------------------------- */

let drawLinks = () => {}

function renderLinksView() {
  $('page-header').data = {
    title: 'Koppelingen',
    description: 'De koppelingen die de producten van het platform elke nacht vullen: hoe ze van elkaar afhangen, in welke volgorde ze draaien en wat ze schreven.',
  }
  const write = (next) => {
    params = next
    const query = params.toString()
    history.replaceState(null, '', `${location.pathname}${query ? `?${query}` : ''}`)
  }
  drawLinks = renderLinks({ $, params: () => params, write })
}

/* The footer, on every page ------------------------------------------------------------------- */

function renderFooter() {
  $('footer').data = {
    tagline: 'Datacatalogus — alle producten van het dataplatform op één plek',
    columns: [
      {
        heading: 'Catalogus',
        links: Object.entries(KINDS).map(([kind, info]) => ({ label: info.plural, href: here(`pagina=catalogus&soort=${kind}`) })),
      },
      { heading: 'Over het platform', links: [{ label: 'Wat is het dataplatform?', href: here('pagina=over') }, { label: 'Een product aanmelden', href: 'mailto:dataplatform@example.org?subject=Product%20aanmelden' }] },
      { heading: 'Hulp', links: [{ label: 'Contact', href: here('pagina=over') }, { label: 'Toegang aanvragen', href: here('pagina=over') }] },
    ],
    links: [
      { label: 'Privacy', href: '#privacy' },
      { label: 'Toegankelijkheid', href: '#toegankelijkheid' },
    ],
    note: 'Versie 1.0.0 · een voorbeeld met fictieve gegevens',
  }
}
renderFooter()

/* The view the URL asks for ----------------------------------------------------------------------- */

$('hero').hidden = view !== 'start'
$('page-header').hidden = view === 'start'
$('start-view').hidden = view !== 'start'
$('catalogue-view').hidden = view !== 'catalogue'
$('product-view').hidden = view !== 'product'
$('about-view').hidden = view !== 'about'
$('links-view').hidden = view !== 'links'

if (view === 'start') renderStart()
else if (view === 'catalogue') renderCatalogue()
else if (view === 'about') renderAbout()
else if (view === 'links') renderLinksView()
else renderProduct(product)
// Every view is a page of its own; the tab reads which.
document.title = `${view === 'start' ? 'Start' : $('page-header').data.title} — Datacatalogus`

/** The view again after the favourites changed: the hearts, and what shows because of them. */
function redraw() {
  if (view === 'start') drawStartCards()
  else if (view === 'catalogue') renderCatalogue()
  else if (view === 'product') drawProductFavourite(product)
}

/** Every link that carries the reader's settings, again after they changed. */
function relink() {
  renderShell()
  renderFooter()
  searchFor(search.query)
  if (view === 'start') drawStart()
  else if (view === 'catalogue') renderCatalogue()
  else if (view === 'product') drawCrumbs(product)
  else if (view === 'links') drawLinks()
}

// Back and forward within the page: draw it from the URL they bring.
addEventListener('popstate', () => {
  params = new URLSearchParams(location.search)
  applySettings()
  relink()
})
