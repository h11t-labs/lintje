/**
 * Groene Straten — the page's half of a content website. The URL says which page it is: the start
 * page, an overview, a page to read or one of the fixed pages. Every link is a page of its own, as
 * a content management system serves it; only a filter redraws the page it is on. The text comes
 * from `content.js`; nothing is sent anywhere.
 */
import { focusOn, handOff, holdsFocus, plural, toast } from '../_shared/page.js'
import { applyStyle, carry, emblem, modeOf, searchWith, shellSettingsOf, themeOf } from '../_shared/settings.js'
import { ABOUT, ENGLISH, EVENTS, INDEX, KINDS, NEWS, POPULAR, PUBLICATIONS, PUBLICATION_KINDS, SEE_ALSO, TODAY, TOPICS, WAYS } from './content.js'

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
const shell = $('shell')

/** A link on this site: the reader's settings travel along; a hash stays at the end. */
const here = (query = '') => carry(`${location.pathname}${query ? `?${query}` : ''}`)

const SITE = 'Groene Straten'
const topicOf = (id) => TOPICS.find((topic) => topic.id === id)
const dateText = (iso) => new Date(iso.length > 10 ? iso : `${iso}T12:00`).toLocaleDateString('nl-NL', { day: 'numeric', month: 'long', year: 'numeric' })
const timeText = (iso) => `${iso.slice(11).replace(':', '.')} uur`
const monthText = (iso) => new Date(`${iso}T12:00`).toLocaleDateString('nl-NL', { month: 'long', year: 'numeric' })
const picture = (name, alt) => ({ src: `media/${name}.svg`, alt, kind: 'photo' })

/* Which page ------------------------------------------------------------------------------- */

// A page to read has its own key; the fixed pages share `pagina`.
const ITEMS = {
  bericht: { items: NEWS, section: 'nieuws' },
  publicatie: { items: PUBLICATIONS, section: 'publicaties' },
  bijeenkomst: { items: EVENTS, section: 'agenda' },
}
const PAGES = {
  onderwerpen: 'Onderwerpen',
  nieuws: 'Nieuws',
  publicaties: 'Publicaties',
  zoeken: 'Zoeken',
  agenda: 'Agenda',
  contact: 'Contact',
  english: 'Make your street greener',
  ...Object.fromEntries(Object.entries(ABOUT).map(([name, { title }]) => [name, title])),
}

/** What the address asks for: `{ view, name?, item? }`. On an overview `onderwerp` is a filter. */
function route() {
  const page = params.get('pagina')
  if (page !== null) return Object.hasOwn(PAGES, page) ? { view: 'page', name: page } : { view: 'missing' }
  const key = ['onderwerp', ...Object.keys(ITEMS)].find((name) => params.has(name))
  if (!key) return { view: 'start' }
  const item = (key === 'onderwerp' ? TOPICS : ITEMS[key].items).find((entry) => entry.id === params.get(key))
  return item ? { view: key, name: key, item } : { view: 'missing' }
}
const current = route()

/* The frame ---------------------------------------------------------------------------------- */

const topicLink = (topic) => ({ label: topic.title, href: here(`onderwerp=${topic.id}`), active: current.item === topic })

function renderShell(title) {
  const settings = shellSettingsOf(location.search)
  const section = current.view === 'page' ? current.name : ITEMS[current.name]?.section
  const entry = (name) => ({ label: PAGES[name], href: here(`pagina=${name}`), active: section === name })
  shell.data = {
    name: SITE,
    emblem: emblem(themeOf(location.search)),
    home: here(),
    navigation: [
      { label: 'Home', href: here(), active: current.view === 'start' },
      { label: 'Onderwerpen', links: [...TOPICS.map(topicLink), { ...entry('onderwerpen'), label: 'Van A tot Z' }] },
      ...['nieuws', 'agenda', 'publicaties', 'contact'].map(entry),
    ],
    search: true,
    share: true,
    view: settings.view,
    pageName: title,
  }
  Object.assign($('language'), {
    languages: [
      { code: 'nl', label: 'Nederlands', href: here() },
      { code: 'en', label: 'English', href: here('pagina=english') },
    ],
    current: current.name === 'english' ? 'en' : 'nl',
  })
}

