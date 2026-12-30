// The frame category (Paginakader): the specimens of its elements.
import { meta } from '../../_data/load.js'

/** The navigation bar's own surface, so a part that lives there is seen on it. */
const BAR = 'display: inline-flex; align-items: center; height: 48px; padding: 0 2px; background: var(--color-nav-bg); color: var(--color-nav-text)'

const USER = { name: 'J. de Vries', role: 'Teamleider · Dienst Vergunningen', initials: 'JV' }

/** A name and a role longer than the side menu is wide. */
const LONG_USER = {
  name: 'Johannes Hendrikus van der Vlugt-de Vries',
  role: 'Teamleider vergunningen en handhaving, Dienst Vergunningen',
  initials: 'JV',
}

/** The same user with a photo: the gallery's grey stand-in, never a face. */
const USER_PHOTO = { ...USER, photo: 'media/afbeelding.svg' }

const USER_MENU = [
  { value: 'weergave', label: 'Weergave' },
  { value: 'sneltoetsen', label: 'Sneltoetsen', keys: ['?'] },
  { value: 'feedback', label: 'Vragen of feedback', href: '#el-user-menu' },
]

const NOTIFICATIONS = [
  {
    id: 'n1',
    title: 'Transcriptie klaar',
    text: 'Teamoverleg 2 oktober.m4a',
    when: '2 minuten geleden',
    href: '#el-notifications',
    unread: true,
  },
  {
    id: 'n2',
    title: 'Vertaling mislukt',
    text: 'Brief gemeente.pdf · het bestand is beveiligd',
    when: '14 minuten geleden',
    href: '#el-notifications',
    unread: true,
  },
  { id: 'n3', title: 'Export klaar', text: 'Teamoverleg 30 september.docx', when: 'gisteren om 16:05' },
]

const NAVIGATION = [
  { label: 'Opnames', href: '#opnames', active: true },
  { label: 'Wachtrij', href: '#wachtrij' },
  { label: 'Woordenlijst', href: '#woordenlijst' },
]

/** The side menu's rail draws only icons: every entry of a side layout has one. */
const NAV_ICONS = { Opnames: 'beeld-en-geluid-microfoon', Wachtrij: 'functioneel-klok', Woordenlijst: 'op-kantoor-boek' }
const withIcons = (navigation) =>
  navigation.map((entry) => (entry.links ? entry : { ...entry, icon: entry.icon ?? NAV_ICONS[entry.label] }))

/** The same application with a group: "Beheer" opens a submenu with its pages. */
const GROUPED = [
  { label: 'Opnames', href: '#opnames' },
  { label: 'Wachtrij', href: '#wachtrij' },
  {
    label: 'Beheer',
    links: [
      { label: 'Woordenlijst', href: '#woordenlijst', icon: 'op-kantoor-boek', active: true },
      { label: 'Sjablonen', href: '#sjablonen', icon: 'op-kantoor-document-blanco', badge: { value: 'Nieuw', tone: 'new' } },
      { label: 'Instellingen', href: '#instellingen', icon: 'functioneel-instellingen', badge: { value: 3, tone: 'action' } },
    ],
  },
]

/** Entries that cannot be opened: a page that is not there yet, and one without access. */
const UNAVAILABLE = [
  { label: 'Opnames', href: '#opnames', icon: 'beeld-en-geluid-microfoon', active: true },
  { label: 'Rapporten', icon: 'op-kantoor-grafiek' },
  { label: 'Archief', href: '#archief', icon: 'op-kantoor-lade-archiefkast', noAccess: true },
  {
    label: 'Beheer',
    links: [
      { label: 'Woordenlijst', href: '#woordenlijst', icon: 'op-kantoor-boek' },
      { label: 'Sjablonen', icon: 'op-kantoor-document-blanco' },
      { label: 'Instellingen', href: '#instellingen', icon: 'functioneel-instellingen', noAccess: true },
    ],
  },
]

/** The same application with tabs on a phone: four pages, one of them an action, and a group. */
const TABBED = [
  { label: 'Opnames', href: '#opnames', icon: 'beeld-en-geluid-microfoon', active: true, badge: { value: 12, tone: 'count', label: '12 opnames' } },
  { label: 'Wachtrij', href: '#wachtrij', icon: 'functioneel-klok', badge: { value: 3, tone: 'action', label: '3 nieuwe in de wachtrij' } },
  { label: 'Uploaden', action: 'upload', icon: 'functioneel-upload' },
  { label: 'Woordenlijsten', href: '#woordenlijst', icon: 'op-kantoor-boek', badge: { value: 'Nieuw', tone: 'new' } },
  {
    label: 'Beheer',
    links: [
      { label: 'Sjablonen', href: '#sjablonen', icon: 'op-kantoor-document-blanco' },
      { label: 'Instellingen', href: '#instellingen', icon: 'functioneel-instellingen' },
    ],
  },
]

/** As a host does: a tab marks its page, and nothing leaves the frame. */
function followTabs(shell) {
  shell.addEventListener('lintje-navigate', (event) => {
    event.preventDefault()
    const mark = (link) => ({ ...link, active: link.href === event.detail.href })
    shell.data = {
      ...shell.data,
      navigation: shell.data.navigation.map((entry) =>
        entry.links ? { ...entry, links: entry.links.map(mark) } : mark(entry),
      ),
    }
  })
}

/**
 * A sheet on a phone without tabs, opened in the frame: every sheet is the same sheet from below
 * (`shared/sheet.css`).
 */
function phoneSheet(label, note, open) {
  return {
    label,
    note,
    frame: true,
    phone: true,
    html: `<lintje-shell>
      <lintje-page-header slot="header"></lintje-page-header>
      <p>Inhoud van de pagina.</p>
    </lintje-shell>`,
    setup(stage) {
      const shell = stage.querySelector('lintje-shell')
      shell.style.minHeight = '0'
      shell.data = {
        name: 'Transcriptie',
        emblem: emblem(),
        navigation: GROUPED,
        user: USER,
        userMenu: USER_MENU,
        search: true,
        notifications: NOTIFICATIONS,
        view: { mode: 'system' },
        share: true,
      }
      stage.querySelector('lintje-page-header').data = { title: 'Opnames' }
      followTabs(shell)
      shell.updateComplete.then(() => open(shell))
    },
  }
}

/** The emblem of the page's theme, with the organisation's name beside it as text. */
const EMBLEM_LABELS = {
  marechaussee: 'Koninklijke Marechaussee',
  landmacht: 'Koninklijke Landmacht',
  marine: 'Koninklijke Marine',
  luchtmacht: 'Koninklijke Luchtmacht',
  defensie: 'Ministerie van Defensie',
}

function emblem() {
  const theme = document.documentElement.dataset.theme
  const label = EMBLEM_LABELS[theme]
  return label
    ? { name: `embleem-${theme}`, label }
    : { name: 'embleem-rijksoverheid', label: 'Rijksoverheid' }
}

/** What the host's one search endpoint would know. */
const INDEX = [
  { kind: 'Opnames', id: 'o-481', label: 'Teamoverleg 2 oktober', meta: '47:12', href: '#el-app-search' },
  { kind: 'Opnames', id: 'o-470', label: 'Teamoverleg 30 september', meta: '39:05', href: '#el-app-search' },
  { kind: 'Opnames', id: 'o-455', label: 'Overdracht nachtdienst', meta: '12:40', href: '#el-app-search' },
  { kind: 'Woordenlijst', id: 'w-12', label: 'Verblijfsvergunning', meta: 'residence permit', href: '#el-app-search' },
  { kind: 'Acties', id: 'upload', label: 'Nieuwe opname uploaden' },
]

const RECENT = [{ label: 'Recent', items: INDEX.slice(0, 3).map(({ kind: _kind, ...item }) => item) }]

/** The host's half of a search: 400 ms of "server", then the matches per kind. */
function answer(term) {
  const wanted = term.trim().toLowerCase()
  if (!wanted) return RECENT
  const groups = new Map()
  for (const { kind, ...item } of INDEX) {
    if (!item.label.toLowerCase().includes(wanted)) continue
    if (!groups.has(kind)) groups.set(kind, [])
    groups.get(kind).push(item)
  }
  return [...groups].map(([label, items]) => ({ label, items }))
}

function wireSearch(search) {
  search.groups = RECENT
  // `/` is the guide's own search; a specimen opens with its button.
  search.addEventListener('lintje-close', () => (search.open = false))
  search.addEventListener('lintje-search', (event) => {
    search.busy = true
    clearTimeout(search._demoTimer)
    search._demoTimer = setTimeout(() => {
      search.groups = answer(event.detail.query)
      search.busy = false
    }, 400)
  })
}

