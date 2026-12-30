// The actions category (Knoppen en iconen): the specimens of its elements.
import * as lintje from '../../../dist-elements/lintje.js'
import { log, NO_FILE_ON_PURPOSE } from '../shared.js'

// The line colour a status block draws each coloured status icon in.
const STATUS_ICON_LINE = {
  'functioneel-cirkel-vinkje-gekleurd': '--color-success-line',
  'functioneel-waarschuwing-gekleurd': '--color-alert-warning-line',
  'functioneel-foutmelding-gekleurd': '--color-error-line',
  'functioneel-info-gekleurd': '--color-info-line',
}

const ACTIONS = [
  { value: 'dupliceren', label: 'Dupliceren', icon: 'functioneel-kopieren' },
  { value: 'exporteren', label: 'Exporteren', icon: 'functioneel-downloaden' },
  {
    value: 'overdragen',
    label: 'Overdragen',
    icon: 'functioneel-refresh',
    disabled: true,
    reason: 'Alleen de eigenaar kan dit dossier overdragen',
  },
  'separator',
  { value: 'verwijderen', label: 'Verwijderen', icon: 'functioneel-verwijderen', danger: true },
]

const EXPORTS = [
  { value: 'csv', label: 'Tabel als CSV', icon: 'functioneel-downloaden', hint: '.csv' },
  { value: 'pdf', label: 'Verslag als PDF', icon: 'op-kantoor-document-blanco', hint: '.pdf' },
]

const FORMATS = [
  { value: 'docx', label: 'Word-document', hint: '.docx' },
  { value: 'pdf', label: 'PDF', hint: '.pdf' },
  { value: 'txt', label: 'Platte tekst', hint: '.txt' },
  {
    value: 'srt',
    label: 'Ondertiteling',
    hint: '.srt',
    disabled: true,
    reason: 'Dit transcript heeft geen tijdcodes',
  },
]

const BUSY = {
  docx: 'Het Word-document wordt gemaakt',
  pdf: 'De pdf wordt gemaakt',
  txt: 'Het tekstbestand wordt gemaakt',
}

function menu(stage, items, open = false) {
  for (const element of stage.querySelectorAll('lintje-menu-button')) {
    element.items = items
    element.addEventListener('lintje-action', (event) => event.stopPropagation())
  }
  stage.querySelector('lintje-menu-button').open = open
}

// Actions in a few categories, each a submenu of its own.
const CATEGORIES = [
  {
    value: 'dossier',
    label: 'Dossier',
    icon: 'op-kantoor-map',
    items: [
      { value: 'dupliceren', label: 'Dupliceren', icon: 'functioneel-kopieren' },
      { value: 'overdragen', label: 'Overdragen', icon: 'functioneel-refresh' },
      { value: 'archiveren', label: 'Archiveren' },
    ],
  },
  {
    value: 'exporteren',
    label: 'Exporteren',
    icon: 'functioneel-downloaden',
    items: [
      { value: 'csv', label: 'Tabel als CSV', hint: '.csv' },
      { value: 'pdf', label: 'Verslag als PDF', hint: '.pdf' },
      { value: 'zip', label: 'Alles met bijlagen', hint: '.zip' },
    ],
  },
  {
    value: 'delen',
    label: 'Delen',
    icon: 'functioneel-delen',
    items: [
      { value: 'link', label: 'Link kopiëren' },
      { value: 'collega', label: 'Met een collega' },
    ],
  },
  {
    value: 'status',
    label: 'Status',
    disabled: true,
    reason: 'Een afgesloten dossier verandert niet meer van status',
    items: [{ value: 'open', label: 'Open' }],
  },
  'separator',
  { value: 'verwijderen', label: 'Verwijderen', icon: 'functioneel-verwijderen', danger: true },
]

/** Opens the menu and the submenu of its second row, as a reader would. */
async function openSubmenu(stage) {
  const element = stage.querySelector('lintje-menu-button')
  element.open = true
  await element.updateComplete
  await element.renderRoot.querySelector('lintje-popover').updateComplete
  element.renderRoot.querySelectorAll('[aria-haspopup="menu"].lintje-menu__row')[1]?.click()
}

const OPTIONS = [
  { value: 'ondertiteling', label: 'Ondertiteling', checked: true, hint: 'C' },
  'separator',
  { heading: 'Afspeelsnelheid' },
  { value: '1', label: '1×', checked: false, radio: true },
  { value: '1.5', label: '1,5×', checked: true, radio: true },
  { value: '2', label: '2×', checked: false, radio: true },
]

