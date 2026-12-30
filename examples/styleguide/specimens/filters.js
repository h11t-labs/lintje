// The filters category (Filters): the specimens of its elements.
import { log } from '../shared.js'
import { regions } from '../../_data/load.js'

const ALL = { value: 'alle', label: 'Alle regio’s' }

const REGIONS = [ALL, ...regions.map((region) => ({ value: region.id, label: region.name }))]

const KINDS = [
  { value: 'alle', label: 'Alle' },
  { value: 'counter', label: 'Balie' },
  { value: 'service', label: 'Servicepunt' },
  { value: 'mobile', label: 'Mobiel' },
]

/** The sentence the zone and the sheet show for their two controls, built as the filter bar builds it. */
const sentence = (region) => [
  { text: 'Je ziet: ', emphasis: false },
  { text: 'Regio ', emphasis: false },
  { text: REGIONS.find((option) => option.value === region).label, emphasis: true },
  { text: ' · ', emphasis: false },
  { text: 'Soort loket ', emphasis: false },
  { text: 'Alle', emphasis: true },
  { text: '.', emphasis: false },
]

/** The zone and the sheet hold the same two controls, each under its field label. */
const CONTROLS = (stacked) => `
  <lintje-field label="Regio"${stacked ? ' stacked' : ''}>
    <lintje-select label="Regio" hide-label${stacked ? ' stacked' : ''}></lintje-select>
  </lintje-field>
  <lintje-field label="Soort loket"${stacked ? ' stacked' : ''}>
    <lintje-segmented label="Soort loket" hide-label${stacked ? ' stacked' : ''}></lintje-segmented>
  </lintje-field>`

function fillControls(stage, region = ALL.value) {
  const select = stage.querySelector('lintje-select')
  select.options = REGIONS
  select.value = region
  const segmented = stage.querySelector('lintje-segmented')
  segmented.options = KINDS
  segmented.value = 'alle'
}


/** The products of a fictional data catalogue, for the filter column. */
const PRODUCT_KINDS = { data: 'Dataproduct', ai: 'AI-dienst', dash: 'Dashboard' }
const PRODUCT_KIND_PLURALS = { data: 'Dataproducten', ai: 'AI-diensten', dash: 'Dashboards' }
const CATALOGUE = [
  ['toezicht', 'Dashboard Toezicht', 'dash', 'Directie Toezicht', false, false, 'Stuurinformatie voor toezicht: inspecties, doorlooptijden en werkvoorraad.'],
  ['vergunningen', 'Dashboard Vergunningen', 'dash', 'Dienst Vergunningen', true, true, 'Aanvragen, wachttijden en afwijzingen bij de loketten, per regio en loket.'],
  ['herkenning', 'Documentherkenning', 'ai', 'Team AI-diensten', false, false, 'Leest gescande documenten en formulieren uit naar doorzoekbare tekst.'],
  ['inkoop', 'Inkooptransacties', 'data', 'Team Financiën', false, false, 'Inkooporders en facturen, per leverancier en kostenplaats.'],
  ['locaties', 'Locaties en gebouwen', 'data', 'Team Vastgoed', true, false, 'Adressen, functies en gebruik van locaties en gebouwen.'],
  ['organisatie', 'Organisatiestructuur', 'data', 'Team Dataplatform', true, true, 'Actuele hiërarchie van organisatieonderdelen, met codes en geldigheid.'],
  ['personeel', 'Personeelsbestand', 'data', 'Team HR-informatie', false, false, 'Medewerkers zonder direct herleidbare gegevens, voor analyse en onderzoek.'],
  ['bezetting', 'Personeelsbezetting', 'dash', 'Team HR-informatie', false, false, 'Bezetting en openstaande vacatures per organisatieonderdeel, per maand.'],
  ['samenvatten', 'Samenvatten', 'ai', 'Team AI-diensten', false, false, 'Maakt een samenvatting van lange documenten, met verwijzingen naar de bron.'],
  ['transcriptie', 'Transcriptie', 'ai', 'Team AI-diensten', true, false, 'Zet opnames van overleggen en interviews om in tekst, met sprekers en tijdcodes.'],
  ['vertalen', 'Vertalen', 'ai', 'Team AI-diensten', true, false, 'Vertaalt teksten en documenten tussen het Nederlands en andere talen.'],
  ['verzuim', 'Verzuim', 'data', 'Team HR-informatie', true, false, 'Verzuim per organisatieonderdeel en periode, geaggregeerd.'],
].map(([id, title, kind, owner, access, favourite, description]) => ({
  id, title, kind, owner, access: access ? 'met' : 'zonder', favourite, description,
}))
const OWNER_NAMES = [...new Set(CATALOGUE.map((product) => product.owner))].sort((a, b) =>
  a.localeCompare(b, 'nl'),
)