const CRUMBS = [
  { label: 'Opnames', href: '#opnames' },
  { label: 'Oktober 2026', href: '#oktober' },
  { label: 'Teamoverleg 2 oktober' },
]

const LONG_CRUMBS = [
  { label: 'Opnames', href: '#opnames' },
  { label: '2026', href: '#2026' },
  { label: 'Oktober', href: '#oktober' },
  { label: 'Team Noord', href: '#team-noord' },
  { label: 'Week 40', href: '#week-40' },
  { label: 'Teamoverleg 2 oktober' },
]

function crumbs(stage, items) {
  const element = stage.querySelector('lintje-breadcrumbs')
  element.items = items
  element.addEventListener('lintje-navigate', (event) => {
    event.preventDefault()
    event.stopPropagation()
  })
}

const SUB_NAV = [
  { label: 'Voor al je opnames', items: [{ label: 'Algemeen', href: '#algemeen', active: true }] },
  {
    label: 'Soorten gesprek',
    items: [
      { label: 'Vergadering', href: '#vergadering' },
      { label: 'Hoorzitting', href: '#hoorzitting' },
      { label: 'Briefing', href: '#briefing' },
      { label: 'Interview', href: '#interview' },
      { label: 'Dictaat', href: '#dictaat' },
    ],
  },
]

const SUB_NAV_KINDS = [
  { items: [{ label: 'Overzicht', href: '#overzicht', icon: 'functioneel-tegelweergave', active: true }] },
  {
    items: [
      {
        label: 'Berichten van je behandelaar en de organisatie',
        href: '#berichten',
        icon: 'functioneel-mail',
        badge: { value: 2, label: '2 ongelezen' },
      },
      { label: 'Instellingen', href: '#instellingen', icon: 'functioneel-instellingen' },
      { label: 'Archief', href: '#archief', icon: 'op-kantoor-lade-archiefkast', noAccess: true },
      { label: 'Rapportages', icon: 'op-kantoor-grafiek' },
    ],
  },
]

const SUB_NAV_NESTED = [
  {
    items: [
      { label: 'Algemeen', href: '#algemeen' },
      {
        label: 'Soorten gesprek',
        href: '#soorten',
        items: [
          { label: 'Vergadering', href: '#vergadering' },
          { label: 'Hoorzitting', href: '#hoorzitting', active: true },
          { label: 'Briefing', href: '#briefing' },
        ],
      },
      { label: 'Woordenlijsten', href: '#woordenlijsten' },
    ],
  },
]

const SUB_NAV_PAGE = [
  {
    label: 'Op deze pagina',
    items: [
      { label: 'Wie kan een vergunning aanvragen', href: '#wie' },
      { label: 'Wat u nodig hebt', href: '#nodig' },
      {
        label: 'Zo vraagt u aan',
        href: '#aanvragen',
        items: [
          { label: 'Online aanvragen', href: '#online', active: true },
          { label: 'Op papier aanvragen', href: '#papier' },
        ],
      },
      {
        label: 'Na uw aanvraag',
        href: '#na',
        items: [
          { label: 'Hoe lang het duurt', href: '#termijn' },
          { label: 'Bezwaar maken tegen een besluit over uw aanvraag', href: '#bezwaar' },
        ],
      },
      { label: 'Vragen en contact', href: '#contact' },
    ],
  },
]

const LANGUAGES = [
  { code: 'nl', label: 'Nederlands', href: '#nl' },
  { code: 'en', label: 'English', href: '#en' },
  { code: 'fy', label: 'Frysk', href: '#fy' },
]

/** The host holds the page's language: a choice makes it the current one. */
function languages(stage, current = 'nl') {
  const element = stage.querySelector('lintje-language-nav')
  element.languages = LANGUAGES
  element.current = current
  element.addEventListener('lintje-navigate', (event) => {
    event.preventDefault()
    event.stopPropagation()
  })
  element.addEventListener('lintje-language-change', (event) => (element.current = event.detail.value))
}

/** The host holds the reader's page: a click makes the chosen entry the active one. */
function subNav(stage, groups, action, label = 'Instellingen') {
  const element = stage.querySelector('lintje-sub-nav')
  element.style.maxWidth = '288px'
  element.label = label
  element.groups = groups
  element.action = action
  const mark = (items, href) =>
    items.map((item) => ({
      ...item,
      active: item.href === href,
      ...(item.items ? { items: mark(item.items, href) } : {}),
    }))
  element.addEventListener('lintje-navigate', (event) => {
    event.preventDefault()
    event.stopPropagation()
    element.groups = element.groups.map((group) => ({ ...group, items: mark(group.items, event.detail.href) }))
  })
  element.addEventListener('lintje-action', (event) => event.stopPropagation())
}