function renderFooter() {
  const to = (label, query) => ({ label, href: here(query) })
  $('footer').data = {
    tagline: 'Groene Straten. Samen van steen naar groen.',
    columns: [
      { heading: 'Service', links: [to('Contact', 'pagina=contact'), to('Nieuwsbrief', 'pagina=contact#nieuwsbrief'), to('Publicaties', 'pagina=publicaties'), to('Van A tot Z', 'pagina=onderwerpen')] },
      { heading: 'Over deze site', links: [...['over', 'copyright', 'kwetsbaarheid'].map(crumb), { label: 'Overheid.nl', href: 'https://www.overheid.nl', external: true }] },
      { heading: 'Andere talen', links: [to('English', 'pagina=english')] },
    ],
    links: ['privacy', 'cookies', 'toegankelijkheid'].map(crumb),
    note: 'Een voorbeeld met een verzonnen programma',
  }
}

/** The head of every page but the start page: its title, the way back and a line of facts. */
function renderHead({ title, description, meta, trail = [] }) {
  $('page-header').data = { title, description }
  $('crumbs').items = [{ label: 'Home', href: here() }, ...trail, { label: title }]
  $('page-meta').hidden = !meta
  $('page-meta').textContent = meta ?? ''
}

const crumb = (name) => ({ label: PAGES[name], href: here(`pagina=${name}`) })

/* Everything on the site in one form, for the cards and the search ------------------------------ */

const newsCard = (item) => ({
  id: item.id, title: item.title, href: here(`bericht=${item.id}`), description: item.text,
  meta: [KINDS[item.kind], dateText(item.date)], media: picture(item.image, ''),
})
const topicCard = (topic) => ({ id: topic.id, title: topic.title, href: here(`onderwerp=${topic.id}`), icon: topic.icon, description: topic.text })
const publicationCard = (item) => ({
  id: item.id, title: item.title, href: here(`publicatie=${item.id}`), description: item.text, icon: 'functioneel-publicatie',
  meta: [PUBLICATION_KINDS[item.kind], dateText(item.date), `pdf, ${item.size}`],
})
// The example knows a size as it reads ("2,4 MB"); a download list wants the bytes.
const downloadItem = (item) => ({
  title: item.title, href: `bestanden/${item.file}`, format: 'PDF', pages: item.pages,
  size: Math.round(parseFloat(item.size.replace(',', '.')) * 1024 ** 2),
  description: `${PUBLICATION_KINDS[item.kind]}, ${dateText(item.date)}`,
})
const eventRow = (item) => ({
  id: item.id, title: item.title, href: here(`bijeenkomst=${item.id}`), sub: `${item.time} · ${item.place}`, meta: dateText(item.date),
})
/** What an item is, as a search result says it before the rest. */
const typed = (label, card) => ({ ...card, meta: [label, ...(card.meta ?? [])], media: undefined, icon: undefined })
const eventCard = (item) => ({ id: item.id, title: item.title, href: here(`bijeenkomst=${item.id}`), description: item.text, meta: [dateText(item.date), item.place] })

const stripped = (html = '') => html.replaceAll(/<[^>]*>/g, ' ')
const EVERYTHING = [
  ...TOPICS.map((item) => ({ ...item, type: 'onderwerp', topics: [item.id], words: `${item.intro} ${stripped(item.body)} ${INDEX.filter(([, id]) => id === item.id).map(([word]) => word).join(' ')}`, card: () => typed('Onderwerp', { ...topicCard(item), description: item.intro }) })),
  ...NEWS.map((item) => ({ ...item, type: 'nieuws', words: stripped(item.body), card: () => typed('Nieuws', newsCard(item)) })),
  ...PUBLICATIONS.map((item) => ({ ...item, type: 'publicatie', card: () => typed('Publicatie', publicationCard(item)) })),
  ...EVENTS.map((item) => ({ ...item, type: 'bijeenkomst', words: item.place, card: () => typed('Bijeenkomst', eventCard(item)) })),
]

const matches = (item, text) => {
  const haystack = `${item.title} ${item.text} ${item.words ?? ''}`.toLocaleLowerCase('nl')
  return text.toLocaleLowerCase('nl').split(/\s+/).filter(Boolean).every((word) => haystack.includes(word))
}
/** A hit in the title stands before one in the text; the rest keeps its order. */
const ranked = (items, text) => {
  if (!text.trim()) return items
  const inTitle = (item) => (matches({ title: item.title, text: '' }, text) ? 0 : 1)
  return items.toSorted((a, b) => inTitle(a) - inTitle(b))
}

