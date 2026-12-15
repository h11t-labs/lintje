// The map category (Kaart): the specimens of its elements.
import { linkLog, log } from '../shared.js'
import { originCountries, desks, origin, meta } from '../../_data/load.js'

// The nine data colours after the first eight, with the Dutch name the legend shows.
const SERIES = [
  ['dark-green', 'Donkergroen'],
  ['purple', 'Paars'],
  ['ruby-red', 'Robijnrood'],
  ['yellow', 'Geel'],
  ['dark-brown', 'Donkerbruin'],
  ['brown', 'Bruin'],
  ['dark-blue', 'Donkerblauw'],
  ['light-blue', 'Lichtblauw'],
  ['moss-green', 'Mosgroen'],
]

// Fictional work areas, rough rings of [lon, lat] over the country; one has no figure.
const ZONES = [
  ['wg-noord', 'Werkgebied Noord', 214, [[5.2, 52.75], [7.2, 52.75], [7.2, 53.45], [6.2, 53.5], [5.2, 53.25]]],
  ['wg-oost', 'Werkgebied Oost', 132, [[5.6, 51.85], [6.9, 51.85], [7.05, 52.7], [5.6, 52.65]]],
  ['wg-midden', 'Werkgebied Midden', 87, [[5.05, 51.85], [5.55, 51.85], [5.55, 52.65], [5.05, 52.5]]],
  ['wg-west', 'Werkgebied West', 301, [[4.1, 51.85], [5.0, 51.85], [5.0, 52.7], [4.55, 52.7]]],
  ['wg-zuidwest', 'Werkgebied Zuidwest', null, [[3.4, 51.2], [4.3, 51.2], [4.3, 51.75], [3.4, 51.75]]],
  ['wg-zuid', 'Werkgebied Zuid', 45, [[4.4, 50.75], [6.1, 50.75], [6.1, 51.8], [4.4, 51.8]]],
].map(([id, label, value, polygon]) => ({
  id, label, value, polygon,
  detail: value == null ? undefined : `${Math.round(value / 7)} per dag`,
}))

// Fictional figures per province, by its ISO 3166-2 code; one has no figure.
const PROVINCES = [
  ['NL-GR', 'Groningen', 412],
  ['NL-FR', 'Fryslân', 365],
  ['NL-DR', 'Drenthe', 248],
  ['NL-OV', 'Overijssel', 690],
  ['NL-FL', 'Flevoland', 231],
  ['NL-GE', 'Gelderland', 1204],
  ['NL-UT', 'Utrecht', 958],
  ['NL-NH', 'Noord-Holland', 1873],
  ['NL-ZH', 'Zuid-Holland', 2116],
  ['NL-ZE', 'Zeeland', null],
  ['NL-NB', 'Noord-Brabant', 1342],
  ['NL-LI', 'Limburg', 587],
].map(([id, label, value]) => ({ id, label, value }))

const KIND_SERIES = { counter: 'dark-green', service: 'purple' }
const LIGHT_SERIES = [
  ['mint-green', 'Mintgroen'],
  ['pink', 'Roze'],
  ['light-blue', 'Lichtblauw'],
]
// The same kinds as series keys of their own, styled rather than named after a colour.
const KIND_STYLED = { counter: 'balie', service: 'servicepunt' }

// "Overig" has no coordinates in the demo data: it counts towards the scale and draws no flow.
// A fictional round through a town: six stops in order, two reached by a stretch whose way is
// not known.
const ROUTE_STOPS = [
  ['r-1', 'Vertrek', 5.1098, 52.0894, 'mint-green'],
  ['r-2', 'Kruispunt Noord', 5.1182, 52.0951, 'mint-green'],
  ['r-3', 'Plein', 5.1213, 52.0907, 'mint-green', true],
  ['r-4', 'Brug', 5.1269, 52.0868, 'orange'],
  ['r-5', 'Parkeerplaats', 5.1338, 52.0899, 'orange', true],
  ['r-6', 'Aankomst', 5.1305, 52.0952, 'mint-green'],
]