export default {
  elements: [
{
      tag: 'lintje-shell',
      wide: true,
      title: 'De schil om een pagina: het menu erboven of ernaast, de naam als h1, paginakop en inhoud',
      specimens: [
        {
          label: 'Menu naast de pagina',
          note: 'Deze stijlgids staat zelf in die schil.',
          html: '<lintje-prose></lintje-prose>',
          setup(stage) {
            stage.querySelector('lintje-prose').html = `
              <p>Met <code>layout: 'side'</code> staat het menu naast de pagina, vast of als smalle balk, met boven de pagina een balk met de naam, “Weergave” en “Delen”. Die schil staat om deze stijlgids zelf; “Weergave” zet het menu ook boven de pagina.</p>
              <p>Met een filterbalk en een menu met cijfers zie je het in <a href="../dashboard/">het dashboard-voorbeeld</a>.</p>`
          },
        },
        {
          label: 'Menu boven de pagina',
          note:
            'De actieve pagina is gemarkeerd en rechts in de balk staan zoeken, ' +
            'meldingen en de gebruiker. Een klik op een pagina maakt die actief.',
          frame: 'page',
          html: `<lintje-shell>
            <lintje-page-header slot="header">
              <lintje-breadcrumbs slot="breadcrumbs"></lintje-breadcrumbs>
              <lintje-button slot="actions" variant="primary">Opslaan</lintje-button>
            </lintje-page-header>
            <p>Hier staat de inhoud van de app, hoogstens 1280 px breed.</p>
          </lintje-shell>`,
          setup(stage) {
            const shell = stage.querySelector('lintje-shell')
            // Room for the open user menu: below the stage the next shell's logo bar covers it.
            shell.style.minHeight = '496px'
            const data = {
              name: 'Transcriptie',
              emblem: emblem(),
              navigation: NAVIGATION,
              user: USER,
              userMenu: USER_MENU,
              version: '2.4.1',
              search: true,
              notifications: NOTIFICATIONS,
            }
            shell.data = data
            stage.querySelector('lintje-page-header').data = {
              title: 'Teamoverleg 2 oktober',
              description: '4:12 · 3 sprekers · geüpload vandaag om 09:14',
            }
            const crumbs = stage.querySelector('lintje-breadcrumbs')
            crumbs.items = [{ label: 'Opnames', href: '#opnames' }, { label: 'Teamoverleg 2 oktober' }]
            // The host decides: the clicked page becomes the active one.
            shell.addEventListener('lintje-navigate', (event) => {
              event.preventDefault()
              shell.data = {
                ...data,
                navigation: NAVIGATION.map((link) => ({ ...link, active: link.href === event.detail.href })),
              }
            })
          },
        },
        {
          label: 'Lichte navigatiebalk',
          note:
            'Met `nav-tone="light"` is de balk wit met de tekst in de primaire kleur en de ' +
            'actieve pagina onderstreept, zoals de huisstijl de navigatiebalk tekent. ' +
            'De logobalk en de rest van de pagina veranderen niet. De paginakop is dan de band ' +
            'in de primaire kleur, met de knoppen in hun omgekeerde kleuren.',
          html: `<lintje-shell nav-tone="light">
            <lintje-language-nav slot="end"></lintje-language-nav>
            <lintje-icon-button slot="end" variant="flat" icon="functioneel-bewerken" label="Bewerk deze pagina"></lintje-icon-button>
            <lintje-page-header slot="header">
              <lintje-breadcrumbs slot="breadcrumbs"></lintje-breadcrumbs>
              <lintje-menu-button slot="actions" split variant="primary" label="Downloaden" action="docx" leading-icon="functioneel-downloaden" accessible-name="Andere manieren om te downloaden" placement="bottom-end"></lintje-menu-button>
            </lintje-page-header>
            <p>Dezelfde schil, met de balk op het oppervlak en de taalkeuze in het slot <code>end</code>.</p>
          </lintje-shell>`,
          setup(stage) {
            const shell = stage.querySelector('lintje-shell')
            shell.style.minHeight = '0'
            languages(stage)
            shell.data = {
              name: 'Transcriptie',
              emblem: emblem(),
              navigation: NAVIGATION,
              user: USER,
              userMenu: USER_MENU,
              search: true,
              notifications: NOTIFICATIONS,
            }
            stage.querySelector('lintje-page-header').data = { title: 'Teamoverleg 2 oktober' }
            stage.querySelector('lintje-breadcrumbs').items = [{ label: 'Opnames', href: '#opnames' }, { label: 'Teamoverleg 2 oktober' }]
            const download = stage.querySelector('lintje-menu-button')
            download.items = [
              { value: 'pdf', label: 'PDF', hint: '.pdf' },
              { value: 'audio', label: 'Audio', hint: '.m4a' },
            ]
            download.addEventListener('lintje-action', (event) => event.stopPropagation())
          },
        },
        {
          label: 'Naam en zoekveld op een balk',
          note:
            'Met `name-bar` krijgt een website haar naam groot in een balk in de primaire kleur, met het ' +
            'zoekveld open. Het menu eronder is licht en de paginakop is geen band. Zoeken stuurt ' +
            '`lintje-search-submit`. Een pagina met `external` opent in een nieuw tabblad, met het teken.',
          html: `<lintje-shell name-bar>
            <lintje-language-nav slot="end"></lintje-language-nav>
            <lintje-page-header slot="header">
              <lintje-breadcrumbs slot="breadcrumbs"></lintje-breadcrumbs>
            </lintje-page-header>
            <p>De naam en het zoekveld scrollen met het logo weg; het menu blijft staan.</p>
          </lintje-shell>`,
          setup(stage) {
            const shell = stage.querySelector('lintje-shell')
            shell.style.minHeight = '0'
            languages(stage)
            shell.data = {
              name: 'Groene Straten',
              emblem: emblem(),
              navigation: [
                { label: 'Home', href: '#home' },
                { label: 'Onderwerpen', href: '#onderwerpen', active: true },
                { label: 'Nieuws', href: '#nieuws' },
                { label: 'Contact', href: '#contact' },
                { label: 'Overheid.nl', href: 'https://www.overheid.nl', external: true },
              ],
              search: true,
            }
            stage.querySelector('lintje-page-header').data = { title: 'Regenwater opvangen' }
            stage.querySelector('lintje-breadcrumbs').items = [{ label: 'Home', href: '#home' }, { label: 'Onderwerpen', href: '#onderwerpen' }]
          },
        },
        {
          label: 'Naambalk op een telefoon',
          note: 'De ene balk onder het logo draagt de naam in dezelfde kleur, en zoeken is er een icoon.',
          frame: true,
          phone: true,
          html: `<lintje-shell name-bar>
            <lintje-page-header slot="header"></lintje-page-header>
            <p>Inhoud van de pagina.</p>
          </lintje-shell>`,
          setup(stage) {
            stage.querySelector('lintje-shell').data = {
              name: 'Groene Straten',
              emblem: emblem(),
              navigation: [{ label: 'Onderwerpen', href: '#onderwerpen', active: true }],
              search: true,
            }
            stage.querySelector('lintje-page-header').data = { title: 'Regenwater opvangen' }
          },
        },
        {
          label: 'Smalle paginakop',
          note:
            'Met `narrow` staat de band van de paginakop binnen de marges, in de kolom van de inhoud, ' +
            'met in de nieuwe huisstijl de ene afgeronde hoek rechtsboven. Zonder loopt hij van rand ' +
            'tot rand en is hij recht.',
          html: `<lintje-shell nav-tone="light">
            <lintje-page-header slot="header" narrow>
              <lintje-breadcrumbs slot="breadcrumbs"></lintje-breadcrumbs>
              <lintje-button slot="actions" variant="primary">Nieuwe opname</lintje-button>
            </lintje-page-header>
            <p>De band staat in de kolom van de inhoud, gelijk met deze tekst.</p>
          </lintje-shell>`,
          setup(stage) {
            const shell = stage.querySelector('lintje-shell')
            shell.style.minHeight = '0'
            shell.data = { name: 'Transcriptie', emblem: emblem(), navigation: NAVIGATION, user: USER }
            stage.querySelector('lintje-page-header').data = {
              title: 'Opnames',
              description: 'Alle opnames van het team, de nieuwste bovenaan.',
            }
            stage.querySelector('lintje-breadcrumbs').items = [{ label: 'Start', href: '#start' }]
          },
        },
        {
          label: 'Tabs en filterbalk onder elkaar',
          note:
            'Een paginakop met tabs plakt met zijn tabrij onder de balk; een filterbalk plakt ' +
            'daar weer direct onder, met één lijn ertussen. Scrol in de pagina.',
          frame: 'page',
          html: `<lintje-shell>
            <lintje-page-header slot="header">
              <lintje-tabs slot="tabs"></lintje-tabs>
            </lintje-page-header>
            <lintje-filter-bar slot="full"></lintje-filter-bar>
            ${'<p>Een regel van de pagina, om te scrollen.</p>'.repeat(40)}
          </lintje-shell>`,
          setup(stage) {
            stage.querySelector('lintje-shell').data = { name: 'Transcriptie', emblem: emblem(), navigation: NAVIGATION, user: USER }
            stage.querySelector('lintje-page-header').data = {
              title: 'Opnames',
              description: 'Alle opnames van het team, de nieuwste bovenaan.',
            }
            stage.querySelector('lintje-tabs').tabs = [
              { value: 'alle', label: 'Alle opnames', href: '#alle' },
              { value: 'mijn', label: 'Mijn opnames', href: '#mijn' },
            ]
            stage.querySelector('lintje-filter-bar').data = {
              open: false,
              filters: [
                {
                  key: 'period',
                  label: 'Periode',
                  kind: 'select',
                  value: 'week',
                  default: 'week',
                  options: [
                    { value: 'week', label: 'Deze week' },
                    { value: 'month', label: 'Deze maand' },
                  ],
                },
              ],
            }
          },
        },
        {
          label: 'Tabbalk op een telefoon',
          note:
            'Met `mobile-tabs` staan onder 768 px de losse pagina’s als tabs onderaan, Menu als ' +
            'laatste; de groep Beheer zit in het paneel van Menu. Uploaden heeft `action`: een ' +
            'knop die `lintje-action` stuurt. Breder staan dezelfde ingangen in de balk bovenaan.',
          // In a page of its own, 390 px wide: the tabs are `position: fixed` and only below 768 px.
          frame: true,
          phone: true,
          html: `<lintje-shell mobile-tabs>
            <lintje-page-header slot="header"></lintje-page-header>
            <p>De tabs staan onderaan het scherm, onder de duim.</p>
          </lintje-shell>`,
          setup(stage) {
            const shell = stage.querySelector('lintje-shell')
            shell.style.minHeight = '0'
            shell.data = { name: 'Transcriptie', emblem: emblem(), navigation: TABBED, user: USER, userMenu: USER_MENU, search: true }
            stage.querySelector('lintje-page-header').data = { title: 'Opnames' }
            followTabs(shell)
          },
        },
        {
          label: 'Tabbalk met Menu open',
          note:
            'Het paneel van Menu opent als blad van onderen, achter de tabs door, en draagt alle ' +
            'pagina’s, ook die een tab zijn; de tab leest Sluiten. Wat van elders komt, bedekt de tabs.',
          frame: true,
          phone: true,
          html: `<lintje-shell mobile-tabs>
            <lintje-page-header slot="header"></lintje-page-header>
            <p>Het paneel staat open.</p>
          </lintje-shell>`,
          setup(stage) {
            const shell = stage.querySelector('lintje-shell')
            shell.style.minHeight = '0'
            shell.data = { name: 'Transcriptie', emblem: emblem(), navigation: TABBED, user: USER, userMenu: USER_MENU, search: true }
            stage.querySelector('lintje-page-header').data = { title: 'Opnames' }
            followTabs(shell)
            shell.updateComplete.then(() => (shell.menuOpen = true))
          },
        },
        {
          label: 'Tabbalk met Meldingen en Jij',
          note:
            'Met `tab-parts="notifications user menu"` staan de bel en jouw menu als tab onderaan ' +
            'en niet in de balk bovenaan; jouw menu opent als blad van onderen. Een pagina dieper ' +
            '(`back`) draagt de balk Terug voor de titel.',
          frame: true,
          phone: true,
          html: `<lintje-shell mobile-tabs tab-parts="notifications user menu">
            <lintje-page-header slot="header"></lintje-page-header>
            <p>De bel en jij staan onderaan.</p>
          </lintje-shell>`,
          setup(stage) {
            const shell = stage.querySelector('lintje-shell')
            shell.style.minHeight = '0'
            shell.data = {
              name: 'Transcriptie',
              emblem: emblem(),
              navigation: TABBED,
              user: USER,
              userMenu: USER_MENU,
              search: true,
              notifications: NOTIFICATIONS,
              back: { href: '#opnames', label: 'Terug naar Opnames' },
            }
            stage.querySelector('lintje-page-header').data = { title: 'Teamoverleg 2 oktober' }
            followTabs(shell)
          },
        },
        phoneSheet(
          'Menu op een telefoon',
          'Zonder tabs opent Menu in de balk een blad van onderen, zo hoog als wat erin staat, met ' +
            'een sluier erboven. De balk ligt onder de sluier; het blad sluit met zijn eigen knop.',
          (shell) => (shell.menuOpen = true),
        ),
        phoneSheet(
          'Meldingen op een telefoon',
          'De bel in de balk opent hetzelfde blad van onderen, over de pagina.',
          (shell) => {
            // Wider than a phone, as the style guide's tests draw it too, the bar is another.
            const part = shell.renderRoot.querySelector('.lintje-mobile-header lintje-notifications, lintje-notifications')
            if (part) part.open = true
          },
        ),
        phoneSheet(
          'Jij op een telefoon',
          'De avatar in de balk opent jouw menu als blad van onderen.',
          (shell) => {
            // Wider than a phone, as the style guide's tests draw it too, the bar is another.
            const part = shell.renderRoot.querySelector('.lintje-mobile-header lintje-user-menu, lintje-user-menu')
            if (part) part.open = true
          },
        ),
        phoneSheet(
          'Weergave op een telefoon',
          'Weergave opent uit het paneel van Menu als blad van onderen, over het menu.',
          (shell) => {
            shell.menuOpen = true
            shell.viewOpen = true
          },
        ),
        phoneSheet(
          'Delen op een telefoon',
          'Delen opent uit het paneel van Menu als blad van onderen; de QR-code staat er niet in.',
          (shell) => {
            shell.menuOpen = true
            shell.shareOpen = true
          },
        ),
        {
          label: 'Lichte rail',
          note:
            'Naast de pagina is het lichte menu de side navigation van de huisstijl: wit met een ' +
            'lijn ernaast, de pagina van de lezer vet in de waas met de accentlijn als rand, een ' +
            'rij onder de aanwijzer gevuld in de primaire kleur. De kop met het lint verandert niet.',
          html: `<lintje-shell nav-tone="light">
            <lintje-page-header slot="header"></lintje-page-header>
            <p>Wijs een rij in het menu aan.</p>
          </lintje-shell>`,
          setup(stage) {
            const shell = stage.querySelector('lintje-shell')
            shell.data = {
              name: 'Transcriptie',
              layout: 'side',
              emblem: emblem(),
              navigation: withIcons(GROUPED),
              user: USER,
              userMenu: USER_MENU,
              version: '2.4.1',
            }
            stage.querySelector('lintje-page-header').data = { title: 'Woordenlijst' }
          },
        },
        {
          label: 'Gebruiker in de voet',
          note:
            'Naast de pagina is de voet van het menu de knop van het gebruikersmenu. ' +
            'Het menu opent erboven: de naam met “Afmelden” ernaast, de rijen van de host en de versie.',
          frame: 'page',
          html: `<lintje-shell>
            <lintje-page-header slot="header"></lintje-page-header>
            <p>Klik op de naam onderaan het menu.</p>
          </lintje-shell>`,
          setup(stage) {
            const shell = stage.querySelector('lintje-shell')
            shell.data = {
              name: 'Transcriptie',
              layout: 'side',
              emblem: emblem(),
              navigation: withIcons(NAVIGATION),
              user: USER,
              userMenu: USER_MENU,
              version: '2.4.1',
            }
            stage.querySelector('lintje-page-header').data = { title: 'Opnames' }
          },
        },
        {
          label: 'Groep met submenu',
          note:
            'Klik op “Beheer” of wijs het aan. Buiten productie toont de balk de ' +
            'omgeving, hier Acceptatie.',
          frame: 'page',
          html: `<lintje-shell>
            <lintje-page-header slot="header"></lintje-page-header>
            <p>Het submenu ligt over de pagina; Escape of een klik hierbuiten sluit het.</p>
          </lintje-shell>`,
          setup(stage) {
            const shell = stage.querySelector('lintje-shell')
            shell.style.minHeight = '496px'
            const data = {
              name: 'Transcriptie',
              emblem: emblem(),
              environment: 'Acceptatie',
              navigation: GROUPED,
              user: USER,
              userMenu: USER_MENU,
              version: '2.4.1',
            }
            shell.data = data
            stage.querySelector('lintje-page-header').data = { title: 'Woordenlijst' }
            const mark = (entry, href) =>
              entry.links
                ? { ...entry, links: entry.links.map((link) => mark(link, href)) }
                : { ...entry, active: entry.href === href }
            shell.addEventListener('lintje-navigate', (event) => {
              event.preventDefault()
              shell.data = { ...data, navigation: GROUPED.map((entry) => mark(entry, event.detail.href)) }
            })
          },
        },
        {
          label: 'Items zonder pagina of toegang',
          note:
            'Een item zonder pagina is in de balk gedempt (een schermlezer hoort “niet beschikbaar”) ' +
            'en zegt het in het submenu onder zijn label; een item zonder toegang heeft het slotje. ' +
            'Onder 768 px staan ze als tabs onderaan, zonder toegang doorgestreept, met het slotje op de hoek van het icoon; zonder pagina alleen gedempt. ' +
            'Open “Beheer” voor het submenu.',
          // In its own page: below 768 px the tab bar is fixed to the bottom of the window.
          frame: 'page',
          html: `<lintje-shell mobile-tabs>
            <lintje-page-header slot="header"></lintje-page-header>
            <p>Rapporten en Sjablonen hebben nog geen pagina; Archief en Instellingen zijn niet toegankelijk.</p>
          </lintje-shell>`,
          setup(stage) {
            const shell = stage.querySelector('lintje-shell')
            shell.style.minHeight = '496px'
            shell.data = {
              name: 'Transcriptie',
              emblem: emblem(),
              navigation: UNAVAILABLE,
              user: USER,
              userMenu: USER_MENU,
              version: '2.4.1',
            }
            stage.querySelector('lintje-page-header').data = { title: 'Opnames' }
            shell.addEventListener('lintje-navigate', (event) => event.preventDefault())
          },
        },
        {
          label: 'Weergave en delen',
          note: '“Weergave” en “Delen” zijn de instellingen van de lezer; de host bewaart ze.',
          frame: 'page',
          html: `<lintje-shell>
            <lintje-page-header slot="header"></lintje-page-header>
            <p>Een keuze in “Weergave” stuurt <code>lintje-view-change</code>; de host bewaart hem en geeft hem terug in <code>view</code>.</p>
          </lintje-shell>`,
          setup(stage) {
            const shell = stage.querySelector('lintje-shell')
            shell.style.minHeight = '420px'
            const data = {
              name: 'Transcriptie',
              emblem: emblem(),
              navigation: NAVIGATION,
              view: { mode: 'system' },
              share: true,
              user: USER,
            }
            shell.data = data
            stage.querySelector('lintje-page-header').data = { title: 'Opnames' }
            // The host holds the setting; here it only marks the choice, the page keeps its own mode.
            shell.addEventListener('lintje-view-change', (event) => {
              shell.data = { ...shell.data, view: { ...shell.data.view, ...event.detail } }
            })
          },
        },
        {
          label: 'Met een hero',
          note: 'De hero in het slot `full` loopt van rand tot rand; de inhoud blijft in de kolom.',
          frame: 'page',
          html: `<lintje-shell>
            <lintje-hero slot="full" heading="Wat wil je vertalen?" intro="Typ een tekst, upload een document of voer een live gesprek."></lintje-hero>
            <p>De inhoud staat onder de hero, in de kolom van hoogstens 1280 px.</p>
          </lintje-shell>`,
          setup(stage) {
            const shell = stage.querySelector('lintje-shell')
            shell.style.minHeight = '0'
            shell.data = { name: 'Vertalen', emblem: emblem(), navigation: [], user: USER, userMenu: USER_MENU }
          },
        },
        {
          label: 'Zonder de onderdelen rechts',
          note: 'De balk heeft geen zoeken, meldingen of gebruiker. Een lange naam wordt afgekapt.',
          frame: 'page',
          html: '<lintje-shell><p>Een app zonder de onderdelen rechts in de balk.</p></lintje-shell>',
          setup(stage) {
            const shell = stage.querySelector('lintje-shell')
            shell.style.minHeight = '0'
            shell.data = { name: 'Registratie en afhandeling van meldingen in de openbare ruimte', navigation: NAVIGATION }
          },
        },
        ...[
          { label: 'Voet van het vaste zijmenu', menu: 'pinned', user: USER },
          { label: 'Voet van het zijmenu met een foto', menu: 'pinned', user: USER_PHOTO },
          { label: 'Voet in de rail', menu: 'unpinned', user: USER },
          { label: 'Voet in de rail met een foto', menu: 'unpinned', user: USER_PHOTO },
        ].map(({ label, menu, user }) => ({
          label,
          // The foot of the menu beside the page as from 1440 px, at any window.
          frameWidth: 1440,
          note:
            (menu === 'pinned'
              ? 'Vanaf 1440 px: het rondje zo hoog als naam en functie samen. Smaller is het de rail.'
              : 'Alleen het rondje, midden in de rail. Wijs de rail aan: hij klapt uit en naam en ' +
                'functie vervagen in.') + ' Het kader tekent de schil op 1440 px, verkleind tot de kolom.',
          frame: 'page',
          html: `<lintje-shell>
            <lintje-page-header slot="header"></lintje-page-header>
            <p>De gebruiker staat onderaan het menu.</p>
          </lintje-shell>`,
          setup(stage) {
            const shell = stage.querySelector('lintje-shell')
            shell.data = {
              name: 'Transcriptie',
              layout: 'side',
              menu,
              emblem: emblem(),
              navigation: withIcons(NAVIGATION),
              user,
              logout: { href: '#el-shell', token: 'demo-token' },
            }
            stage.querySelector('lintje-page-header').data = { title: 'Opnames' }
          },
        })),
        {
          label: 'Voet met een lange naam en functie',
          note:
            'Naam en functie staan elk op één regel met een beletselteken en geven de hele tekst bij de aanwijzer. ' +
            'Onder de focus van het toetsenbord lopen ze door.',
          html: `<lintje-shell>
            <lintje-page-header slot="header"></lintje-page-header>
            <p>De gebruiker staat onderaan het menu.</p>
          </lintje-shell>`,
          setup(stage) {
            const shell = stage.querySelector('lintje-shell')
            shell.data = {
              name: 'Transcriptie',
              layout: 'side',
              menu: 'pinned',
              emblem: emblem(),
              navigation: withIcons(NAVIGATION),
              user: LONG_USER,
              logout: { href: '#el-shell', token: 'demo-token' },
            }
            stage.querySelector('lintje-page-header').data = { title: 'Opnames' }
          },
        },
      ],
    },
{
      tag: 'lintje-page-header',
      wide: true,
      title: 'Kop van een pagina: titel, toelichting, peilmoment en bron, kruimelpad en acties',
      specimens: [
        {
          label: 'Met toelichting en meer-link',
          html: '<lintje-page-header></lintje-page-header>',
          setup: (stage) => {
            stage.querySelector('lintje-page-header').data = {
              kicker: 'Dashboard Vergunningen',
              title: 'Overzicht',
              description: 'Aanvragen, wachttijden en afwijzingen bij de loketten, per regio en loket.',
              asOf: `${meta.as_of.date} ${meta.as_of.time}`,
              source: meta.as_of.source,
              more: { href: '#uitleg' },
            }
          },
        },
        {
          label: 'Met de soort op een kleurvlak',
          note:
            'Met `icon` staat de soort voor de titel; met `iconColor` op een vlak in een ' +
            'datakleur, en `iconLabel` noemt de soort.',
          html: '<lintje-page-header></lintje-page-header>',
          setup: (stage) => {
            stage.querySelector('lintje-page-header').data = {
              title: 'Vergunning voor een dakkapel',
              description: 'Kade 12 · binnengekomen op 3 maart',
              icon: 'op-kantoor-document-blanco',
              iconColor: 'sky-blue',
              iconLabel: 'Aanvraag',
            }
          },
        },
        {
          label: 'Met een potlood bij de titel',
          note:
            'Het attribuut `editable` toont het potlood bij aanwijzen of focus; ' +
            'daarmee wijzig je de naam.',
          html: '<lintje-page-header editable></lintje-page-header>',
          setup: (stage) => {
            stage.querySelector('lintje-page-header').data = { title: 'Teamoverleg 2 oktober', description: 'Vergadering · 4:12 · 3 sprekers' }
          },
        },
        {
          label: 'Met kruimelpad en acties',
          note: 'In de app-schil staat de kop zonder vlak.',
          html: `<lintje-page-header>
            <lintje-breadcrumbs slot="breadcrumbs"></lintje-breadcrumbs>
            <lintje-button slot="actions" variant="secondary">Exporteren</lintje-button>
            <lintje-button slot="actions" variant="primary">Opslaan</lintje-button>
          </lintje-page-header>`,
          setup: (stage) => {
            stage.querySelector('lintje-breadcrumbs').items = [
              { label: 'Opnames', href: '#opnames' },
              { label: 'Teamoverleg 2 oktober' },
            ]
            stage.querySelector('lintje-page-header').data = {
              title: 'Teamoverleg 2 oktober',
              description: '4:12 · 3 sprekers · geüpload vandaag om 09:14',
            }
          },
        },
        {
          label: 'Met vier acties',
          note: 'Wat niet op één regel past, gaat in “Meer”; de laatste knop blijft staan.',
          html: `<lintje-page-header>
            <lintje-button slot="actions" variant="secondary">Exporteren</lintje-button>
            <lintje-button slot="actions" variant="secondary">Delen</lintje-button>
            <lintje-button slot="actions" variant="danger">Verwijderen</lintje-button>
            <lintje-button slot="actions" variant="primary">Opslaan</lintje-button>
          </lintje-page-header>`,
          setup: (stage) => {
            stage.querySelector('lintje-page-header').data = {
              title: 'Teamoverleg 2 oktober',
              description: '4:12 · 3 sprekers · geüpload vandaag om 09:14',
            }
          },
        },
      ],
    },
    {
      tag: 'lintje-breadcrumbs',
      title: 'Het kruimelpad, los van de paginakop',
      specimens: [
        {
          label: 'Rust',
          note: 'Wijs een link aan of geef hem focus.',
          html: '<lintje-breadcrumbs></lintje-breadcrumbs>',
          setup: (stage) => crumbs(stage, CRUMBS),
        },
        {
          label: 'Ingekort bij meer dan vier niveaus',
          html: '<lintje-breadcrumbs></lintje-breadcrumbs>',
          setup: (stage) => crumbs(stage, LONG_CRUMBS),
        },
      ],
    },
    {
      tag: 'lintje-sub-nav',
      title: 'Het submenu naast de inhoud, ook als inhoudsopgave van een pagina; onder 768 px één knop die de lijst openklapt',
      specimens: [
        {
          label: 'Groepen en een actie',
          note:
            'De groepen hebben een label, de huidige pagina is gemarkeerd en er ' +
            'staat een actie bij.',
          html: '<lintje-sub-nav></lintje-sub-nav>',
          setup: (stage) => subNav(stage, SUB_NAV, { label: 'Nieuw soort gesprek', value: 'nieuw' }),
        },
        {
          label: 'Soorten links',
          note:
            'Er staan links met een icoon, een teller en een lange tekst, een ' +
            'zonder toegang en een zonder pagina.',
          html: '<lintje-sub-nav></lintje-sub-nav>',
          setup: (stage) => subNav(stage, SUB_NAV_KINDS),
        },
        {
          label: 'Tweede laag',
          note: 'De laag op het pad van de huidige pagina staat open.',
          html: '<lintje-sub-nav></lintje-sub-nav>',
          setup: (stage) => subNav(stage, SUB_NAV_NESTED),
        },
        {
          label: 'Alle niveaus open',
          note:
            'Het attribuut `expanded` opent alle niveaus. Zo toont het de ' +
            'secties van een lange pagina, als ankers.',
          html: '<lintje-sub-nav expanded></lintje-sub-nav>',
          setup: (stage) => subNav(stage, SUB_NAV_PAGE, undefined, 'Op deze pagina'),
        },
      ],
    },
    {
      tag: 'lintje-hero',
      wide: true,
      title: 'De openingsband van een startpagina: grote titel, inleiding en één weg verder',
      specimens: [
        {
          label: 'Rust',
          note: 'De hero heeft een titel, een inleiding en een link verder.',
          html: `<lintje-hero heading="Wat wil je vertalen?" intro="Typ of spreek een tekst in, upload een document, of voer een gesprek dat live wordt vertaald." action="Of start een live gesprek" href="#live"></lintje-hero>`,
          setup(stage) {
            stage.querySelector('lintje-hero').addEventListener('lintje-navigate', (event) => event.preventDefault())
          },
        },
        {
          label: 'Een opname die loopt',
          note:
            'Het slot `status` zet de status boven de titel, het slot `panel` ' +
            'wat er gezegd wordt ernaast.',
          html: `<lintje-hero heading="Weekendbezetting en sleutels" intro="Op je telefoon · Vergadering · gestart om 14:02">
            <lintje-badge slot="status" tone="live">Neemt op</lintje-badge>
            <lintje-cells columns="3" surface></lintje-cells>
            <lintje-button variant="primary">Meelezen</lintje-button>
            <lintje-tile slot="panel" heading="Wat er nu gezegd wordt"><p>Die haal ik vrijdag op, dan liggen ze zaterdag klaar.</p></lintje-tile>
          </lintje-hero>`,
          setup(stage) {
            stage.querySelector('lintje-cells').items = [
              { label: 'Looptijd', value: '12:04', large: true, icon: 'functioneel-klok' },
              { label: 'Geluid', value: 'Goed', icon: 'beeld-en-geluid-microfoon', meter: { level: 0.6 } },
              { label: 'Verbinding', value: 'Goed', detail: '1 seconde achter', icon: 'functioneel-smartphone', meter: { level: 1, steps: 4, tone: 'success' } },
            ]
          },
        },
        {
          label: 'Met een beeld ernaast',
          note: 'Het slot `aside` zet een beeld naast de tekst; onder 1024 px valt het weg.',
          html: `<lintje-hero heading="Wat zoek je?" intro="Stel je vraag in gewone taal. De catalogus zoekt in alle producten, ook die waar je nog geen toegang toe hebt." action="Of blader door de hele catalogus" href="#catalogus">
            <lintje-icon slot="aside" name="communicatie-tekstballonnen-met-vraagteken" size="160"></lintje-icon>
          </lintje-hero>`,
          setup(stage) {
            stage.querySelector('lintje-hero').addEventListener('lintje-navigate', (event) => event.preventDefault())
          },
        },
        {
          label: 'Als paginakop',
          note:
            'Met `tone="primary"` is de hero de kop van een werkpagina: kruimelpad, titel en ' +
            'inleiding in wit op de primaire kleur. De band loopt van rand tot rand en is daarom recht: ' +
            'de huisstijl rondt nooit een vlak dat van de pagina afloopt.',
          html: `<div data-style-version="new" data-style-new-corner="round">
            <lintje-hero tone="primary" heading="Aanvragen en wachttijden" intro="Alle cijfers over de loketten, per regio en per soort loket, bijgewerkt tot vanochtend.">
              <lintje-breadcrumbs slot="breadcrumbs"></lintje-breadcrumbs>
            </lintje-hero>
          </div>`,
          setup(stage) {
            crumbs(stage, [{ label: 'Home', href: '#home' }, { label: 'Cijfers', href: '#cijfers' }, { label: 'Aanvragen en wachttijden' }])
          },
        },
        {
          label: 'Smal binnen de marges',
          note:
            'Met `narrow` staat de band binnen de marges van de pagina, in de kolom van de inhoud, ' +
            'en draagt hij in de nieuwe huisstijl de ene afgeronde hoek rechtsboven (`--radius-corner`, ' +
            'op een telefoon een halve lint). Kies hem alleen als de band minstens drie keer zo hoog is ' +
            'als de hoek.',
          html: `<div data-style-version="new" data-style-new-corner="round">
            <lintje-hero tone="primary" narrow heading="Aanvragen en wachttijden" intro="Alle cijfers over de loketten, per regio en per soort loket, bijgewerkt tot vanochtend.">
              <lintje-breadcrumbs slot="breadcrumbs"></lintje-breadcrumbs>
            </lintje-hero>
          </div>`,
          setup(stage) {
            crumbs(stage, [{ label: 'Home', href: '#home' }, { label: 'Cijfers', href: '#cijfers' }])
          },
        },
        {
          label: 'Met een foto erachter',
          note:
            'Het slot `backdrop` neemt één foto met alt-tekst, die de band vult. De tekst staat nooit ' +
            'op de foto, maar in een blok linksonder erop: wit, tenzij de hero primair is. Met ' +
            '`object-position` op de eigen img kiest de host wat in beeld blijft. Op een telefoon ' +
            'staat de foto boven het blok.',
          html: `<lintje-hero tone="wash" heading="Cijfers over de dienstverlening" intro="Aanvragen, wachttijden en afwijzingen bij de loketten, per regio en per soort loket." action="Naar het dashboard" href="#dashboard">
            <img slot="backdrop" src="../catalogus/media/dashboard-3.webp" alt="Het dashboard met de aanvragen uit het buitenland op een kaart">
          </lintje-hero>`,
          setup(stage) {
            stage.querySelector('lintje-hero').addEventListener('lintje-navigate', (event) => event.preventDefault())
          },
        },
        {
          label: 'Foto met een linklijst',
          note:
            'Zonder `heading` is het blok op de foto smal en staat het los: voor een `lintje-link-list` ' +
            'met een eigen kop. Op een telefoon staat de foto boven het blok.',
          html: `<lintje-hero tone="wash">
            <img slot="backdrop" src="../contentwebsite/media/straat.svg" alt="Een rij huizen met groene daken en bomen langs de straat">
            <lintje-link-list heading="Direct naar" level="2"></lintje-link-list>
          </lintje-hero>`,
          setup(stage) {
            const list = stage.querySelector('lintje-link-list')
            list.items = [
              { label: 'Subsidie aanvragen', href: '#subsidie' },
              { label: 'Een boom melden', href: '#boom' },
              { label: 'Veelgestelde vragen', href: '#vragen' },
              { label: 'Nieuws', href: '#nieuws' },
            ]
            list.addEventListener('lintje-navigate', (event) => event.preventDefault())
          },
        },
        {
          label: 'Foto met een blok in de primaire kleur',
          note:
            'Met `tone="primary"` is het blok op de foto de primaire kleur, met in de nieuwe huisstijl ' +
            'de ene afgeronde hoek rechtsboven. De foto loopt van rand tot rand en is dus recht.',
          html: `<lintje-hero tone="primary" heading="Aanvragen en wachttijden" intro="Alle cijfers over de loketten, per regio en per soort loket, bijgewerkt tot vanochtend.">
            <img slot="backdrop" src="../catalogus/media/dashboard.webp" alt="Het overzicht van het dashboard met de kerncijfers">
            <lintje-breadcrumbs slot="breadcrumbs"></lintje-breadcrumbs>
          </lintje-hero>`,
          setup(stage) {
            crumbs(stage, [{ label: 'Home', href: '#home' }, { label: 'Cijfers', href: '#cijfers' }, { label: 'Aanvragen en wachttijden' }])
          },
        },
        {
          label: 'Foto smal binnen de marges',
          note:
            'Met `narrow` staat de foto binnen de marges en draagt hij de ene afgeronde hoek ' +
            'rechtsboven. Het blok is dan recht: nooit een hoek in een vlak met een hoek.',
          html: `<lintje-hero tone="primary" narrow heading="Aanvragen en wachttijden" intro="Alle cijfers over de loketten, per regio en per soort loket, bijgewerkt tot vanochtend.">
            <img slot="backdrop" src="../catalogus/media/dashboard.webp" alt="Het overzicht van het dashboard met de kerncijfers">
          </lintje-hero>`,
        },
        {
          label: 'Met tabs over de onderrand',
          note: 'Het slot `overlap` legt grote tabs half over de onderrand.',
          html: `<lintje-hero heading="Wat wil je vertalen?" intro="Je ziet de vertaling meteen.">
            <lintje-tabs slot="overlap" variant="panel" label="Wat wil je vertalen?">
              <p slot="tekst">Het tekstvak en de vertaling.</p>
              <p slot="document">Sleep een document hierheen.</p>
              <p slot="live">Druk op de knop van je taal.</p>
            </lintje-tabs>
          </lintje-hero>`,
          setup(stage) {
            const element = stage.querySelector('lintje-tabs')
            element.tabs = [
              { value: 'tekst', label: 'Tekst', icon: 'communicatie-tekstballon-met-potlood', hint: 'Typ, plak of spreek in' },
              { value: 'document', label: 'Document', icon: 'op-kantoor-document-blanco', hint: 'PDF, Word of tekst' },
              { value: 'live', label: 'Live gesprek', icon: 'beeld-en-geluid-microfoon', hint: 'Praat met elkaar', badge: 'Nieuw' },
            ]
            element.addEventListener('lintje-tab-change', (event) => (element.value = event.detail.value))
          },
        },
      ],
    },
    {
      tag: 'lintje-footer',
      wide: true,
      title: 'De voet van een site of applicatie: wat het is, kolommen met links en de vaste links',
      specimens: [
        {
          label: 'Met kolommen en vaste links',
          note: 'Bovenaan zegt een regel wat het is, daaronder staan kolommen met links.',
          html: '<lintje-footer></lintje-footer>',
          setup(stage) {
            const footer = stage.querySelector('lintje-footer')
            footer.data = {
              tagline: 'Datacatalogus — het dataplatform van de organisatie',
              columns: [
                { heading: 'Catalogus', links: [{ label: 'Dataproducten', href: '#el-footer' }, { label: 'AI-diensten', href: '#el-footer' }, { label: 'Dashboards', href: '#el-footer' }] },
                { heading: 'Over het platform', links: [{ label: 'Wat is het dataplatform?', href: '#el-footer' }, { label: 'Een product aanmelden', href: '#el-footer' }] },
                { heading: 'Hulp', links: [{ label: 'Contact', href: '#el-footer' }, { label: 'Storingen', href: '#el-footer' }] },
              ],
              links: [{ label: 'Privacy', href: '#el-footer' }, { label: 'Toegankelijkheid', href: '#el-footer' }, { label: 'Cookies', href: '#el-footer' }],
              note: 'Versie 1.0.0',
            }
            footer.addEventListener('lintje-navigate', (event) => event.preventDefault())
          },
        },
        {
          label: 'Compact',
          note:
            'Met `compact` is de voet die van een formulier of een taakpagina: de ' +
            'regel en de vaste links op één rij, op het lichte vlak; kolommen tekent hij niet.',
          html: '<lintje-footer compact></lintje-footer>',
          setup(stage) {
            const footer = stage.querySelector('lintje-footer')
            footer.data = {
              tagline: 'Datacatalogus — het dataplatform van de organisatie',
              links: [{ label: 'Privacy', href: '#el-footer' }, { label: 'Toegankelijkheid', href: '#el-footer' }, { label: 'Cookies', href: '#el-footer' }],
              note: 'Versie 1.0.0',
            }
            footer.addEventListener('lintje-navigate', (event) => event.preventDefault())
          },
        },
        {
          label: 'Naar boven en een link naar buiten',
          note:
            'Met `back-to-top` eindigt de onderste rij in "Naar boven", voor een site met lange ' +
            'pagina\'s. Een link met `external` opent in een nieuw tabblad en draagt het teken.',
          html: '<lintje-footer back-to-top></lintje-footer>',
          setup(stage) {
            const footer = stage.querySelector('lintje-footer')
            footer.data = {
              columns: [
                { heading: 'Service', links: [{ label: 'Contact', href: '#el-footer' }, { label: 'Overheid.nl', href: 'https://www.overheid.nl', external: true }] },
              ],
              links: [{ label: 'Privacy', href: '#el-footer' }, { label: 'Toegankelijkheid', href: '#el-footer' }],
            }
            footer.addEventListener('lintje-navigate', (event) => event.preventDefault())
          },
        },
        {
          label: 'Alleen de vaste links',
          html: '<lintje-footer></lintje-footer>',
          setup(stage) {
            const footer = stage.querySelector('lintje-footer')
            footer.data = { links: [{ label: 'Privacy', href: '#el-footer' }, { label: 'Toegankelijkheid', href: '#el-footer' }] }
            footer.addEventListener('lintje-navigate', (event) => event.preventDefault())
          },
        },
      ],
    },
    {
      tag: 'lintje-user-menu',
      title: 'De avatar met het menu van de gebruiker',
      specimens: [
        {
          label: 'Rust',
          note: 'Klik op de avatar om het menu te openen.',
          html: `<span style="${BAR}"><lintje-user-menu version="2.4.1"></lintje-user-menu></span>`,
          setup(stage) {
            const menu = stage.querySelector('lintje-user-menu')
            menu.user = USER
            menu.items = USER_MENU
          },
        },
        {
          label: 'Open',
          note: 'Open neemt de knop de hovervulling en draait de chevron.',
          // A page of 1024 px: the menu of the bar at every width of the guide, never a sheet over it.
          frame: 'page',
          frameWidth: 1024,
          html: `<div class="guide__row" style="padding: var(--space-6)"><span style="${BAR}"><lintje-user-menu version="2.4.1" open></lintje-user-menu></span></div>`,
          setup(stage) {
            const menu = stage.querySelector('lintje-user-menu')
            menu.user = USER
            menu.items = USER_MENU
          },
        },
        {
          label: 'Met een foto',
          note: 'De foto staat in hetzelfde rondje; zonder initialen heet de knop "Menu van …".',
          html: `<span style="${BAR}"><lintje-user-menu version="2.4.1"></lintje-user-menu></span>`,
          setup(stage) {
            const menu = stage.querySelector('lintje-user-menu')
            menu.user = { ...USER_PHOTO, initials: undefined }
            menu.items = USER_MENU
          },
        },
        {
          label: 'Een lange keuze',
          note: 'Onder de focus van het toetsenbord en op een telefoon loopt een lange keuze door.',
          html: `<span style="${BAR}"><lintje-user-menu version="2.4.1"></lintje-user-menu></span>`,
          setup(stage) {
            const menu = stage.querySelector('lintje-user-menu')
            menu.user = USER
            menu.items = [
              ...USER_MENU,
              {
                value: 'organisatie',
                label:
                  'Wisselen naar een andere organisatie waarvoor je gemachtigd bent, met haar eigen aanvragen en instellingen',
              },
            ]
          },
        },
        {
          label: 'Afmelden als formulier',
          note: 'Met `logout-action` en `csrf` meldt de knop af met een formulier.',
          html: `<span style="${BAR}"><lintje-user-menu version="2.4.1" logout-action="#el-user-menu" csrf="demo-token"></lintje-user-menu></span>`,
          setup(stage) {
            const menu = stage.querySelector('lintje-user-menu')
            menu.user = USER
            menu.items = USER_MENU
          },
        },
        {
          label: 'Op een telefoon',
          note: 'Onder 768 px opent het menu als blad van onderen, over de pagina; de shell doet hetzelfde.',
          frame: true,
          phone: true,
          html: `<span style="${BAR}"><lintje-user-menu version="2.4.1" open></lintje-user-menu></span>`,
          setup(stage) {
            const menu = stage.querySelector('lintje-user-menu')
            menu.user = USER
            menu.items = USER_MENU
          },
        },
        {
          label: 'Op een telefoon met een foto',
          frame: true,
          phone: true,
          html: `<span style="${BAR}"><lintje-user-menu version="2.4.1" open></lintje-user-menu></span>`,
          setup(stage) {
            const menu = stage.querySelector('lintje-user-menu')
            menu.user = USER_PHOTO
            menu.items = USER_MENU
          },
        },
        {
          label: 'Met een vinkje en een keuze',
          note:
            'Een rij met `checked` toont het vinkje en zegt of ze aan staat; met `radio` is ze één ' +
            'keuze uit haar groep, met het rondje.',
          // A page of 1024 px: the menu of the bar at every width of the guide, never a sheet over it.
          frame: 'page',
          frameWidth: 1024,
          html: `<div class="guide__row" style="padding: var(--space-6)"><span style="${BAR}"><lintje-user-menu version="2.4.1" open></lintje-user-menu></span></div>`,
          setup(stage) {
            const menu = stage.querySelector('lintje-user-menu')
            menu.user = USER
            menu.items = [
              { value: 'compact', label: 'Compacte weergave', checked: true },
              { value: 'hulp', label: 'Hulpteksten tonen', checked: false },
              { heading: 'Taal' },
              { value: 'nl', label: 'Nederlands', checked: true, radio: true },
              { value: 'en', label: 'Engels', checked: false, radio: true },
            ]
          },
        },
        {
          label: 'Vinkje en keuze op een telefoon',
          note: 'Ook als blad blijft het een menu: een vinkje en een keuze tekenen zoals in het menu uit de balk.',
          frame: true,
          phone: true,
          html: `<span style="${BAR}"><lintje-user-menu version="2.4.1" open></lintje-user-menu></span>`,
          setup(stage) {
            const menu = stage.querySelector('lintje-user-menu')
            menu.user = USER
            menu.items = [
              { value: 'compact', label: 'Compacte weergave', checked: true },
              { value: 'hulp', label: 'Hulpteksten tonen', checked: false },
              { heading: 'Taal' },
              { value: 'nl', label: 'Nederlands', checked: true, radio: true },
              { value: 'en', label: 'Engels', checked: false, radio: true },
            ]
          },
        },
      ],
    },
    {
      tag: 'lintje-language-nav',
      title: 'De taalkeuze: de huidige taal op een knop, de talen in een lijst eronder',
      specimens: [
        {
          label: 'Rust',
          note:
            'De knop noemt de taal van de pagina; elke taal heeft haar eigen `lang`. Een keuze ' +
            'stuurt `lintje-language-change`, en een taal met een `href` wordt gevolgd als link.',
          html: '<lintje-language-nav></lintje-language-nav>',
          setup: (stage) => languages(stage),
        },
        {
          label: 'Open',
          note: 'De taal van de pagina is gevuld in de primaire kleur.',
          html: '<lintje-language-nav open></lintje-language-nav>',
          setup: (stage) => languages(stage, 'en'),
        },
      ],
    },
    {
      tag: 'lintje-app-search',
      title: 'Eén zoekveld over alles in de app',
      specimens: [
        {
          label: 'Rust',
          note: 'Kies een resultaat met de pijltjes. Dit specimen opent met zijn knop; / opent het zoekveld van de stijlgids.',
          html: '<lintje-button variant="secondary" data-open>Zoeken openen</lintje-button><lintje-app-search label="Zoeken in Transcriptie"></lintje-app-search>',
          setup(stage) {
            const search = stage.querySelector('lintje-app-search')
            wireSearch(search)
            stage.querySelector('[data-open]').addEventListener('click', () => (search.open = true))
          },
        },
        {
          label: 'Op een telefoon',
          note: 'Onder 768 px is zoeken een blad van onderen, met zijn naam en een sluitknop bovenin.',
          frame: true,
          phone: true,
          html: '<lintje-app-search label="Zoeken in Transcriptie"></lintje-app-search>',
          setup(stage) {
            const search = stage.querySelector('lintje-app-search')
            wireSearch(search)
            search.open = true
          },
        },
        {
          label: 'Bezig',
          html: '<lintje-button variant="secondary" data-open>Zoeken terwijl de server antwoordt</lintje-button><lintje-app-search label="Zoeken in Transcriptie"></lintje-app-search>',
          setup(stage) {
            const search = stage.querySelector('lintje-app-search')
            search.addEventListener('lintje-close', () => (search.open = false))
            stage.querySelector('[data-open]').addEventListener('click', () => {
              search.query = 'team'
              search.busy = true
              search.open = true
            })
          },
        },
        {
          label: 'Een lang resultaat',
          note:
            'Het gekozen resultaat en elk resultaat op een telefoon lopen door; met een aanwijzer ' +
            'staat de hele tekst in de tooltip.',
          html: '<lintje-button variant="secondary" data-open>Zoeken naar een lang resultaat</lintje-button><lintje-app-search label="Zoeken in Transcriptie"></lintje-app-search>',
          setup(stage) {
            const search = stage.querySelector('lintje-app-search')
            search.addEventListener('lintje-close', () => (search.open = false))
            stage.querySelector('[data-open]').addEventListener('click', () => {
              search.query = 'overleg'
              search.groups = [
                {
                  label: 'Opnames',
                  items: [
                    { id: 'kort', label: 'Teamoverleg 2 oktober', meta: '4:12' },
                    {
                      id: 'lang',
                      label:
                        'Overleg over de planning van de ochtenddienst, de bezetting van de balie en de afspraken met de gemeente',
                      meta: '47:12',
                    },
                  ],
                },
              ]
              search.open = true
            })
          },
        },
        {
          label: 'Met een fragment',
          note: 'Onder het label staat waar de term in de tekst staat, in ten hoogste twee regels.',
          html: '<lintje-button variant="secondary" data-open>Zoeken met fragmenten</lintje-button><lintje-app-search label="Zoeken in Transcriptie"></lintje-app-search>',
          setup(stage) {
            const search = stage.querySelector('lintje-app-search')
            search.addEventListener('lintje-close', () => (search.open = false))
            stage.querySelector('[data-open]').addEventListener('click', () => {
              search.query = 'bezetting'
              search.groups = [
                {
                  label: 'Opnames',
                  items: [
                    {
                      id: 'o-481',
                      label: 'Teamoverleg 2 oktober',
                      description: '… de bezetting van de balie in de ochtend blijft krap tot de nieuwe collega’s zijn ingewerkt …',
                      meta: '47:12',
                      href: '#el-app-search',
                    },
                    {
                      id: 'o-455',
                      label: 'Overdracht nachtdienst',
                      description: '… bezetting volgens rooster, geen bijzonderheden …',
                      meta: '12:40',
                      href: '#el-app-search',
                    },
                  ],
                },
              ]
              search.open = true
            })
          },
        },
        {
          label: 'Geen resultaat',
          html: '<lintje-button variant="secondary" data-open>Zoeken zonder resultaat</lintje-button><lintje-app-search label="Zoeken in Transcriptie"></lintje-app-search>',
          setup(stage) {
            const search = stage.querySelector('lintje-app-search')
            search.addEventListener('lintje-close', () => (search.open = false))
            stage.querySelector('[data-open]').addEventListener('click', () => {
              search.query = 'teamoverlg'
              search.groups = []
              search.open = true
            })
          },
        },
      ],
    },
    {
      tag: 'lintje-notifications',
      title: 'Wat klaar is of aandacht vraagt',
      specimens: [
        {
          label: 'Rust met ongelezen meldingen',
          note: 'Klik op de bel om het paneel te openen.',
          html: `<span style="${BAR}"><lintje-notifications></lintje-notifications></span>`,
          setup(stage) {
            const bell = stage.querySelector('lintje-notifications')
            bell.items = NOTIFICATIONS
            bell.addEventListener('lintje-notifications-read', () => {
              bell.items = bell.items.map((item) => ({ ...item, unread: false }))
            })
            bell.addEventListener('lintje-notification-open', (event) => {
              event.preventDefault()
              bell.items = bell.items.map((item) => (item.id === event.detail.id ? { ...item, unread: false } : item))
            })
          },
        },
        {
          // The first one pops in; every figure after it rises in where the last one stood.
          label: 'Een melding erbij',
          note: 'Klik op “Melding” om er een bij te zetten.',
          html: `<span style="display: inline-flex; align-items: center; gap: var(--space-3)">
              <span style="${BAR}"><lintje-notifications></lintje-notifications></span>
              <lintje-button variant="secondary" icon="functioneel-plus">Melding</lintje-button>
            </span>`,
          setup(stage) {
            const bell = stage.querySelector('lintje-notifications')
            bell.items = []
            stage.querySelector('lintje-button').addEventListener('click', () => {
              const n = bell.items.length + 1
              bell.items = [{ id: `e${n}`, title: `Export ${n} klaar`, when: 'zojuist', unread: true }, ...bell.items]
            })
            bell.addEventListener('lintje-notifications-read', () => (bell.items = []))
          },
        },
        {
          label: 'Meer dan negen',
          html: `<span style="${BAR}"><lintje-notifications></lintje-notifications></span>`,
          setup(stage) {
            stage.querySelector('lintje-notifications').items = Array.from({ length: 12 }, (_, index) => ({
              id: `m${index}`,
              title: `Export ${index + 1} klaar`,
              when: `${index + 1} minuten geleden`,
              unread: true,
            }))
          },
        },
        {
          label: 'Eigen maximum',
          note: 'Met `max="99"` telt de teller door tot 99.',
          html: `<span style="${BAR}"><lintje-notifications max="99"></lintje-notifications></span>`,
          setup(stage) {
            stage.querySelector('lintje-notifications').items = Array.from({ length: 120 }, (_, index) => ({
              id: `p${index}`,
              title: `Export ${index + 1} klaar`,
              when: `${index + 1} minuten geleden`,
              unread: true,
            }))
          },
        },
        {
          label: 'Leeg',
          note: 'Klik op de bel: het paneel zegt in één regel dat er niets is, met `empty-text` in de woorden van de host.',
          html: `<span style="${BAR}"><lintje-notifications></lintje-notifications></span>`,
          setup(stage) {
            stage.querySelector('lintje-notifications').items = []
          },
        },
        {
          label: 'Leeg en open',
          note: 'Het open paneel zegt in één regel dat er niets is.',
          html: `<span style="${BAR}"><lintje-notifications open></lintje-notifications></span>`,
          setup(stage) {
            stage.querySelector('lintje-notifications').items = []
          },
        },
      ],
    },
  ],
}