/* The start page ------------------------------------------------------------------------------- */

const wayLinks = (ways) => ways.map(([label, query]) => ({ label, href: here(query) }))

function renderStart() {
  $('start-notice').data = {
    kind: 'info', title: 'Subsidieronde 2027 opent op 1 maart',
    text: 'Het werk mag bij uw aanvraag hoogstens drie maanden klaar zijn. Begint u in januari, dan bent u op tijd.',
    link: { label: 'Bekijk de voorwaarden', href: here('onderwerp=subsidie') },
  }
  $('start-ways').items = wayLinks(WAYS)
  $('start-topics').items = TOPICS.map(topicCard)
  $('start-news').items = NEWS.slice(0, 3).map(newsCard)
  $('start-news-more').href = here('pagina=nieuws')
  $('start-popular').items = POPULAR.map(([title, sub, query]) => ({ id: query, title, sub, href: here(query) }))
  $('start-events').items = EVENTS.slice(0, 4).map(eventRow)
}

/* The topics and the A to Z ------------------------------------------------------------------------ */

function renderTopics() {
  renderHead({ title: PAGES.onderwerpen, description: 'Kies een onderwerp, of zoek het woord in de lijst van A tot Z.' })
  $('topics').items = TOPICS.map(topicCard)
  $('index').items = INDEX.toSorted(([a], [b]) => a.localeCompare(b, 'nl')).map(([word, id, anchor]) => ({
    id: word, title: word, group: word[0],
    sub: topicOf(id).title === word ? undefined : topicOf(id).title,
    href: here(`onderwerp=${id}${anchor ? `#${anchor}` : ''}`),
  }))
}

/* An overview: the filters beside it, the pages under it ------------------------------------------- */

const PAGE_SIZE = 5
const options = (labels) => Object.entries(labels).map(([value, label]) => ({ value, label }))
const TOPIC_OPTIONS = TOPICS.map((topic) => ({ value: topic.id, label: topic.title }))
const daysBefore = (days) => new Date(Date.parse(`${TODAY}T12:00Z`) - days * 86_400_000).toISOString().slice(0, 10)
const isDate = (text) => /^\d{4}-\d{2}-\d{2}$/.test(text ?? '') && !Number.isNaN(Date.parse(text))

const SEARCH = { key: 'zoek', label: 'Zoeken', kind: 'text', default: '', placeholder: 'Woord of onderwerp' }
const BY_TOPIC = { key: 'onderwerp', label: 'Onderwerp', kind: 'multiselect', default: [], options: TOPIC_OPTIONS }
const BY_PERIOD = {
  key: 'periode', label: 'Periode', kind: 'date-range', default: { from: null, to: null }, max: TODAY, collapsed: true,
  presets: [{ label: 'Laatste 30 dagen', from: daysBefore(30), to: TODAY }, { label: 'Laatste 60 dagen', from: daysBefore(60), to: TODAY }],
}
const byKind = (labels) => ({ key: 'soort', label: 'Soort', kind: 'multiselect', default: [], options: options(labels) })

const OVERVIEWS = {
  nieuws: {
    description: 'Wat er speelt in de straten van Nederland.', one: 'bericht', many: 'berichten',
    items: NEWS.map((item) => ({ ...item, words: stripped(item.body), card: () => newsCard(item) })), filters: [SEARCH, byKind(KINDS), BY_TOPIC, BY_PERIOD],
  },
  publicaties: {
    description: 'Handreikingen, rapporten en folders om te lezen en te delen.', one: 'publicatie', many: 'publicaties',
    items: PUBLICATIONS.map((item) => ({ ...item, card: () => publicationCard(item) })), filters: [SEARCH, byKind(PUBLICATION_KINDS), BY_TOPIC],
  },
  zoeken: {
    one: 'resultaat', many: 'resultaten',
    items: EVERYTHING.map((item) => ({ ...item, kind: item.type })),
    filters: [SEARCH, byKind({ onderwerp: 'Onderwerpen', nieuws: 'Nieuws', publicatie: 'Publicaties', bijeenkomst: 'Bijeenkomsten' }), BY_TOPIC],
  },
}

const TESTS = {
  zoek: (item, text) => matches(item, text),
  soort: (item, kinds) => kinds.includes(item.kind),
  onderwerp: (item, topics) => topics.some((topic) => item.topics.includes(topic)),
  periode: (item, { from, to }) => item.date.slice(0, 10) >= from && item.date.slice(0, 10) <= to,
}
const atDefault = (filter, value) =>
  filter.kind === 'text' ? !value.trim() : filter.kind === 'date-range' ? !value.from || !value.to : !value.length

/** A filter's value as the URL holds it; what it holds wrongly is the default. */
function valueOf(filter) {
  if (filter.kind === 'text') return params.get(filter.key) ?? ''
  if (filter.kind === 'date-range') {
    const [from, to] = (params.get(filter.key) ?? '').split('..')
    return isDate(from) && isDate(to) && from <= to ? { from, to } : filter.default
  }
  const chosen = params.getAll(filter.key)
  return filter.options.filter((option) => chosen.includes(option.value)).map((option) => option.value)
}

/** A value into the URL; a default writes nothing. Another list starts at its first page. */
function writeValue(filter, value = filter.default) {
  params.delete(filter.key)
  params.delete('blad')
  if (filter.kind === 'text') {
    if (value) params.set(filter.key, value)
  } else if (atDefault(filter, value)) return
  else if (filter.kind === 'date-range') params.set(filter.key, `${value.from}..${value.to}`)
  else for (const option of value) params.append(filter.key, option)
}

function renderOverview() {
  const { description, one, many, items, filters } = OVERVIEWS[current.name]
  const values = Object.fromEntries(filters.map((filter) => [filter.key, valueOf(filter)]))
  const remaining = (chosen) => items.filter((item) => filters.every((filter) => atDefault(filter, chosen[filter.key]) || TESTS[filter.key](item, chosen[filter.key])))
  const countWith = (filter, value) => remaining({ ...values, [filter.key]: value }).length
  const found = ranked(remaining(values), values.zoek)
  const narrowed = filters.some((filter) => !atDefault(filter, values[filter.key]))

  renderHead({ title: PAGES[current.name], description })
  $('filters').data = {
    filters: filters.map((filter) => ({
      ...filter,
      value: values[filter.key],
      ...(filter.options && { options: filter.options.map((option) => ({ ...option, count: countWith(filter, [option.value]) })) }),
      ...(filter.presets && { presets: filter.presets.map((preset) => ({ ...preset, count: countWith(filter, { from: preset.from, to: preset.to }) })) }),
    })),
    count: narrowed ? `${found.length} van ${plural(items.length, one, many)}` : plural(items.length, one, many),
  }

  const pageCount = Math.max(1, Math.ceil(found.length / PAGE_SIZE))
  const asked = Number(params.get('blad') ?? 1)
  const page = Number.isInteger(asked) ? Math.min(Math.max(asked, 1), pageCount) : 1
  $('results').label = PAGES[current.name]
  $('results').items = found.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE).map((item) => item.card())
  const link = new URLSearchParams(params)
  link.delete('blad')
  const pages = $('pages')
  pages.hidden = pageCount === 1
  Object.assign(pages, { page, total: found.length, pageSize: PAGE_SIZE, unit: many, unitOne: one, hrefTemplate: `${location.pathname}?${link}&blad={page}` })
}