const ROUTE = {
  variant: 'route', geo: 'netherlands', fit: 'data', height: 320,
  values: ROUTE_STOPS.map(([id, label, lon, lat, series, estimated]) => ({
    id, label, value: null, lon, lat, series, estimated,
  })),
  seriesLabels: { 'mint-green': 'Gezien', orange: 'Gemeld' },
  estimateLabel: 'Weg niet bekend',
  description: 'Een route van zes punten door een stad, in volgorde; twee stukken zijn gestippeld omdat de weg ertussen niet bekend is.',
}

const MAPS = [
  {
    id: 'map-flows', label: 'Stromen', title: 'Aanvragen uit het buitenland',
    note: 'De variant `flows` trekt lijnen naar één bestemming.',
    data: {
      variant: 'flows', geo: 'world', unit: 'aanvragen', height: 320,
      destination: { lon: meta.head_office.lon, lat: meta.head_office.lat, label: meta.head_office.label },
      values: origin.map((place) => ({
        id: place.id ?? 'other',
        label: place.label,
        value: place.value,
        detail: `${place.files} dossiers`,
        lon: place.lon ?? undefined,
        lat: place.lat ?? undefined,
      })),
      description: 'Aanvragen uit het buitenland, van de woonplaats van de aanvrager naar het hoofdkantoor in Den Haag; de lijndikte is het aantal aanvragen.',
      subtitle: 'Vandaag · naar woonplaats van de aanvrager',
    },
  },
  {
    id: 'map-points', label: 'Punten', title: 'Kaart · punten',
    note: 'De variant `points` zet een stip op elke plek.',
    data: {
      variant: 'points', geo: 'netherlands', unit: 'aanvragen', height: 320,
      values: desks.map((point) => ({
        id: point.id, label: point.map_label, value: point.requests,
        detail: `${point.wait_time} min wachttijd`, lon: point.lon, lat: point.lat,
      })),
      description: 'Loketten in Nederland; de grootte van de stip is het aantal aanvragen.',
    },
  },
  {
    id: 'map-route', label: 'Route', title: 'Kaart · route',
    note: 'De variant `route` verbindt de punten in hun volgorde, met een pijlpunt in de richting. Een punt met `estimated` is bereikt langs een aangenomen stuk: gestippeld, zoals een raming, met `estimateLabel` in de legenda. Met `fit: \'data\'` opent de kaart op de punten, tot op straatniveau.',
    data: ROUTE,
  },
  {
    // Every point a series: the nine newer data colours, each with its own shape (rule 13).
    id: 'map-series', label: 'Punten in reeksen', title: 'Kaart · reeksen',
    note: 'De variant `points` met `series` geeft elke reeks een eigen kleur en vorm.',
    data: {
      variant: 'points', geo: 'netherlands', unit: 'aanvragen', height: 320,
      values: desks.map((point, i) => ({
        id: point.id, label: point.map_label, value: point.requests,
        detail: `${point.wait_time} min wachttijd`, lon: point.lon, lat: point.lat,
        series: SERIES[i % SERIES.length][0],
      })),
      seriesLabels: Object.fromEntries(SERIES),
      description: 'Loketten in Nederland in negen reeksen, elk met een eigen kleur en vorm; de grootte van het teken is het aantal aanvragen.',
    },
  },
  {
    id: 'map-choropleth', label: 'Choropleet', title: 'Kaart · choropleet',
    note: 'De variant `choropleth` kleurt landen in klassen.',
    data: {
      variant: 'choropleth', geo: 'world', unit: 'aanvragen', height: 320,
      values: originCountries,
      description: 'Aanvragen uit het buitenland per land waar de aanvrager woont, in vijf klassen; landen zonder cijfer staan gearceerd.',
    },
  },
  {
    id: 'map-provinces', label: 'Provincies', title: 'Kaart · choropleet per provincie',
    note: 'De variant `choropleth` met `geo: provinces` kleurt de twaalf provincies in klassen, elk met haar ISO-code als id.',
    data: {
      variant: 'choropleth', geo: 'provinces', unit: 'aanvragen', height: 320,
      values: PROVINCES,
      description: 'Aanvragen per provincie in vijf klassen; Zeeland heeft geen cijfer en staat gearceerd.',
    },
  },
  {
    id: 'map-polygons', label: 'Vlakken', title: 'Kaart · vlakken',
    note: 'De variant `polygons` kleurt eigen vlakken in klassen.',
    data: {
      variant: 'polygons', geo: 'netherlands', unit: 'meldingen', height: 320,
      values: ZONES,
      description: 'Meldingen per werkgebied in vijf klassen; Werkgebied Zuidwest heeft geen cijfer en staat gearceerd.',
    },
  },
  {
    // Two layers, one map: the areas at the bottom, the desks on top, each in its own unit.
    id: 'map-plots', label: 'Lagen', title: 'Kaart · lagen',
    note: 'De variant `plots` legt vlakken en punten op één kaart.',
    data: {
      variant: 'plots', geo: 'netherlands', unit: 'aanvragen', height: 320, values: [],
      plots: [
        { variant: 'polygons', label: 'Werkgebieden', unit: 'meldingen', values: ZONES },
        {
          variant: 'points', label: 'Loketten',
          seriesLabels: { 'dark-green': 'Balie', purple: 'Servicepunt' },
          values: desks.map((point) => ({
            id: point.id, label: point.map_label, value: point.requests,
            detail: `${point.wait_time} min wachttijd`, lon: point.lon, lat: point.lat,
            series: KIND_SERIES[point.kind],
          })),
        },
      ],
      description: 'Meldingen per werkgebied in vijf klassen, met daarover de loketten: de grootte van het teken is het aantal aanvragen, de kleur en vorm het soort loket.',
    },
  },
  {
    // The light colours: in light each point has an edge in its own dark colour, for 3:1 on the land.
    id: 'map-light-colours', label: 'Lichte kleuren', title: 'Kaart · lichte kleuren',
    note: 'Mintgroen, roze en lichtblauw krijgen in licht een rand in hun eigen donkere kleur.',
    data: {
      variant: 'points', geo: 'netherlands', unit: 'aanvragen', height: 320,
      values: desks.map((point, i) => ({
        id: point.id, label: point.map_label, value: point.requests,
        lon: point.lon, lat: point.lat,
        series: LIGHT_SERIES[i % LIGHT_SERIES.length][0],
      })),
      seriesLabels: Object.fromEntries(LIGHT_SERIES),
      description: 'Loketten in Nederland in drie reeksen in lichte kleuren, elk met een eigen vorm; de grootte van het teken is het aantal aanvragen.',
    },
  },
  {
    id: 'map-point-size', label: 'Puntgrootte', title: 'Kaart · puntgrootte met de zoom',
    note: 'Met `size` is het aantal geen grootte (`by: none`) en groeit een punt mee met de zoom (`zoom: true`): zoom in en de punten blijven bij hun plek horen.',
    data: {
      variant: 'points', geo: 'netherlands', unit: 'loketten', height: 320,
      size: { by: 'none', min: 5, zoom: true },
      values: desks.map((point) => ({
        id: point.id, label: point.map_label, value: 1,
        detail: `${point.wait_time} min wachttijd`, lon: point.lon, lat: point.lat,
      })),
      description: 'Elk loket als één punt van vaste grootte, die met de zoom meegroeit.',
    },
  },
  {
    id: 'map-series-style', label: 'Reeksen in één kleur', title: 'Kaart · reeksen in één kleur',
    note: 'Met `seriesStyles` draagt de vorm het onderscheid en is de kleur neutraal: de bron is geen schaal.',
    data: {
      variant: 'points', geo: 'netherlands', unit: 'aanvragen', height: 320,
      seriesLabels: { balie: 'Balie', servicepunt: 'Servicepunt' },
      seriesStyles: {
        balie: { color: 'neutral', shape: 'square' },
        servicepunt: { color: 'neutral', shape: 'diamond' },
      },
      values: desks.map((point) => ({
        id: point.id, label: point.map_label, value: point.requests,
        detail: `${point.wait_time} min wachttijd`, lon: point.lon, lat: point.lat,
        series: KIND_STYLED[point.kind],
      })),
      description: 'Loketten per soort in één neutrale kleur: een vierkant is een balie, een ruit een servicepunt; de grootte is het aantal aanvragen.',
    },
  },
]

