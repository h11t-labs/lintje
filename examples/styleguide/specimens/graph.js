// The graph category (Netwerk): the specimens of its elements.
import { basicGraph } from '../basics.js'
import { log } from '../shared.js'
import {
  caseGraph,
  groupGraph,
  networkGraph,
  partnerGraph,
  personGraph,
  personGraphWith,
  relationGraph,
  ruleGraph,
  sourceGraph,
  stateGraph,
} from '../../_data/graph.js'

const GRAPH_TILE = '<lintje-graph></lintje-graph>'
const EVENTS = [
  'lintje-node-select',
  'lintje-node-toggle',
  'lintje-node-expand',
  'lintje-edge-select',
  'lintje-edge-open',
]

/**
 * A host that keeps what the reader chose, folded and opened, as it would in its URL, and loads
 * the neighbours of a node with `more` when asked, a moment later.
 */
function host(tile) {
  tile.addEventListener('lintje-node-select', (event) => {
    tile.data = { ...tile.data, selected: event.detail.id }
  })
  tile.addEventListener('lintje-edge-select', (event) => {
    tile.data = { ...tile.data, selectedEdge: event.detail.id }
  })
  tile.addEventListener('lintje-node-toggle', (event) => {
    const { id, open } = event.detail
    const opened = tile.data.opened ?? []
    const collapsed = tile.data.collapsed ?? []
    if (id.startsWith('groep:'))
      tile.data = {
        ...tile.data,
        opened: open ? [...opened, id] : opened.filter((item) => item !== id),
      }
    else
      tile.data = {
        ...tile.data,
        collapsed: open ? collapsed.filter((item) => item !== id) : [...collapsed, id],
      }
  })
}

function graphSetup(data, extra = {}) {
  return (stage) => {
    const tile = stage.querySelector('lintje-graph')
    tile.data = {
      footnote: 'Bron: fictieve demogegevens',
      expandable: true,
      download: { filename: 'relaties' },
      ...data,
      ...extra,
    }
    host(tile)
    const say = log(stage)
    for (const name of EVENTS) {
      tile.addEventListener(name, (event) => say(`${name} ${JSON.stringify(event.detail)}`))
    }
  }
}

/** The person graph that grows: the host loads what hangs behind a node when the reader asks. */
function growSetup(stage) {
  graphSetup(personGraph, { title: 'Een persoon en diens relaties', layout: undefined })(stage)
  const tile = stage.querySelector('lintje-graph')
  const loaded = []
  tile.addEventListener('lintje-node-expand', (event) => {
    setTimeout(() => {
      loaded.push(event.detail.id)
      const { nodes, edges } = personGraphWith(loaded)
      tile.data = { ...tile.data, nodes, edges }
    }, 800)
  })
}

/** A small tile for one state of a node. */
function stateSetup(data, extra = {}, after) {
  return (stage) => {
    const tile = stage.querySelector('lintje-graph')
    tile.data = { ...stateGraph, layout: 'layered-down', height: 360, ...data, ...extra }
    host(tile)
    if (after) void tile.updateComplete.then(() => requestAnimationFrame(() => after(tile)))
  }
}

/** The node by its id, in the tile's drawing. */
const nodeIn = (tile, id) => tile.shadowRoot.querySelector(`[data-node="${id}"]`)

/** A small tile of the relation register, with the log of what the host hears. */
function relationSetup(extra = {}, after) {
  return (stage) => {
    graphSetup(relationGraph, { layout: 'force', height: 360, expandable: false, download: undefined, ...extra })(stage)
    const tile = stage.querySelector('lintje-graph')
    if (after) void tile.updateComplete.then(() => requestAnimationFrame(() => after(tile)))
  }
}