function redrawOverview() {
  history.replaceState(null, '', `${location.pathname}?${params}`)
  renderOverview()
}

$('filters').addEventListener('lintje-values-change', (event) => {
  for (const filter of OVERVIEWS[current.name].filters) if (filter.key in event.detail) writeValue(filter, event.detail[filter.key])
  redrawOverview()
})
$('reset').addEventListener('click', async () => {
  // The button goes with the empty result; the focus goes to the filters it cleared.
  const hadFocus = holdsFocus($('reset'))
  for (const filter of OVERVIEWS[current.name].filters) writeValue(filter)
  redrawOverview()
  if (!hadFocus) return
  await $('filters').updateComplete
  $('filters').focus()
  if (!holdsFocus($('filters'))) shell.focusContent()
})

/* The agenda and the contact page ---------------------------------------------------------------- */

function renderAgenda() {
  renderHead({ title: PAGES.agenda, description: 'Bijeenkomsten en data om te onthouden.' })
  $('agenda').items = EVENTS.map((item) => ({ ...eventRow(item), group: monthText(item.date) }))
}

function renderContact() {
  renderHead({ title: PAGES.contact, description: 'We zijn er op werkdagen. Een vraag per mail beantwoorden we binnen twee werkdagen.' })
  $('contact-ways').items = [
    { label: 'Bellen, van 9.00 tot 17.00 uur', value: '0800 – 0000 (gratis, verzonnen nummer)' },
    { label: 'Mailen', value: 'vragen@example.org', href: 'mailto:vragen@example.org' },
    { label: 'Een vraag over uw aanvraag', value: 'Houd het kenmerk bij de hand, het staat boven uw brief.' },
    { label: 'Pers', value: 'pers@example.org', href: 'mailto:pers@example.org' },
  ]
}