export default {
  elements: [
{
      tag: 'lintje-button',
      title: 'De knop, in acht varianten, drie maten en elke toestand',
      specimens: [
        {
          label: 'Vier varianten',
          note:
            'Het attribuut `variant` kiest primair, secundair, tertiair of link. Tertiair is ' +
            'het woord in de primaire kleur zonder kader, de derde knop in een rij; ' +
            'ingedrukt is elke knop een stap donkerder dan onder de aanwijzer.',
          html: `<div class="guide__row">
            <lintje-button variant="primary">Toepassen</lintje-button>
            <lintje-button variant="secondary">Annuleren</lintje-button>
            <lintje-button variant="tertiary">Meer</lintje-button>
            <lintje-button variant="link">Uitleg</lintje-button>
          </div>`,
        },
        {
          label: 'Op een themavulling',
          note:
            'Op de band van een hero als paginakop staan `inverse` (wit, het woord in de ' +
            'primaire kleur) en `inverse-secondary` (wit omlijnd); de band zet de witte ring.',
          html: `<lintje-hero tone="primary" heading="Aanvraag ingediend" intro="U krijgt binnen twee weken bericht.">
            <div class="guide__row">
              <lintje-button variant="inverse">Naar mijn aanvragen</lintje-button>
              <lintje-button variant="inverse-secondary">Aanvraag downloaden</lintje-button>
            </div>
          </lintje-hero>`,
        },
        {
          label: 'Onomkeerbare actie',
          note:
            'Wat niet terug te draaien is, krijgt `danger` (gevuld) of ' +
            '`danger-secondary` (omlijnd).',
          html: `<div class="guide__row">
            <lintje-button variant="danger">Verwijderen</lintje-button>
            <lintje-button variant="danger-secondary">Verwijderen</lintje-button>
          </div>`,
        },
        {
          label: 'Uitgeschakeld met een reden',
          note: 'De reden staat ernaast, en `reason` laat hem bij de knop voorlezen.',
          html: `<div class="guide__row">
            <span>Starten kan zodra Transcriptie je microfoon mag gebruiken.</span>
            <lintje-button variant="primary" icon="beeld-en-geluid-microfoon" disabled reason="Starten kan zodra Transcriptie je microfoon mag gebruiken.">Opname starten</lintje-button>
          </div>`,
        },
        {
          label: 'Met een icoon',
          note: 'Het icoon staat links met `icon` of rechts met `icon-right`.',
          html: `<div class="guide__row">
            <lintje-button variant="secondary" icon="functioneel-filters">Filters</lintje-button>
            <lintje-button variant="tertiary" icon-right="functioneel-delta-omlaag">Meer</lintje-button>
          </div>`,
        },
        {
          label: 'Open',
          note: 'Met `expanded` wijst de pijl aan het eind omhoog zolang wat de knop opent, open is.',
          html: `<div class="guide__row">
            <lintje-button variant="tertiary" icon-right="functioneel-delta-omlaag" expanded>Meer</lintje-button>
          </div>`,
        },
        {
          label: 'Drie maten',
          note: 'Gewoon is 48 px hoog, `compact` en `chrome` zijn 40 px.',
          html: `<div class="guide__row">
            <lintje-button variant="secondary">Gewoon</lintje-button>
            <lintje-button variant="secondary" size="compact">Compact</lintje-button>
            <lintje-button variant="secondary" size="chrome" icon="functioneel-delen">Delen</lintje-button>
          </div>`,
        },
        {
          label: 'Een lang label in een smalle ruimte',
          note:
            'Met een aanwijzer staat het label op één regel, met het hele label in de tooltip. ' +
            'Onder de focus van het toetsenbord, zonder hover en op een telefoon loopt het door.',
          html: `<div style="max-width: 240px">
            <lintje-button variant="secondary" icon="functioneel-downloaden">Alle aanvragen van deze week downloaden</lintje-button>
          </div>`,
        },
        {
          label: 'Uitgeschakeld',
          html: `<div class="guide__row">
            <lintje-button variant="primary" disabled>Niet beschikbaar</lintje-button>
            <lintje-button variant="secondary" disabled>Niet beschikbaar</lintje-button>
            <lintje-button variant="danger" disabled>Verwijderen</lintje-button>
          </div>`,
        },
        {
          label: 'Bezig',
          note:
            'De breedte blijft gelijk en het label wijkt voor de ring. “Wissel ' +
            'bezig” zet het aan en uit.',
          html: `<div class="guide__row">
            <lintje-button variant="primary" busy>Opslaan</lintje-button>
            <lintje-button variant="secondary" icon="functioneel-downloaden" busy>Downloaden</lintje-button>
            <lintje-button variant="danger" busy>Verwijderen</lintje-button>
            <lintje-button variant="link" data-toggle>Wissel bezig</lintje-button>
          </div>`,
          setup(stage) {
            const busy = [...stage.querySelectorAll('[busy]')]
            stage.querySelector('[data-toggle]').addEventListener('click', () => {
              for (const button of busy) button.busy = !button.busy
            })
          },
        },
      ],
    },
    {
      tag: 'lintje-icon-button',
      title: 'Een knop met alleen een icoon; het label is de naam en de tooltip',
      specimens: [
        {
          label: 'Omlijnd',
          html: '<lintje-icon-button icon="functioneel-kruis" label="Sluiten"></lintje-icon-button>',
        },
        {
          label: 'Vlak',
          html: '<lintje-icon-button icon="functioneel-menu" label="Menu" variant="flat"></lintje-icon-button>',
        },
        {
          label: 'Actief',
          html: '<lintje-icon-button icon="functioneel-filters" label="Filters" active></lintje-icon-button>',
        },
        {
          label: 'Tegel',
          html: '<lintje-icon-button icon="functioneel-downloaden" label="Downloaden" variant="tile"></lintje-icon-button>',
        },
        {
          label: 'Als link',
          note:
            'Met `href` is de knop een link die er hetzelfde uitziet: voor een knop die naar een ' +
            'pagina gaat, zoals bewerken. Een schermlezer meldt een link en hij opent in een nieuw tabblad.',
          html: '<lintje-icon-button icon="functioneel-bewerken" label="Bewerk deze pagina" variant="flat" href="#"></lintje-icon-button>',
        },
        {
          label: 'Ingedrukt',
          html: '<lintje-icon-button icon="functioneel-filters" label="Filters" pressed></lintje-icon-button>',
        },
        {
          label: 'Live',
          note: 'Het attribuut `live` laat zien dat de knop nu luistert of spreekt.',
          html: '<lintje-icon-button icon="beeld-en-geluid-microfoon" label="Stoppen met inspreken" variant="flat" live pressed></lintje-icon-button>',
        },
        {
          label: 'Uitgeschakeld',
          html: '<lintje-icon-button icon="functioneel-kruis" label="Sluiten" disabled></lintje-icon-button>',
        },
        {
          label: 'Actief en uitgeschakeld',
          note: 'Uitgeschakeld wint: de knop verliest de vulling.',
          html: '<lintje-icon-button icon="functioneel-filters" label="Filters" active disabled></lintje-icon-button>',
        },
        {
          label: 'Live en uitgeschakeld',
          note: 'Zonder vulling, en de golfjes staan stil.',
          html: '<lintje-icon-button icon="beeld-en-geluid-microfoon" label="Inspreken" variant="flat" live disabled></lintje-icon-button>',
        },
        {
          label: 'Zonder icoonbestand',
          note: 'Een naam zonder bestand toont het label als tekst.',
          html: `<lintje-icon-button icon="${NO_FILE_ON_PURPOSE}" label="Sluiten"></lintje-icon-button>`,
        },
      ],
    },
    {
      tag: 'lintje-menu-button',
      title: 'Een knop met een keuzemenu van acties',
      specimens: [
        {
          label: 'Rust',
          note: 'In het menu staan een uitgeschakelde keuze met een reden en een onomkeerbare.',
          html: '<lintje-menu-button label="Acties"></lintje-menu-button>',
          setup: (stage) => menu(stage, ACTIONS),
        },
        {
          label: 'De drie gewichten',
          note: '`variant` zegt hoe de knop eruitziet, in elke vorm: primair gevuld, secundair omlijnd, tertiair zonder lijn.',
          html: `<div class="guide__row">
            <lintje-menu-button variant="primary" label="Acties"></lintje-menu-button>
            <lintje-menu-button label="Acties"></lintje-menu-button>
            <lintje-menu-button variant="tertiary" label="Acties"></lintje-menu-button>
          </div>`,
          setup: (stage) => menu(stage, ACTIONS),
        },
        {
          label: 'Met een sneltoets',
          note: 'Een sneltoets staat als toets aan het eind van de rij (`keys`); de grijze hint is voor een formaat of een grootte.',
          // In a frame of its own, which opens it: the open menu stays inside its row.
          frame: true,
          html: '<lintje-menu-button label="Bewerken"></lintje-menu-button>',
          setup: (stage) =>
            menu(stage, [
              { value: 'opslaan', label: 'Opslaan', keys: ['Ctrl', 'S'] },
              { value: 'zoeken', label: 'Zoeken', keys: ['/'] },
              { value: 'pdf', label: 'Als PDF', hint: '.pdf' },
            ]),
        },
        {
          label: 'Alleen een icoon',
          note:
            'Met `icon-only` valt de tekst weg en is het label de naam. Het icoon is `leading-icon`, ' +
            'anders de drie puntjes. Even hoog als de knoppen ernaast.',
          html: `<div class="guide__row">
            <lintje-menu-button variant="primary" icon-only label="Meer acties" placement="bottom-end"></lintje-menu-button>
            <lintje-menu-button icon-only label="Meer acties" placement="bottom-end"></lintje-menu-button>
            <lintje-menu-button variant="tertiary" icon-only label="Meer acties" placement="bottom-end"></lintje-menu-button>
            <lintje-menu-button variant="tertiary" icon-only label="Weergave" leading-icon="functioneel-filters" placement="bottom-end"></lintje-menu-button>
          </div>`,
          setup: (stage) => menu(stage, ACTIONS),
        },
        {
          label: 'Compact',
          note:
            'Met `size="compact"` in een tabelrij, een lijst of een werkbalk tussen icoonknoppen. ' +
            'De knop raadt nooit zelf waar hij staat.',
          html: `<div class="guide__row">
            <lintje-menu-button size="compact" label="Acties"></lintje-menu-button>
            <lintje-menu-button size="compact" icon-only label="Meer acties" placement="bottom-end"></lintje-menu-button>
            <lintje-menu-button size="compact" variant="tertiary" icon-only label="Meer acties" placement="bottom-end"></lintje-menu-button>
          </div>`,
          setup: (stage) => menu(stage, ACTIONS),
        },
        {
          label: 'Tertiair met hints',
          note: 'Rechts bij elke keuze staat een hint, hier de extensie van het bestand.',
          html: '<lintje-menu-button label="Exporteren" variant="tertiary"></lintje-menu-button>',
          setup: (stage) => menu(stage, EXPORTS),
        },
        {
          label: 'Tertiair tussen icoonknoppen',
          note:
            'De gekozen waarde is het label en het icoon zegt waarvan. ' +
            '`accessible-name` geeft de hele naam.',
          html: '<lintje-menu-button label="1×" accessible-name="Afspeelsnelheid 1×" leading-icon="multimedia-player-vooruitspoelen" variant="tertiary" size="compact"></lintje-menu-button>',
          setup: (stage) =>
            menu(stage, [
              { value: '1', label: '1×', icon: 'functioneel-vinkje' },
              { value: '1.5', label: '1,5×' },
              { value: '2', label: '2×' },
            ]),
        },
        {
          label: 'Een lange keuze',
          note:
            'Een keuze die niet past, staat met een aanwijzer op één regel met de hele tekst in de ' +
            'tooltip. Onder de focus van het toetsenbord, zonder hover en op een telefoon loopt ze ' +
            'door; de hint blijft op de eerste regel.',
          html: '<lintje-menu-button label="Exporteren" variant="tertiary"></lintje-menu-button>',
          setup: (stage) =>
            menu(stage, [
              {
                value: 'alles',
                label:
                  'Alle aanvragen van deze week met hun bijlagen, notities en de geschiedenis van elke wijziging als één archief',
                hint: '.zip',
              },
              { value: 'csv', label: 'Tabel', hint: '.csv' },
            ]),
        },
        {
          label: 'Met submenu’s',
          note:
            'Een rij met `items` opent haar eigen menu ernaast, zonder ruimte rechts aan de linkerkant. ' +
            'Een categorie opent onder de aanwijzer, met een klik of tik, Enter, spatie of Pijl rechts; ' +
            'Pijl links en Escape sluiten één niveau en geven de focus terug aan de rij.',
          html: '<lintje-menu-button label="Acties"></lintje-menu-button>',
          setup: (stage) => menu(stage, CATEGORIES),
        },
        {
          label: 'Een submenu open',
          // A page of 1024 px, so the submenu stands beside the menu at every width of the guide.
          frame: 'page',
          frameWidth: 1024,
          html: '<div class="guide__row" style="padding: var(--space-6)"><lintje-menu-button label="Acties"></lintje-menu-button></div>',
          setup(stage) {
            menu(stage, CATEGORIES)
            void openSubmenu(stage)
          },
        },
        {
          label: 'Een submenu links',
          note:
            'Zonder ruimte rechts van het menu staat het submenu links ervan, en wijzen de pijltjes ' +
            'van de rijen die kant op.',
          frame: 'page',
          frameWidth: 1024,
          html: '<div class="guide__row" style="padding: var(--space-6); justify-content: flex-end"><lintje-menu-button label="Acties" placement="bottom-end"></lintje-menu-button></div>',
          setup(stage) {
            menu(stage, CATEGORIES)
            void openSubmenu(stage)
          },
        },
        {
          label: 'Een submenu op een telefoon',
          note:
            'Onder 768 px neemt het submenu de plaats van het menu in, met de categorie als kop en ' +
            '"Terug" erboven.',
          frame: true,
          phone: true,
          html: '<lintje-menu-button label="Acties"></lintje-menu-button>',
          setup(stage) {
            menu(stage, CATEGORIES)
            void openSubmenu(stage)
          },
        },
        {
          label: 'Schakelaars en een keuze onder een kop',
          html: '<lintje-menu-button icon-only size="compact" variant="tertiary" label="Meer opties" placement="bottom-end"></lintje-menu-button>',
          setup: (stage) => menu(stage, OPTIONS),
        },
        {
          label: 'Gesplitst',
          note: 'De gewone actie staat op de knop, de andere wegen onder het pijltje.',
          html: '<lintje-menu-button split variant="primary" label="Downloaden" action="docx" leading-icon="functioneel-downloaden" accessible-name="Andere manieren om te downloaden of te kopiëren" placement="bottom-end"></lintje-menu-button>',
          setup: (stage) =>
            menu(stage, [
              { heading: 'Kopiëren' },
              { value: 'kopie-transcript', label: 'Transcript' },
              'separator',
              { heading: 'Downloaden' },
              { value: 'pdf', label: 'PDF', hint: '.pdf' },
              { value: 'audio', label: 'Audio', hint: '.m4a' },
            ]),
        },
        {
          label: 'Gesplitst met een paneel',
          note:
            'Zonder `items` opent het pijltje de eigen inhoud als paneel: keuzes die geen actie ' +
            'zijn. Het eerste element krijgt de focus, Escape zet hem terug op het pijltje.',
          html: `<lintje-menu-button split variant="primary" label="Versturen" action="send" leading-icon="functioneel-verzenden" accessible-name="Opties bij versturen" placement="bottom-end">
            <lintje-radio-group class="guide__popover-body" tabindex="-1" label="Antwoord als"></lintje-radio-group>
          </lintje-menu-button>`,
          setup(stage) {
            menu(stage, [])
            stage.querySelector('lintje-radio-group').options = [
              { value: 'auto', label: 'Wat het beste past' },
              { value: 'tekst', label: 'Tekst' },
              { value: 'tabel', label: 'Tabel' },
            ]
            stage.querySelector('lintje-radio-group').value = 'auto'
          },
        },
        {
          label: 'Gesplitst met de actie uit',
          note:
            'Met `action-disabled` is alleen de eigen helft uit en opent het pijltje nog: een ' +
            'bericht dat nog niet weg kan, houdt zijn opties. Het pijltje wordt secundair.',
          html: '<lintje-menu-button split action-disabled variant="primary" label="Versturen" action="send" leading-icon="functioneel-verzenden" accessible-name="Opties bij versturen"></lintje-menu-button>',
          setup: (stage) => menu(stage, [{ value: 'later', label: 'Later versturen' }]),
        },
        {
          label: 'Gesplitst als alleen een icoon',
          note:
            'Met `icon-only` is de eigen helft alleen zijn icoon, in een vierkant; het label is ' +
            'zijn naam. Voor een telefoon, waar het label een eigen regel zou nemen.',
          html: '<lintje-menu-button split icon-only variant="primary" label="Versturen" action="send" leading-icon="functioneel-verzenden" accessible-name="Opties bij versturen" placement="bottom-end"></lintje-menu-button>',
          setup: (stage) => menu(stage, [{ value: 'later', label: 'Later versturen' }]),
        },
        {
          label: 'Gesplitst en secundair',
          note: 'De lijn tussen de helften is de inkt van het pijltje, op elk oppervlak.',
          html: '<lintje-menu-button split label="Exporteren" action="csv" accessible-name="Andere formaten"></lintje-menu-button>',
          setup: (stage) => menu(stage, EXPORTS),
        },
        {
          label: 'Gesplitst en bezig',
          note: 'Alleen het icoon draait; er verspringt niets.',
          html: '<lintje-menu-button split busy variant="primary" label="Downloaden" action="docx" leading-icon="functioneel-downloaden" busy-label="Het Word-document wordt gemaakt"></lintje-menu-button>',
          setup: (stage) => menu(stage, [{ value: 'pdf', label: 'PDF', hint: '.pdf' }]),
        },
        {
          label: 'Uitgeschakelde knop',
          note: 'Tertiair blijft zonder lijn; alleen het woord wordt grijs.',
          html: `<div class="guide__row">
            <lintje-menu-button label="Acties" disabled></lintje-menu-button>
            <lintje-menu-button variant="tertiary" label="Acties" disabled></lintje-menu-button>
            <lintje-menu-button variant="tertiary" icon-only label="Meer acties" disabled></lintje-menu-button>
          </div>`,
          setup: (stage) => menu(stage, ACTIONS),
        },
        {
          label: 'Bezig na een keuze',
          note: 'Kies een formaat: de knop is even bezig, met de zin ernaast.',
          html: '<lintje-menu-button label="Exporteren"></lintje-menu-button>',
          setup(stage) {
            menu(stage, FORMATS)
            const element = stage.querySelector('lintje-menu-button')
            element.addEventListener('lintje-action', (event) => {
              element.busy = true
              element.busyLabel = BUSY[event.detail.value] ?? 'Het bestand wordt gemaakt'
              setTimeout(() => {
                element.busy = false
                element.busyLabel = ''
              }, 2500)
            })
          },
        },
        {
          label: 'Bezig',
          html: '<lintje-menu-button label="Exporteren" busy busy-label="Het Word-document wordt gemaakt"></lintje-menu-button>',
          setup: (stage) => menu(stage, FORMATS),
        },
        {
          label: 'Bezig zonder zin',
          note: 'Met alleen `busy` draait de ring naast de knop, zonder woorden.',
          html: '<lintje-menu-button label="Exporteren" busy></lintje-menu-button>',
          setup: (stage) => menu(stage, FORMATS),
        },
        {
          label: 'Drie puntjes',
          note: 'Met `variant="ellipsis"` het compacte “…” waarmee het kruimelpad de niveaus inkort.',
          html: '<lintje-menu-button variant="ellipsis" label="Tussenliggende niveaus tonen"></lintje-menu-button>',
          setup: (stage) =>
            menu(stage, [
              { value: 'dossiers', label: 'Dossiers', href: '#' },
              { value: 'bezwaren', label: 'Bezwaren', href: '#' },
            ]),
        },
      ],
    },
    {
      tag: 'lintje-date-stepper',
      title: 'De dag die een pagina toont: een dag terug, de datum met zijn kalender, een dag verder',
      specimens: [
        {
          label: 'Rust',
          note: 'Zonder `value` is de dag vandaag. Eronder staat wat de host hoort.',
          html: '<lintje-date-stepper today="2026-12-07"></lintje-date-stepper>',
          setup(stage) {
            const say = log(stage, 'Nog niets verstuurd.')
            stage.querySelector('lintje-date-stepper').addEventListener('lintje-date-change', ({ detail }) => {
              say(`lintje-date-change: ${JSON.stringify(detail)}`)
            })
          },
        },
        {
          label: 'Een andere dag',
          html: '<lintje-date-stepper value="2026-12-03" today="2026-12-07"></lintje-date-stepper>',
        },
        {
          label: 'Tot en met vandaag',
          note: 'Met `max` op vandaag doet de pijl verder niets: hij blijft in de tabvolgorde.',
          html: '<lintje-date-stepper today="2026-12-07" max="2026-12-07"></lintje-date-stepper>',
        },
        {
          label: 'Kalender open',
          note: 'Het maandraster van het datumveld (`lintje-date-input`); dagen na `max` zijn niet te kiezen. De weg terug naar vandaag staat eronder.',
          html: '<lintje-date-stepper value="2026-12-03" today="2026-12-07" max="2026-12-07" open></lintje-date-stepper>',
        },
        {
          label: 'Op een telefoon',
          note: 'Onder 768 px is de datum afgekort en vult hij de ruimte tussen de pijlen; zijn naam blijft de volle datum. De kalender staat hier open.',
          frame: true,
          phone: true,
          html: '<lintje-date-stepper value="2026-12-03" today="2026-12-07"></lintje-date-stepper>',
        },
      ],
    },
    {
      tag: 'lintje-copy-button',
      title: 'Tekst naar het klembord, met een bevestiging',
      specimens: [
        {
          label: 'Rust',
          note: 'Druk op de knop om de link te kopiëren.',
          html: '<lintje-copy-button text="https://intranet.example/opnames/4821"></lintje-copy-button>',
        },
        {
          label: 'Primair en compact',
          note: 'Waar kopiëren het doel is, is de knop primair en compact.',
          html: '<lintje-copy-button variant="primary" size="compact" text="De aanvrager schrijft dat zij in maart is verhuisd."></lintje-copy-button>',
        },
        {
          label: 'Tertiair icoon naast gereedschap',
          note: 'Met `icon-only`, tertiair en compact, staat hij stil naast ander gereedschap.',
          html: '<lintje-copy-button icon-only variant="tertiary" size="compact" text="Uw aanvraag is ontvangen."></lintje-copy-button>',
        },
        {
          label: 'Uitgeschakeld',
          note: 'Zonder `text` of `for` valt er niets te kopiëren.',
          html: '<lintje-copy-button></lintje-copy-button>',
        },
        {
          label: 'Uit een element',
          note: 'Met `for` kopieert de knop de tekst van het element met dat id.',
          html: '<p>Zaaknummer 2026-04-118</p><lintje-copy-button></lintje-copy-button>',
          setup(stage) {
            // Each column has its own source: give it an id unique on the page.
            const source = stage.querySelector('p')
            source.id = `kopie-bron-${Math.random().toString(36).slice(2, 8)}`
            stage.querySelector('lintje-copy-button').setAttribute('for', source.id)
          },
        },
        {
          label: 'Alleen icoon',
          html: '<lintje-copy-button icon-only text="2026-04-118"></lintje-copy-button>',
        },
      ],
    },
    {
      tag: 'lintje-qr-code',
      title: 'Een QR-code voor de camera van een telefoon, te kopiëren als afbeelding',
      specimens: [
        {
          label: 'Rust',
          note: 'De code komt uit de link in `value`.',
          html: '<lintje-qr-code label="QR-code naar deze weergave" value="https://dashboard.example.nl/overzicht?jaar=2025"></lintje-qr-code>',
        },
        {
          label: 'Met een tekst eronder',
          note: '`caption` zet een nummer groot onder de code, voor wie geen camera gebruikt.',
          html: '<lintje-qr-code label="QR-code met afspraaknummer AF-2027-04812" value="AF-2027-04812" caption="AF-2027-04812"></lintje-qr-code>',
        },
        {
          label: 'Gemaakt door de host',
          note: 'De host maakt de afbeelding zelf en zet haar in `src`.',
          html: '<lintje-qr-code label="QR-code naar deze weergave"></lintje-qr-code>',
          setup(stage) {
            // Beside this file, so the guide and its test both find it.
            stage.querySelector('lintje-qr-code').src = new URL('../../_data/qr-overzicht.svg', import.meta.url).href
          },
        },
        {
          label: 'Een link te lang voor een code',
          html: `<lintje-qr-code value="https://dashboard.example.nl/?q=${'x'.repeat(3000)}"></lintje-qr-code>`,
        },
        {
          label: 'Zonder code',
          note: 'Zonder `value` of `src` is de knop uitgeschakeld.',
          html: '<lintje-qr-code></lintje-qr-code>',
        },
      ],
    },
{
      tag: 'lintje-icon',
      title: 'Een icoon uit de huisset, op naam',
      specimens: [
        {
          label: 'Drie maten',
          html: '<div class="guide__row"><lintje-icon name="functioneel-info" size="14"></lintje-icon><lintje-icon name="functioneel-info"></lintje-icon><lintje-icon name="functioneel-info" size="20"></lintje-icon></div>',
        },
        {
          label: 'Met naam voor schermlezers',
          html: '<lintje-icon name="functioneel-info" size="20" label="Informatie"></lintje-icon>',
        },
        {
          label: 'Op een kleurvlak',
          note:
            'Met `color` staat het icoon op een vierkant vlak in een datakleur en zegt het welk ' +
            'soort ding dit is. `label` noemt de soort, voor een schermlezer en als tooltip. Op ' +
            'een lichte kleur is het icoon bijna zwart, op de rest wit.',
          html: '<div class="guide__row"><lintje-icon name="op-kantoor-document-blanco" size="20" color="sky-blue" label="Aanvraag"></lintje-icon><lintje-icon name="communicatie-tekstballon-met-potlood" size="20" color="dark-yellow" label="Bezwaar"></lintje-icon><lintje-icon name="functioneel-kalender" size="20" color="violet" label="Afspraak"></lintje-icon><lintje-icon name="functioneel-mail" size="20" color="mint-green" label="Bericht"></lintje-icon><lintje-icon name="gebouwen-gemeentehuis" size="20" color="neutral" label="Locatie"></lintje-icon></div>',
        },
        {
          label: 'Op een tint',
          note:
            'Met `variant="tint"` is het vlak de lichtste stap van de kleur: rustiger, voor waar ' +
            'er veel bij elkaar staan. In donker neemt het icoon de tekstkleur.',
          html: '<div class="guide__row"><lintje-icon name="op-kantoor-document-blanco" size="20" color="sky-blue" variant="tint" label="Aanvraag"></lintje-icon><lintje-icon name="communicatie-tekstballon-met-potlood" size="20" color="dark-yellow" variant="tint" label="Bezwaar"></lintje-icon><lintje-icon name="functioneel-kalender" size="20" color="violet" variant="tint" label="Afspraak"></lintje-icon><lintje-icon name="functioneel-mail" size="20" color="mint-green" variant="tint" label="Bericht"></lintje-icon><lintje-icon name="gebouwen-gemeentehuis" size="20" color="neutral" variant="tint" label="Locatie"></lintje-icon></div>',
        },
        {
          label: 'Vier maten op een vlak',
          note: 'Een icoon van 16, 20, 24 of 32 staat op een vlak van 24, 32, 40 of 48.',
          html: '<div class="guide__row"><lintje-icon name="op-kantoor-document-blanco" size="16" color="sky-blue" label="Aanvraag"></lintje-icon><lintje-icon name="op-kantoor-document-blanco" size="20" color="sky-blue" label="Aanvraag"></lintje-icon><lintje-icon name="op-kantoor-document-blanco" size="24" color="sky-blue" label="Aanvraag"></lintje-icon><lintje-icon name="op-kantoor-document-blanco" size="32" color="sky-blue" label="Aanvraag"></lintje-icon></div>',
        },
        {
          label: 'Alle datakleuren',
          html: '<div class="guide__stack"><div class="guide__row" data-variant="fill"></div><div class="guide__row" data-variant="tint"></div></div>',
          setup(stage) {
            for (const row of stage.querySelectorAll('[data-variant]')) {
              row.replaceChildren(
                ...lintje.DATA_COLORS.map((color) => {
                  const icon = document.createElement('lintje-icon')
                  icon.name = 'op-kantoor-document-blanco'
                  icon.size = 20
                  icon.color = color
                  icon.variant = row.dataset.variant
                  icon.label = color
                  return icon
                }),
              )
            }
          },
        },
        {
          label: 'Naam zonder bestand',
          note: 'Een naam zonder bestand tekent niets.',
          html: `<lintje-icon name="${NO_FILE_ON_PURPOSE}" size="20"></lintje-icon>`,
        },
      ],
    },
    {
      id: 'icons',
      wide: true,
      title: 'Het register: de iconen die de bundel zelf draagt',
      short: 'register',
      specimens: [
        {
          html: '<div class="guide__stack"><lintje-prose tone="muted"></lintje-prose><div class="guide__icons"></div></div>',
          setup(stage) {
            const names = [...lintje.ICON_NAMES]
            stage.querySelector('lintje-prose').text =
              `${names.length} iconen zitten in de bundel; elke andere naam uit dist-icons/ wordt per bestand opgehaald. De bundel definieert ${lintje.LINTJE_TAGS.length} tags, waarvan ${lintje.LINTJE_VIEWS.length} weergaven.`
            stage.querySelector('.guide__icons').replaceChildren(
              ...names.map((name) => {
                const row = document.createElement('div')
                row.className = 'guide__icon'
                const icon = document.createElement('lintje-icon')
                icon.name = name
                icon.size = 18
                // A coloured status icon has a white glyph: only its status colour shows it.
                const tone = STATUS_ICON_LINE[name]
                if (tone) icon.style.color = `var(${tone})`
                const label = document.createElement('span')
                label.textContent = name
                row.append(icon, label)
                return row
              }),
            )
          },
        },
      ],
    },
    {
      tag: 'lintje-logo',
      title: 'Het beeldmerk van de organisatie, op naam; zonder bestand een lege plek',
      specimens: [
        {
          label: 'Op naam',
          html: '<div class="guide__row"><lintje-logo name="embleem-rijksoverheid" alt="Rijksoverheid"></lintje-logo><lintje-logo name="embleem-defensie" alt="Ministerie van Defensie"></lintje-logo></div>',
        },
        {
          label: 'Open met de naam',
          note: 'Het attribuut `open` zet de naam als tekst naast het embleem.',
          html: '<lintje-logo name="embleem-defensie" open alt="Ministerie van Defensie"></lintje-logo>',
        },
        {
          label: 'Met een tweede regel',
          html: '<lintje-logo name="embleem-rijksoverheid" open alt="Dienst Vergunningen" byline="Ministerie van Voorbeelden"></lintje-logo>',
        },
      ],
    },
  ],
}