const MAP_TILE = '<lintje-map></lintje-map>'

// The layers a host offers for the desks: the same points, another figure.
const DESK_LAYERS = [
  { value: 'requests', label: 'Aanvragen' },
  { value: 'wait', label: 'Wachttijd' },
]

// One layer more than the tile's legend shows: the areas, the desks by kind and a route.
const FOUR_PLOTS = [
  { variant: 'polygons', label: 'Werkgebieden', unit: 'meldingen', values: ZONES },
  ...Object.entries({ counter: 'Balies', service: 'Servicepunten' }).map(([kind, label]) => ({
    variant: 'points', label, unit: 'aanvragen',
    seriesLabels: { [KIND_SERIES[kind]]: label },
    values: desks.filter((point) => point.kind === kind).map((point) => ({
      id: point.id, label: point.map_label, value: point.requests,
      detail: `${point.wait_time} min wachttijd`, lon: point.lon, lat: point.lat,
      series: KIND_SERIES[kind],
    })),
  })),
  {
    variant: 'route', label: 'Route', values: ROUTE.values,
    seriesLabels: ROUTE.seriesLabels, estimateLabel: ROUTE.estimateLabel,
  },
]

function mapSetup(map, extra = {}) {
  return (stage) => {
    const tile = stage.querySelector('lintje-map')
    tile.data = {
      ...map.data,
      ...extra,
      title: extra.title ?? map.title,
      footnote: 'Bron: fictieve demogegevens',
      expandable: true,
      download: { filename: map.id },
      controls: { lasso: true, circle: true, rect: true },
    }
    const say = log(stage)
    // A host keeps the area in its URL and sends it back; the specimen does the same.
    tile.addEventListener('lintje-area-select', (event) => {
      tile.data = { ...tile.data, selectedArea: event.detail.area }
    })
    for (const name of ['lintje-mark-select', 'lintje-layer-change', 'lintje-area-select']) {
      tile.addEventListener(name, (event) => say(`${name} ${JSON.stringify(event.detail)}`))
    }
  }
}