/** A form that is sent makes way for what happened; the focus follows it. */
function answered(form, notice, data) {
  notice.data = { kind: 'ok', live: true, ...data }
  notice.tabIndex = -1
  notice.hidden = false
  handOff(form, () => notice.focus())
  form.hidden = true
}
$('newsletter').addEventListener('submit', (event) => {
  event.preventDefault()
  const field = event.target.querySelector('lintje-text-input')
  // The server has the last word on an address; this only catches the plain mistakes.
  field.error = /^\S+@\S+\.\S+$/.test(field.value) ? undefined : 'Vul een volledig e-mailadres in, zoals naam@voorbeeld.nl.'
  if (field.error) return focusOn(field)
  answered(event.target, $('newsletter-done'), { title: 'Bijna klaar', text: `We stuurden een e-mail naar ${field.value}. Klik op de link daarin om uw aanmelding te bevestigen.` })
})

/* A page to read ----------------------------------------------------------------------------------- */

/** A `lintje-prose` in the page itself; a link to a page of this site gets its address. */
function setBody(html) {
  $('body').innerHTML = html
  for (const link of document.querySelectorAll('a[data-page]')) link.href = here(link.dataset.page)
}

/** The rows of an accordion; what the editor wrote is HTML, a plain answer one paragraph. */
function fillAccordion(accordion, rows) {
  accordion.replaceChildren(
    ...rows.map(([heading, text]) => {
      const row = document.createElement('lintje-expander')
      row.heading = heading
      const prose = document.createElement('lintje-prose')
      prose.innerHTML = text.startsWith('<') ? text : `<p>${text}</p>`
      row.append(prose)
      return row
    }),
  )
}

function renderTopic(topic) {
  renderHead({ title: topic.title, description: topic.intro, trail: [crumb('onderwerpen')] })
  if (topic.steps) {
    $('steps-section').hidden = false
    $('stappen').textContent = topic.stepsTitle
    fillAccordion($('steps'), topic.steps.map(([title, text], i) => [`${i + 1}. ${title}`, text]))
  }
  if (topic.video) renderVideo(topic.video)
  if (topic.faq) {
    $('faq-section').hidden = false
    fillAccordion($('faq'), topic.faq)
  }
  const publications = PUBLICATIONS.filter((item) => item.topics.includes(topic.id))
  $('downloads-section').hidden = !publications.length
  $('downloads-list').items = publications.map(downloadItem)
  $('see-also').hidden = !SEE_ALSO[topic.id]
  $('see-also').items = wayLinks(SEE_ALSO[topic.id] ?? [])
  setBody(topic.body)
  renderRelated([topic.id])
  renderSections()
}

async function renderVideo({ title, src, poster, duration, segments }) {
  $('video-section').hidden = false
  $('video').textContent = title
  Object.assign($('player'), { name: title, poster, duration, segments })
  $('transcript-text').innerHTML = `<p>${segments.map((segment) => segment.text).join(' ')}</p>`
  // A real site sets the address as `src`. The examples' server does not serve parts of a file,
  // and without those a reader cannot move the position, so the whole file comes first.
  try {
    const response = await fetch(src)
    if (!response.ok) throw new Error(response.statusText)
    $('player').src = URL.createObjectURL(new Blob([await response.arrayBuffer()], { type: 'video/webm' }))
  } catch {
    $('player').src = src
  }
}

function renderNews(item) {
  renderHead({ title: item.title, meta: `${KINDS[item.kind]} · ${dateText(item.date)}, ${timeText(item.date)}`, trail: [crumb('nieuws')] })
  setBody(`<lintje-prose><p><strong>${item.text}</strong></p>
    <figure><img src="media/${item.image}.svg" alt="${item.alt}"><figcaption>Beeld: Groene Straten</figcaption></figure>${item.body}</lintje-prose>`)
  renderBelongs(item.topics)
  renderRelated(item.topics, item)
}