export default {
  elements: [
    {
      tag: 'lintje-graph',
      wide: true,
      title: 'Entiteitendiagram: knopen en relaties die zichzelf indelen, in- en uitklappen en zoomen',
      specimens: [
        {
          label: 'Twee personen',
          note: 'De lijn verbindt twee personen via hun id. Kies een persoon om de verbinding te zien.',
          html: GRAPH_TILE,
          setup: (stage) => host(basicGraph(stage)),
        },
        {
          label: 'Een zaak met haar betrokkenen',
          note: 'Eén knoop houdt de meeste andere vast, dus radiaal: de lijnen buigen om het middelpunt, met het woord van elke relatie erop.',
          html: GRAPH_TILE,
          setup: graphSetup(caseGraph, { title: 'Zaak 2026-04471' }),
        },
        {
          label: 'Waar de cijfers vandaan komen',
          note: 'Een keten van gerichte relaties, dus gelaagd naar rechts; een relatie met een getal tekent dikker.',
          html: GRAPH_TILE,
          setup: graphSetup(sourceGraph, { title: 'Herkomst van de cijfers' }),
        },
        {
          label: 'Gelaagd met haakse lijnen',
          note: 'Met `lines: \'orthogonal\'` tekent een gelaagde indeling in rechte hoeken.',
          html: GRAPH_TILE,
          setup: graphSetup(sourceGraph, { title: 'Herkomst van de cijfers, haaks', lines: 'orthogonal' }),
        },
        {
          label: 'Wie met wie samenwerkt',
          note: 'Een hiërarchie waarin een gemeente en een stichting twee ouders hebben: gelaagd omlaag.',
          html: GRAPH_TILE,
          setup: graphSetup(partnerGraph, { title: 'Samenwerking' }),
        },
        {
          label: 'Regelingen die naar elkaar verwijzen',
          note: 'Een kring en een relatie in beide richtingen: kracht. De status staat onder de naam, met zijn stip.',
          html: GRAPH_TILE,
          setup: graphSetup(ruleGraph, { title: 'Regelingen' }),
        },
        {
          label: 'Een persoon die groeit op aanvraag',
          note: 'Een knoop met `more` haalt zijn relaties op met `lintje-node-expand`; de teller is bezig tot de host ze stuurt. Meer dan vijf van één soort worden een groep.',
          html: GRAPH_TILE,
          setup: growSetup,
        },
        {
          label: 'Een netwerk van tweehonderd knopen',
          note: 'Boven honderd knopen wordt de indeling in een worker berekend; uitgezoomd is een knoop een merkteken en staat rechtsonder het overzicht.',
          html: GRAPH_TILE,
          setup: graphSetup(networkGraph(), { title: 'Netwerk' }),
        },
        {
          label: 'Op een applicatiepagina',
          note: 'Het attribuut `plain` laat de tegel weg. De kop of tab van de pagina noemt de graaf.',
          html: '<lintje-graph plain></lintje-graph>',
          setup: graphSetup(partnerGraph, { title: undefined, height: 360 }),
        },
        {
          label: 'Zonder legenda',
          note: 'Met `legend: false` staat er geen legenda boven de tekening, en tekent hij elke soort.',
          html: GRAPH_TILE,
          setup: graphSetup(partnerGraph, { title: 'Samenwerking', legend: false, height: 360 }),
        },
        {
          label: 'Rust',
          note: 'Niets achter een knoop te zien: geen teller. De "−" van het middelpunt wacht op de aanwijzer.',
          html: GRAPH_TILE,
          setup: stateSetup({ title: 'Rust' }),
        },
        {
          label: 'Onder de aanwijzer',
          note: 'De lichte vulling en de "−"; na 300 ms de tooltip met de relaties als zinnen.',
          html: GRAPH_TILE,
          setup: stateSetup({ title: 'Onder de aanwijzer' }, {}, (tile) =>
            nodeIn(tile, 'rvg')?.dispatchEvent(new PointerEvent('pointerenter')),
          ),
        },
        {
          label: 'Met focus',
          note: 'De focusring, de "−" en de tooltip meteen. Tab gaat van de knoop naar haar teller; de pijltjes gaan naar een buur, Home naar het middelpunt.',
          html: GRAPH_TILE,
          setup: stateSetup({ title: 'Met focus' }, {}, (tile) => {
            // Only where nothing else holds the focus: a reader on the page keeps theirs.
            if (document.activeElement === document.body) nodeIn(tile, 'rvg')?.focus({ preventScroll: true })
          }),
        },
        {
          label: 'Gekozen',
          note: 'De accentrand en de lichte vulling, zonder tooltip: de host toont de relaties van de gekozen knoop. De buren blijven in het licht.',
          html: GRAPH_TILE,
          setup: stateSetup({ title: 'Gekozen', selected: 'rvg' }),
        },
        {
          label: 'Ingeklapt',
          note: 'De "+3" staat altijd; de tooltip noemt eerst wat verborgen is. Wat achter een knoop hangt, bereikt het middelpunt alleen via die knoop.',
          html: GRAPH_TILE,
          setup: stateSetup({ title: 'Ingeklapt', collapsed: ['rvg'] }),
        },
        {
          label: 'Groep',
          note: 'Meer dan vijf van één soort aan één knoop: een stapeltje met de "+12"; een klik op de teller opent ze.',
          html: GRAPH_TILE,
          setup: stateSetup(groupGraph, { title: 'Groep' }),
        },
        {
          label: 'Buiten het licht',
          note: 'Een andere knoop is gekozen: wat er niet aan hangt, stapt terug. Het icoon, de rand en de lijn vervagen tot 45 %, de naam blijft leesbaar.',
          html: GRAPH_TILE,
          setup: stateSetup({ title: 'Buiten het licht', selected: 'dienst' }),
        },
        {
          label: 'Kiesbare lijnen',
          note: 'Een lijn met een `id` is te kiezen: haar woord staat in een kader. De eigenaar van het adres is afgeleid, zonder id, en houdt haar woord zonder kader. Een klik of tik op een lijn kiest haar en stuurt `lintje-edge-select`.',
          html: GRAPH_TILE,
          setup: relationSetup({ title: 'Kiesbare lijnen' }),
        },
        {
          label: 'Gekozen lijn',
          note: 'Dikker in de rand van een gekozen knoop, het woord vet en zonder tooltip; haar twee knopen blijven in het licht. Een tweede klik laat haar gekozen; Escape of een klik op de achtergrond maakt de keuze ongedaan, een dubbelklik of Enter stuurt `lintje-edge-open`.',
          html: GRAPH_TILE,
          setup: relationSetup({ title: 'Gekozen lijn', selectedEdge: 'relatie-6' }),
        },
        {
          label: 'Lijn met focus',
          note: 'Tab gaat vanaf de knoop met de focus door haar kiesbare lijnen, met de klok mee vanaf boven. De focusring loopt langs de lijn; Spatie of Enter kiest haar.',
          html: GRAPH_TILE,
          setup: relationSetup({ title: 'Lijn met focus' }, (tile) =>
            // The state the focus brings, as "Onder de aanwijzer" brings the pointer's: the reader
            // keeps the page's own focus, wherever the specimen draws.
            tile.shadowRoot.querySelector('.lintje-graph__line-stop')?.dispatchEvent(new FocusEvent('focus')),
          ),
        },
        {
          label: 'Uitgezoomd',
          note: 'Een merkteken met het icoon in de kleur van zijn soort, de naam ernaast waar hij past; ver uitgezoomd alleen het icoon.',
          html: GRAPH_TILE,
          setup: graphSetup(networkGraph(), { title: 'Uitgezoomd', height: 280 }),
        },
      ],
    },
  ],
}