/** Runs `then` with a part of the map once it is drawn: its surface stands a few frames later. */
function whenDrawn(tile, selector, then, frames = 120) {
  const part = tile.shadowRoot?.querySelector(selector)
  if (part) then(part)
  else if (frames) requestAnimationFrame(() => whenDrawn(tile, selector, then, frames - 1))
}

// Development only; in production this is the organization's own GeoServer, and a host reads
// these values from its own configuration. The dark basemap is another layer of the same service.
const DEMO_BASEMAP = {
  kind: 'wms',
  url: 'https://ows.terrestris.de/osm/service',
  layers: 'OSM-WMS',
  attribution: '© OpenStreetMap contributors, via terrestris',
}
const DEMO_BASEMAP_DARK = { ...DEMO_BASEMAP, layers: 'Dark' }

export default {
  elements: [
    {
      tag: 'lintje-map',
      wide: true,
      title: 'Kaart, in een tegel of op de pagina: stromen, punten, reeksen, een route, choropleet, vlakken en lagen, ook op een ondergrond (WMS)',
      specimens: [
        ...MAPS.map((map) => ({
          label: map.label,
          note: map.note,
          html: MAP_TILE,
          setup: mapSetup(map),
        })),
        {
          label: 'Op een applicatiepagina',
          note: 'Het attribuut `plain` laat de tegel weg. De kop of tab van de pagina noemt de kaart.',
          html: '<lintje-map plain></lintje-map>',
          setup: mapSetup(MAPS.find((map) => map.id === 'map-points')),
        },
        {
          label: 'Punten met een link',
          note: 'Elke stip heeft een `href`. Een klik of Enter gaat erheen als de host het event niet annuleert; Cmd- of Ctrl-klik opent een nieuw tabblad.',
          html: MAP_TILE,
          setup(stage) {
            const tile = stage.querySelector('lintje-map')
            const points = MAPS.find((map) => map.id === 'map-points')
            tile.data = {
              ...points.data,
              title: 'Kaart · punten met een link',
              values: points.data.values.map((value) => ({ ...value, href: `?loket=${value.id}` })),
              footnote: 'Bron: fictieve demogegevens',
            }
            linkLog(stage, tile, ['lintje-mark-select'])
          },
        },
        {
          label: 'Met een keuze van kaartlagen',
          note: 'Met `layers` staat linksboven de keuze van kaartlagen; `layer` is de getoonde. Een keuze toont meteen en stuurt `lintje-layer-change`, de host bevestigt hem in de volgende `data`.',
          html: MAP_TILE,
          setup(stage) {
            const points = MAPS.find((map) => map.id === 'map-points')
            const layerData = (layer) => ({
              layers: DESK_LAYERS,
              layer,
              unit: layer === 'wait' ? 'min wachttijd' : 'aanvragen',
              values: desks.map((point) => ({
                id: point.id, label: point.map_label,
                value: layer === 'wait' ? point.wait_time : point.requests,
                lon: point.lon, lat: point.lat,
              })),
            })
            mapSetup(points, { ...layerData('requests'), title: 'Kaart · met een keuze van kaartlagen' })(stage)
            const tile = stage.querySelector('lintje-map')
            // The host confirms the layer and sends the figures that go with it.
            tile.addEventListener('lintje-layer-change', (event) => {
              tile.data = { ...tile.data, ...layerData(event.detail.value) }
            })
          },
        },
        {
          label: 'Meer dan drie lagen',
          note: 'Van een kaart met meer dan drie lagen toont de legenda in de tegel er drie; de rest staat onder \'Nog 1 laag\'. In de modal staat de hele legenda.',
          html: MAP_TILE,
          setup: mapSetup(MAPS.find((map) => map.id === 'map-plots'), {
            title: 'Kaart · vier lagen',
            plots: FOUR_PLOTS,
            description: 'Meldingen per werkgebied in vijf klassen, met daarover de balies, de servicepunten en een route door een stad.',
          }),
        },
        {
          label: 'Punt gekozen',
          note: 'Met `selectedId` is een punt gekozen: het staat omlijnd en het selectiepaneel linksonder, op een telefoon onder de kaart, noemt het, met een knop om de selectie op te heffen.',
          html: MAP_TILE,
          setup(stage) {
            const points = MAPS.find((map) => map.id === 'map-points')
            mapSetup(points, { selectedId: points.data.values[0].id, title: 'Kaart · punt gekozen' })(stage)
          },
        },
        {
          label: 'Gebied gekozen',
          note: 'Met `selectedArea` staat een getekend gebied op de kaart, hier een rechthoek als lasso van vier hoeken. Het selectiepaneel noemt hoeveel punten erin liggen.',
          html: MAP_TILE,
          setup: mapSetup(MAPS.find((map) => map.id === 'map-points'), {
            selectedArea: { kind: 'lasso', ring: [[4.2, 51.8], [5.3, 51.8], [5.3, 52.5], [4.2, 52.5]] },
            title: 'Kaart · gebied gekozen',
          }),
        },
        ...MAPS.map((map) => ({
          label: `${map.label} op een ondergrond`,
          note: `${map.note} De ondergrond is een WMS-kaart, in donker de donkere kaart van dezelfde dienst.`,
          html: MAP_TILE,
          // No `height`: the map takes its own, 400 px and 280 on a phone.
          setup: mapSetup(map, { basemap: DEMO_BASEMAP, basemapDark: DEMO_BASEMAP_DARK, height: undefined, title: `${map.title} · ondergrond` }),
        })),
        {
          label: 'Route met een punt van de host',
          note: 'Kiest de host een punt, uit een lijst naast de kaart, dan schuift de kaart het naar het midden als het niet vrij in beeld staat. De focus blijft waar hij is.',
          html: `<div class="guide__stack">${MAP_TILE}<div class="guide__row">${ROUTE_STOPS.map(([id, label]) => `<lintje-button variant="secondary" data-stop="${id}">${label}</lintje-button>`).join('')}</div></div>`,
          setup(stage) {
            const route = MAPS.find((map) => map.id === 'map-route')
            mapSetup(route, { basemap: DEMO_BASEMAP, basemapDark: DEMO_BASEMAP_DARK, height: undefined, title: 'Kaart · route, punt van de host' })(stage)
            const tile = stage.querySelector('lintje-map')
            for (const button of stage.querySelectorAll('[data-stop]'))
              button.addEventListener('click', () => {
                tile.data = { ...tile.data, selectedId: button.dataset.stop }
              })
          },
        },
        {
          label: 'Ingezoomd met het overzicht',
          note: 'Staat niet het hele gebied in beeld, dan staat rechtsonder, boven de schaal, het overzicht: de omtrek van het gebied en een kader voor wat in beeld is. Een klik gaat erheen, het kader is te slepen. Het staat er alleen als het vrij van de knoppen en het selectiepaneel past, en niet op een telefoon; `controls.overview: false` zet het uit. Deze kaart opent met `fit: \'data\'` op de punten rond Utrecht.',
          html: MAP_TILE,
          setup(stage) {
            const tile = stage.querySelector('lintje-map')
            tile.data = {
              variant: 'points',
              geo: 'netherlands',
              fit: 'data',
              unit: 'aanvragen',
              title: 'Kaart · ingezoomd, met het overzicht',
              footnote: 'Bron: fictieve demogegevens',
              expandable: true,
              description: 'Vier loketten rond Utrecht; de grootte van de stip is het aantal aanvragen.',
              values: [
                { id: 'utrecht', label: 'Utrecht', value: 120, lon: 5.12, lat: 52.09 },
                { id: 'amersfoort', label: 'Amersfoort', value: 70, lon: 5.39, lat: 52.16 },
                { id: 'nieuwegein', label: 'Nieuwegein', value: 40, lon: 5.08, lat: 52.03 },
                { id: 'zeist', label: 'Zeist', value: 30, lon: 5.24, lat: 52.09 },
              ],
            }
          },
        },
        {
          label: 'Ondergrond met lange bronvermelding',
          note: 'Op een telefoon loopt een lange bronvermelding over twee regels. De schaal en de hint staan erboven, de selectie in een rij onder de kaart.',
          // In a page of its own, 390 px wide: the map takes its phone layout only below 768 px.
          frame: true,
          phone: true,
          html: MAP_TILE,
          setup(stage) {
            const points = MAPS.find((map) => map.id === 'map-points')
            const basemap = { ...DEMO_BASEMAP, attribution: `${DEMO_BASEMAP.attribution}; kaartgegevens onder de Open Database License` }
            mapSetup(points, {
              basemap,
              basemapDark: { ...basemap, layers: DEMO_BASEMAP_DARK.layers },
              height: undefined,
              selectedId: points.data.values[0].id,
              title: `${points.title} · lange bronvermelding`,
            })(stage)
          },
        },
        {
          label: 'Tekengereedschap actief',
          note: 'De lasso staat aan: zijn knop is primair, de aanwijzer een kruis, en onderin de kaart staat hoe je tekent. Met de focus in de kaart zet Enter een hoek op het kruis in het midden. Escape legt hem neer.',
          html: MAP_TILE,
          setup(stage) {
            mapSetup(MAPS.find((map) => map.id === 'map-points'), { title: 'Kaart · tekengereedschap actief' })(stage)
            const tile = stage.querySelector('lintje-map')
            tile.data = { ...tile.data, controls: { lasso: true } }
            whenDrawn(tile, '.lintje-map-chart__tool', (button) => button.click())
          },
        },
        {
          label: 'Punt met focus',
          note: 'De focusring om het punt, met de tooltip meteen. Tab gaat naar het volgende punt, Enter kiest het.',
          html: MAP_TILE,
          setup(stage) {
            const points = MAPS.find((map) => map.id === 'map-points')
            mapSetup(points, { title: 'Kaart · punt met focus' })(stage)
            whenDrawn(stage.querySelector('lintje-map'), `[data-mark-id="${points.data.values[0].id}"]`, (mark) => {
              // Only where nothing else holds the focus: a reader on the page keeps theirs.
              if (document.activeElement === document.body) mark.focus({ preventScroll: true })
            })
          },
        },
      ],
    },
  ],
}