/** A button for what this example only shows: there is no file, and nothing is sent. */
function action(label, icon, text) {
  const button = document.createElement('lintje-button')
  Object.assign(button, { variant: 'primary', icon, label })
  button.addEventListener('click', () => toast(text))
  $('actions').hidden = false
  $('actions').append(button)
}

function renderPublication(item) {
  renderHead({ title: item.title, meta: `${PUBLICATION_KINDS[item.kind]} · ${dateText(item.date)}`, trail: [crumb('publicaties')] })
  setBody(`<lintje-prose><p>${item.text}</p><p>Kunt u dit bestand niet goed lezen? <a data-page="pagina=contact">Vraag een andere vorm aan</a>.</p></lintje-prose>`)
  $('download').hidden = false
  $('download').items = [downloadItem(item)]
  renderBelongs(item.topics)
  renderRelated(item.topics, item)
}

function renderEvent(item) {
  renderHead({ title: item.title, meta: 'Bijeenkomst', trail: [crumb('agenda')] })
  $('facts').hidden = false
  $('facts').items = [
    { label: 'Datum', value: dateText(item.date) },
    { label: 'Tijd', value: item.time },
    { label: 'Plaats', value: item.place },
    { label: 'Kosten', value: item.cost ?? 'Niet van toepassing' },
  ]
  setBody(`<lintje-prose><p>${item.text}</p></lintje-prose>`)
  if (item.cost) action('Aanmelden', undefined, 'Aanmelden kan niet in dit voorbeeld.')
  renderBelongs(item.topics)
  renderRelated(item.topics, item)
}

function renderEnglish() {
  renderHead({ title: PAGES.english })
  for (const element of [$('body'), $('page-header')]) element.lang = 'en'
  $('feedback').hidden = true
  setBody(`<lintje-prose>${ENGLISH}</lintje-prose>`)
}

/** The pages about the site itself, from the footer. */
function renderAbout() {
  renderHead({ title: PAGES[current.name] })
  setBody(`<lintje-prose>${ABOUT[current.name].body}</lintje-prose>`)
}

function renderBelongs(topics) {
  $('belongs').hidden = false
  $('belongs-list').items = topics.map(topicOf).map((topic) => ({ id: topic.id, title: topic.title, sub: 'Onderwerp', icon: topic.icon, href: here(`onderwerp=${topic.id}`) }))
}

function renderRelated(topics, self) {
  const items = NEWS.filter((item) => item !== self && item.topics.some((topic) => topics.includes(topic))).slice(0, 3)
  $('related-section').hidden = !items.length
  $('related-title').textContent = 'Nieuws over dit onderwerp'
  $('related').items = items.map(newsCard)
}

/* "Op deze pagina": the headings of a topic, and the one in view (docs/guides/page-contents.md) ---- */

let headings = []
let shown
function renderSections() {
  headings = [...document.querySelectorAll('.read__text h3[id]')].filter((heading) => !heading.closest('[hidden]'))
  $('sections').hidden = false
  shown = undefined
  followSections()
}
function followSections() {
  if (!headings.length) return
  const end = scrollY + innerHeight >= root.scrollHeight - 1
  const line = end ? innerHeight : (parseFloat(getComputedStyle(root).scrollPaddingTop) || 0) + 1
  const active = headings.findLast((heading) => heading.getBoundingClientRect().top <= line)?.id ?? null
  if (active === shown) return
  shown = active
  $('sections').groups = [{ label: 'Op deze pagina', items: headings.map((heading) => ({ label: heading.textContent, href: `#${heading.id}`, active: heading.id === active })) }]
}
let frame = 0
const schedule = () => {
  cancelAnimationFrame(frame)
  frame = requestAnimationFrame(followSections)
}
addEventListener('scroll', schedule, { passive: true })
addEventListener('resize', schedule)
// The tags below draw after this script, so the page grows under a reader who does not scroll.
new ResizeObserver(schedule).observe(document.querySelector('.read__text'))

/* The files: this example has none, so a click says so instead of downloading. */
for (const id of ['download', 'downloads-list'])
  $(id).addEventListener('click', (event) => {
    const link = event.composedPath().find((node) => node.localName === 'a')
    if (!link) return
    event.preventDefault()
    toast(`${link.getAttribute('href').split('/').pop()} bestaat niet: dit is een voorbeeld.`)
  })