/** How a product meets each filter of the catalogue; a filter left out passes all. */
const PRODUCT_TESTS = {
  soort: (product, value) => !value.length || value.includes(product.kind),
  toegang: (product, value) => !value.length || value.includes(product.access),
  favoriet: (product, value) => !value || product.favourite,
  eigenaar: (product, value) => !value.length || value.includes(product.owner),
}

/** The catalogue's four filters, counted as a host counts: each option with the other filters. */
function catalogueFilters(values) {
  const passes = (product, skip) =>
    Object.entries(PRODUCT_TESTS).every(([key, test]) => key === skip || test(product, values[key]))
  const count = (key, keep) => CATALOGUE.filter((product) => passes(product, key) && keep(product)).length
  return [
    {
      key: 'soort', label: 'Soort', kind: 'multiselect', value: values.soort, default: [],
      options: Object.entries(PRODUCT_KIND_PLURALS).map(([value, label]) => ({
        value, label,
        count: count('soort', (product) => product.kind === value),
      })),
    },
    {
      key: 'toegang', label: 'Toegang', kind: 'multiselect', value: values.toegang, default: [],
      options: [
        { value: 'met', label: 'Met toegang', count: count('toegang', (product) => product.access === 'met') },
        { value: 'zonder', label: 'Zonder toegang', count: count('toegang', (product) => product.access === 'zonder') },
      ],
    },
    {
      key: 'favoriet', label: 'Favorieten', kind: 'toggle', value: values.favoriet, default: false,
      options: [{ value: 'ja', label: 'Alleen mijn favorieten', count: count('favoriet', (product) => product.favourite) }],
    },
    {
      key: 'eigenaar', label: 'Eigenaar', kind: 'multiselect', value: values.eigenaar, default: [],
      options: OWNER_NAMES.map((owner) => ({
        value: owner, label: owner, count: count('eigenaar', (product) => product.owner === owner),
      })),
    },
  ]
}

/**
 * A live catalogue: the host keeps the values, counts, and answers each change with new data and
 * new cards. The specimen's DOM stays; only `data` and `items` change.
 */
function catalogue(stage, values, settings = {}, collapsed = []) {
  const column = stage.querySelector('lintje-filter-column')
  const list = stage.querySelector('lintje-card-list')
  const show = (next) => {
    const shown = CATALOGUE.filter((product) =>
      Object.entries(PRODUCT_TESTS).every(([key, test]) => test(product, next[key])),
    )
    const filtered = Object.keys(PRODUCT_TESTS).some(
      (key) => JSON.stringify(next[key]) !== JSON.stringify(key === 'favoriet' ? false : []),
    )
    column.data = {
      ...settings,
      filters: catalogueFilters(next).map((filter) => ({ ...filter, collapsed: collapsed.includes(filter.key) })),
      count: filtered ? `${shown.length} van ${CATALOGUE.length} producten` : `${CATALOGUE.length} producten`,
    }
    list.items = shown.map((product) => ({
      id: product.id,
      title: product.title,
      href: '#el-filter-column',
      meta: [PRODUCT_KINDS[product.kind], product.owner],
      description: product.description,
    }))
  }
  show({ soort: [], toegang: [], favoriet: false, eigenaar: [], ...values })
  column.addEventListener('lintje-values-change', (event) => show(event.detail))
}

const COLUMN_HTML = `<lintje-filter-column>
  <lintje-card-list label="Producten" max-columns="2"></lintje-card-list>
</lintje-filter-column>`