/* Search: a few hits at once in the bar, all of them on their own page ---------------------------------- */

const resultsHref = (text) => here(text.trim() ? `pagina=zoeken&zoek=${encodeURIComponent(text.trim())}` : 'pagina=zoeken')
const missingSearch = $('missing-search')
const goSearch = () => (location.href = resultsHref(missingSearch.querySelector('lintje-text-input').value))
missingSearch.addEventListener('submit', (event) => {
  event.preventDefault()
  goSearch()
})
missingSearch.addEventListener('lintje-action', goSearch)

const search = $('search')
function searchFor(text) {
  if (!text.trim()) {
    search.groups = [{ label: 'Veel bekeken', items: POPULAR.map(([label, meta, query]) => ({ id: query, label, meta, href: here(query) })) }]
    return
  }
  const found = ranked(EVERYTHING.filter((item) => matches(item, text)), text)
  const rows = found.slice(0, 5).map((item) => {
    const card = item.card()
    return { id: `${item.type}-${item.id}`, label: card.title, meta: card.meta[0], description: item.text, href: card.href }
  })
  search.groups = found.length
    ? [{ label: 'Pagina’s', items: rows }, { label: 'Verder', items: [{ id: 'alles', label: `Alle resultaten voor “${text.trim()}” (${found.length})`, href: resultsHref(text) }] }]
    : []
}
// The open field in the head leads to the results; on a phone the icon opens the search instead.
shell.addEventListener('lintje-search-submit', (event) => (location.href = resultsHref(event.detail.query)))
shell.addEventListener('lintje-search-open', () => (search.open = true))
search.addEventListener('lintje-open', () => (search.open = true))
search.addEventListener('lintje-close', () => (search.open = false))
search.addEventListener('lintje-search', (event) => searchFor(event.detail.query))

/* Every link and every setting ---------------------------------------------------------------------------- */

const follow = (event) => {
  if (!event.detail.href) return
  event.preventDefault()
  location.href = event.detail.href
}
document.addEventListener('lintje-navigate', follow)
document.addEventListener('lintje-row-click', follow)

// The reader's settings stand in the URL; the page stays, its links carry the new ones.
shell.addEventListener('lintje-view-change', (event) => {
  params = new URLSearchParams(searchWith(params.toString(), event.detail))
  const query = params.toString()
  history.replaceState(null, '', `${location.pathname}${query ? `?${query}` : ''}${location.hash}`)
  applySettings()
  $('actions').replaceChildren()
  render()
})

/* The page the address asks for ----------------------------------------------------------------------------- */

const RENDER = {
  onderwerp: renderTopic, bericht: renderNews, publicatie: renderPublication, bijeenkomst: renderEvent,
  onderwerpen: renderTopics, agenda: renderAgenda, contact: renderContact, english: renderEnglish,
  nieuws: renderOverview, publicaties: renderOverview, zoeken: renderOverview,
  ...Object.fromEntries(Object.keys(ABOUT).map((name) => [name, renderAbout])),
}
const VIEWS = { onderwerpen: 'topics', agenda: 'agenda', contact: 'contact', nieuws: 'overview', publicaties: 'overview', zoeken: 'overview' }

function render() {
  const { view, name, item } = current
  const shownView = view === 'start' || view === 'missing' ? view : (VIEWS[name] ?? 'read')
  for (const element of document.querySelectorAll('[data-view]')) element.hidden = element.dataset.view !== shownView
  for (const id of ['hero', 'start-topics']) $(id).hidden = view !== 'start'
  $('page-header').hidden = view === 'start' || view === 'missing'
  if (view === 'start') renderStart()
  else if (view === 'missing') $('missing').links = ['onderwerpen', 'nieuws', 'contact'].map(crumb)
  else RENDER[name](item)
  const title = view === 'start' ? 'Home' : view === 'missing' ? 'Pagina niet gevonden' : (item?.title ?? PAGES[name])
  document.title = `${title} — ${SITE}`
  renderShell(title)
  renderFooter()
  searchFor(search.query)
}
render()

// The text came after the browser looked for the anchor in the address.
if (location.hash) requestAnimationFrame(() => document.getElementById(decodeURIComponent(location.hash.slice(1)))?.scrollIntoView())