/** Twelve owners, three of them chosen, two past the first five: folded, dots stand before both. */
const LONG_LIST = {
  key: 'eigenaar', label: 'Eigenaar', kind: 'multiselect', default: [],
  value: ['o1', 'o7', 'o10'],
  options: [
    ['Directie Bedrijfsvoering', 14], ['Dienst Vergunningen', 11], ['Team Dataplatform', 9], ['Team AI-diensten', 8],
    ['Directie Toezicht', 6], ['Team Loketten', 5], ['Team Financiën', 4], ['Team Vastgoed', 3],
    ['Team Communicatie', 2], ['Team HR-informatie', 2], ['Dienst Subsidies', 1], ['Team Juridisch', 1],
  ].map(([label, count], index) => ({ value: `o${index}`, label, count })),
}

/** One parent with ten children, one of them chosen past the first five. */
const LONG_TREE = {
  key: 'indeling', label: 'Indeling', kind: 'tree', value: ['k7'], default: [],
  options: [
    {
      value: 'bv', label: 'Directie Bedrijfsvoering', count: 37,
      children: [
        ['Financiën', 4], ['Inkoop', 6], ['HR-informatie', 2], ['Vastgoed', 3], ['Communicatie', 2],
        ['Juridisch', 1], ['Archief', 5], ['Facilitair', 3], ['Loketten', 5], ['Dataplatform', 6],
      ].map(([name, count], index) => ({ value: `k${index}`, label: `Team ${name}`, count })),
    },
    { value: 'dv', label: 'Dienst Vergunningen', count: 11 },
  ],
}

/** Every form once, for the column: the host answers with the values, the counts stay. */
const EVERY_FORM = [
  { key: 'zoek', label: 'Zoeken', kind: 'text', value: '', default: '', placeholder: 'Titel of beschrijving' },
  {
    key: 'soort', label: 'Soort', kind: 'multiselect', value: [], default: [],
    options: [
      { value: 'data', label: 'Dataproducten', count: 5 },
      { value: 'ai', label: 'AI-diensten', count: 4 },
      { value: 'dash', label: 'Dashboards', count: 3 },
    ],
  },
  {
    key: 'loket', label: 'Loket', kind: 'multiselect', value: [], default: [],
    options: ['Almere', 'Assen', 'Den Haag', 'Groningen', 'Leeuwarden', 'Maastricht', 'Utrecht', 'Zwolle'].map(
      (label, index) => ({ value: label.toLowerCase().replace(' ', '-'), label, count: (index * 3) % 7 }),
    ),
  },
  {
    key: 'indeling', label: 'Indeling', kind: 'tree', value: [], default: [],
    options: [
      { value: 'dv', label: 'Dienst Vergunningen', count: 1 },
      {
        value: 'bv', label: 'Directie Bedrijfsvoering', count: 5,
        children: [
          { value: 'fin', label: 'Team Financiën', count: 1 },
          { value: 'hr', label: 'Team HR-informatie', count: 3 },
          { value: 'vg', label: 'Team Vastgoed', count: 1 },
        ],
      },
    ],
  },
  {
    key: 'thema', label: 'Thema', kind: 'tags', value: [], default: [],
    options: [
      { value: 'doc', label: 'Documenten', count: 3 },
      { value: 'pers', label: 'Personeel', count: 3 },
      { value: 'taal', label: 'Taal', count: 3 },
      { value: 'org', label: 'Organisatie', count: 2 },
    ],
  },
  {
    key: 'eigenaar', label: 'Eigenaar', kind: 'select', value: '', default: '',
    options: [
      { value: '', label: 'Alle eigenaren', count: 12 },
      { value: 'ai', label: 'Team AI-diensten', count: 4 },
      { value: 'hr', label: 'Team HR-informatie', count: 3 },
    ],
  },
  {
    key: 'toegang', label: 'Toegang', kind: 'segmented', value: 'alle', default: 'alle',
    options: [
      { value: 'alle', label: 'Alle' },
      { value: 'met', label: 'Met' },
      { value: 'zonder', label: 'Zonder' },
    ],
  },
  {
    key: 'favoriet', label: 'Favorieten', kind: 'toggle', value: false, default: false,
    options: [{ value: 'ja', label: 'Mijn favorieten', count: 2 }],
  },
  {
    key: 'minstens', label: 'Gebruikers, minstens', kind: 'number', value: null, default: null,
    min: 0, step: 10,
  },
  {
    key: 'wachttijd', label: 'Wachttijd, hoogstens', kind: 'slider', value: 10, default: 10,
    steps: [1, 2, 5, 10], unit: 'werkdagen',
  },
  {
    key: 'gebruikers', label: 'Gebruikers', kind: 'range', value: [0, 5], default: [0, 5],
    steps: [0, 50, 100, 250, 500, 1000], distribution: [2, 2, 3, 2, 3],
  },
  {
    key: 'bijgewerkt', label: 'Bijgewerkt', kind: 'date-range',
    value: { from: null, to: null }, default: { from: null, to: null }, max: '2026-10-02',
    presets: [
      { label: 'Laatste 7 dagen', from: '2026-09-26', to: '2026-10-02', count: 8 },
      { label: 'Laatste 14 dagen', from: '2026-09-19', to: '2026-10-02', count: 10 },
    ],
  },
]

export default {
  elements: [
{
      tag: 'lintje-filter-bar',
      wide: true,
      title: 'De filterbalk: de filters die de pagina declareert, als zone en als blad',
      // A page holds one filter bar in the shell: one bar per page writes the store that says
      // whether the sheet is open. The style guide page has no other such bar, so this one
      // stands once, full width; the standalone bar under it keeps its own sheet.
      specimens: [
        {
          label: 'Drie filters',
          note: 'Onder de balk staat wat de host hoort.',
          html: '<lintje-filter-bar></lintje-filter-bar>',
          setup(stage) {
            const bar = stage.querySelector('lintje-filter-bar')
            bar.data = {
              open: true,
              filters: [
                {
                  key: 'region',
                  label: 'Regio',
                  kind: 'select',
                  value: 'alle',
                  default: 'alle',
                  options: REGIONS,
                },
                {
                  key: 'kind',
                  label: 'Soort loket',
                  kind: 'segmented',
                  value: 'alle',
                  default: 'alle',
                  options: KINDS,
                },
                {
                  key: 'period',
                  label: 'Periode',
                  kind: 'date-range',
                  value: { from: '2026-09-01', to: '2026-09-08' },
                  default: { from: '2026-09-01', to: '2026-09-08' },
                  max: '2026-09-08',
                },
              ],
            }
            const say = log(stage)
            bar.addEventListener('lintje-values-change', (event) => {
              say(`lintje-values-change ${JSON.stringify(event.detail)}`)
            })
          },
        },
        {
          label: 'Los op de pagina',
          note:
            'Met `standalone` hoort de balk niet bij de schil en schrijft hij daar niets. Onder ' +
            '768 px is de zin een knop die het eigen filterblad van de balk opent.',
          html: '<lintje-filter-bar></lintje-filter-bar>',
          setup(stage) {
            const bar = stage.querySelector('lintje-filter-bar')
            const filters = [
              {
                key: 'region',
                label: 'Regio',
                kind: 'select',
                value: 'alle',
                default: 'alle',
                options: REGIONS,
              },
              {
                key: 'kind',
                label: 'Soort loket',
                kind: 'segmented',
                value: 'alle',
                default: 'alle',
                options: KINDS,
              },
            ]
            bar.data = { standalone: true, open: true, filters }
            const say = log(stage)
            // The host confirms what the bar commits with the next `data`.
            bar.addEventListener('lintje-values-change', (event) => {
              say(`lintje-values-change ${JSON.stringify(event.detail)}`)
              bar.data = {
                ...bar.data,
                filters: filters.map((filter) => ({ ...filter, value: event.detail[filter.key] })),
              }
            })
          },
        },
        {
          label: 'Schuifregelaar met tekstuele stappen',
          note: 'De gekozen stap staat ook in de zin boven de filters.',
          html: '<lintje-filter-bar></lintje-filter-bar>',
          setup(stage) {
            const bar = stage.querySelector('lintje-filter-bar')
            const level = {
              key: 'level',
              label: 'Niveau',
              kind: 'slider',
              steps: ['Laag', 'Midden', 'Hoog'],
              value: 'Hoog',
              default: 'Laag',
            }
            bar.data = { standalone: true, open: true, filters: [level] }
            bar.addEventListener('lintje-values-change', (event) => {
              bar.data = { ...bar.data, filters: [{ ...level, value: event.detail.level }] }
            })
          },
        },
        {
          label: 'Een afwijkend segmentenfilter',
          note: 'Een filter dat afwijkt van zijn standaard krijgt de stip bij zijn label, als lijst en als segmenten.',
          html: '<lintje-filter-bar></lintje-filter-bar>',
          setup(stage) {
            stage.querySelector('lintje-filter-bar').data = {
              standalone: true,
              open: true,
              filters: [
                {
                  key: 'region',
                  label: 'Regio',
                  kind: 'select',
                  value: REGIONS[1].value,
                  default: 'alle',
                  options: REGIONS,
                },
                {
                  key: 'kind',
                  label: 'Soort loket',
                  kind: 'segmented',
                  value: 'mobile',
                  default: 'alle',
                  options: KINDS,
                },
              ],
            }
          },
        },
      ],
    },
    {
      tag: 'lintje-filter-column',
      wide: true,
      title: 'De filters van een lijst als kolom ernaast',
      specimens: [
        {
          label: 'Een catalogus in rust',
          note: 'Een keuze werkt meteen: de kaarten en de aantallen veranderen, zonder knop ernaast.',
          html: COLUMN_HTML,
          setup(stage) {
            catalogue(stage)
          },
        },
        {
          label: 'Na een keuze',
          note: 'Boven de kaarten staat wat er gekozen is, met het aantal; de eerste kaart blijft op haar plek.',
          html: COLUMN_HTML,
          setup(stage) {
            catalogue(stage, { soort: ['data'], toegang: ['met'] })
          },
        },
        {
          label: 'Zonder het woord “Filters”',
          note: 'Met heading: false staat het woord er niet; de ruimte blijft, dus de eerste groep begint nog op de hoogte van de eerste kaart.',
          html: COLUMN_HTML,
          setup(stage) {
            catalogue(stage, {}, { heading: false })
          },
        },
        {
          label: 'Groepen die dicht beginnen',
          note: 'Favorieten en Eigenaar hebben collapsed: hun naam opent ze. Een dichte groep noemt hoeveel van haar keuzes gelden; de chips boven de kaarten tonen ze.',
          html: COLUMN_HTML,
          setup(stage) {
            catalogue(stage, { eigenaar: [OWNER_NAMES[0], OWNER_NAMES[1]] }, {}, ['favoriet', 'eigenaar'])
          },
        },
        {
          label: 'Een lange lijst',
          note: 'Vijf rijen en elke keuze verderop, met puntjes waar opties zijn overgeslagen. De knop opent de rest op haar plek; een keuze daar uitvinken haalt haar rij weer weg. Typen klapt de lijst in en telt alleen de treffers. Een ouder met tien kinderen doet hetzelfde. `max-items` op de kolom zet een ander aantal.',
          html: COLUMN_HTML,
          setup(stage) {
            const column = stage.querySelector('lintje-filter-column')
            column.data = { filters: [LONG_LIST, LONG_TREE, EVERY_FORM[1]], count: '12 producten' }
            stage.querySelector('lintje-card-list').items = CATALOGUE.slice(0, 4).map((product) => ({
              id: product.id,
              title: product.title,
              meta: [PRODUCT_KINDS[product.kind], product.owner],
              description: product.description,
            }))
            column.addEventListener('lintje-values-change', (event) => {
              column.data = {
                ...column.data,
                filters: column.data.filters.map((filter) => ({ ...filter, value: event.detail[filter.key] })),
              }
            })
          },
        },
        {
          label: 'Elke soort filter',
          note: 'Twaalf soorten onder elkaar; een lijst van acht of meer opties krijgt een zoekveld.',
          html: COLUMN_HTML,
          setup(stage) {
            const column = stage.querySelector('lintje-filter-column')
            column.data = { filters: EVERY_FORM, count: '12 producten' }
            stage.querySelector('lintje-card-list').items = CATALOGUE.slice(0, 4).map((product) => ({
              id: product.id,
              title: product.title,
              meta: [PRODUCT_KINDS[product.kind], product.owner],
              description: product.description,
            }))
            const say = log(stage)
            // The host confirms what the column commits with the next `data`.
            column.addEventListener('lintje-values-change', (event) => {
              say(`lintje-values-change ${JSON.stringify(event.detail)}`)
              column.data = {
                ...column.data,
                filters: column.data.filters.map((filter) => ({ ...filter, value: event.detail[filter.key] })),
              }
            })
          },
        },
        {
          label: 'Meer keuzes dan de regel past',
          note: 'Wat niet op de regel past, staat achter “+n”; de regel blijft één regel hoog.',
          html: COLUMN_HTML,
          setup(stage) {
            catalogue(stage, { soort: ['data', 'ai', 'dash'], eigenaar: OWNER_NAMES })
          },
        },
      ],
    },
    {
      tag: 'lintje-filter-zone',
      wide: true,
      title: 'De zone met de filters en de “Je ziet”-zin, in te klappen',
      specimens: [
        {
          label: 'Open met twee filters',
          html: `<lintje-filter-zone total="2" modified="0">${CONTROLS(false)}</lintje-filter-zone>`,
          setup(stage) {
            const zone = stage.querySelector('lintje-filter-zone')
            zone.open = true
            zone.sentence = sentence(ALL.value)
            fillControls(stage)
            // The zone reports the reader's wish; its owner keeps `open`.
            zone.addEventListener('lintje-zone-open-change', (event) => (zone.open = event.detail.open))
          },
        },
        {
          label: 'Dichtgeklapt tot de zin',
          html: `<lintje-filter-zone total="2" modified="1">${CONTROLS(false)}</lintje-filter-zone>`,
          setup(stage) {
            const zone = stage.querySelector('lintje-filter-zone')
            zone.open = false
            // One filter differs from its default: the zone counts it and offers "Standaard herstellen".
            zone.sentence = sentence(REGIONS[1].value)
            fillControls(stage, REGIONS[1].value)
            stage.querySelector('lintje-field').setAttribute('modified', '')
            zone.addEventListener('lintje-zone-open-change', (event) => (zone.open = event.detail.open))
          },
        },
        {
          label: 'Dichtgeklapt met een lange zin',
          note:
            'Een zin die niet past, staat met een aanwijzer heel in de tooltip. Op een telefoon ' +
            'loopt hij door.',
          html: `<lintje-filter-zone total="2" modified="0">${CONTROLS(false)}</lintje-filter-zone>`,
          setup(stage) {
            const zone = stage.querySelector('lintje-filter-zone')
            zone.open = false
            zone.sentence = [
              ...sentence(ALL.value).slice(0, -1),
              { text: ' · ', emphasis: false },
              { text: 'Periode ', emphasis: false },
              { text: 'de afgelopen twaalf maanden, zonder de feestdagen en de weken van de zomersluiting', emphasis: true },
              { text: '.', emphasis: false },
            ]
            fillControls(stage)
            zone.addEventListener('lintje-zone-open-change', (event) => (zone.open = event.detail.open))
          },
        },
      ],
    },
    {
      tag: 'lintje-filter-sheet',
      title: 'Het filterblad onderin beeld: dezelfde filters, gestapeld, met Toepassen',
      specimens: [
        {
          label: 'Gesloten',
          note: 'De knop opent het blad.',
          html: `<lintje-button variant="secondary">Filters openen</lintje-button>
            <lintje-filter-sheet>${CONTROLS(true)}</lintje-filter-sheet>`,
          setup(stage) {
            const sheet = stage.querySelector('lintje-filter-sheet')
            sheet.sentence = sentence(ALL.value)
            fillControls(stage)
            stage.querySelector('lintje-button').addEventListener('click', () => (sheet.open = true))
            // The owner closes the sheet: on the scrim, the cross, Escape and "Toepassen".
            for (const name of ['lintje-close', 'lintje-filters-apply']) {
              sheet.addEventListener(name, () => (sheet.open = false))
            }
          },
        },
        {
          label: 'Open op een telefoon',
          note: 'Een blad van onderen zoals elk blad op een telefoon, op de kleur van de filters.',
          frame: true,
          phone: true,
          html: `<lintje-filter-sheet>${CONTROLS(true)}</lintje-filter-sheet>`,
          setup(stage) {
            const sheet = stage.querySelector('lintje-filter-sheet')
            sheet.sentence = sentence(ALL.value)
            fillControls(stage)
            sheet.open = true
          },
        },
      ],
    },
  ],
}
