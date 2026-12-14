# Een lijst met filters

Een pagina die dingen opsomt — kaarten, rijen, een catalogus — zet haar filters in een kolom naast
de lijst: `lintje-filter-column`. Elke groep klapt apart in en uit, en een keuze verschuift het
eerste resultaat nooit. De filterbalk (`lintje-filter-bar`) is voor een pagina met
cijfers die filters vernauwen ([dashboards](dashboard.md)). De regels erachter staan in
[`../DESIGN_SYSTEM.md`](../DESIGN_SYSTEM.md), "Pagina's met een lijst".
[`../../examples/catalogus/`](../../examples/catalogus/index.html) is de complete pagina.

## De kolom en de lijst

De lijst staat in de kolom, in haar standaardslot. De kolom tekent de filters ernaast en de regel
erboven: een chip per keuze, "Filters wissen" en het aantal.

```html
<lintje-filter-column id="filters">
  <lintje-card-list id="products" label="Producten" level="2"></lintje-card-list>
</lintje-filter-column>
```

Jij declareert de filters (`FilterDefinition` in `src/types.ts`), net als voor de filterbalk, en
geeft het aantal mee als tekst (`FilterColumnData`). Elke soort filter heeft zijn eigen vorm in de
kolom: een `multiselect` een lijst vinkjes, en met acht of meer opties een zoekveld erboven en vijf rijen
in beeld, met elke keuze en "Nog 7 tonen" voor de rest; een `toggle`
een schakelaar, die zijn woorden en zijn aantal uit `options[0]` neemt; een `date-range` vaste
perioden (`presets`) en twee datumvelden.

```js
column.data = {
  filters: [
    {
      key: 'kind',
      label: 'Soort',
      kind: 'multiselect',
      default: [],
      value: ['data'],
      options: [
        { value: 'data', label: 'Dataproducten', count: 5 },
        { value: 'ai', label: 'AI-diensten', count: 4 },
      ],
    },
    {
      key: 'mine',
      label: 'Favorieten',
      kind: 'toggle',
      default: false,
      value: false,
      options: [{ value: 'yes', label: 'Alleen mijn favorieten', count: 2 }],
    },
    {
      key: 'period',
      label: 'Bijgewerkt',
      kind: 'date-range',
      default: { from: null, to: null },
      value: { from: null, to: null },
      presets: [{ label: 'Afgelopen week', from: '2026-09-01', to: '2026-09-07', count: 3 }],
    },
  ],
  count: '5 van 12 producten',
}
```

Een multiselect zonder keuze is alles: geef hem geen optie "Alle". Een `select` geeft er wel een,
als eerste.

In een `tree` geldt hetzelfde voor de hoofdopties en per ouder voor de kinderen: vanaf acht staan er
vijf, met elke keuze verderop en "Nog 5 tonen" voor de rest. Ze houden de volgorde die jij geeft, en
er komt geen zoekveld.

Wil je een ander aantal rijen, zet dan `max-items` op de kolom. Dat geldt voor elke lijst vinkjes,
hoofdopties en kinderen, en ook voor een lijst korter dan acht: wat boven het aantal uitkomt, staat
achter "Nog n tonen". Een keuze blijft altijd in beeld, dus met keuzes verderop staan er meer rijen.

```html
<lintje-filter-column max-items="3">…</lintje-filter-column>
```

## Groepen die dicht beginnen

De naam van elke groep is een knop die haar opent en sluit. Zet `collapsed: true` op een filter dat
zelden gebruikt wordt, dan begint zijn groep dicht. Een dichte groep noemt hoeveel van haar keuzes
gelden ("2 gekozen"), en de chips boven de lijst tonen ze. Wat de lezer daarna opent of sluit,
houdt de kolom zelf vast: het verandert geen cijfer en komt niet in de URL. Nieuwe `data` zet een
groep die de lezer opende niet weer dicht.

```js
{ key: 'owner', label: 'Eigenaar', kind: 'tree', default: [], options: owners, collapsed: true }
```

## Tellen

**Jij telt; de kolom rekent niets.** Het aantal van een optie is wat er over zou blijven als die
optie de enige keuze van haar groep was, met de keuzes in de andere groepen. Een groep telt nooit
tegen haar eigen keuze: kiest de lezer een tweede soort, dan blijven de aantallen bij de soorten
staan. Binnen een groep is een keuze "of", tussen groepen "en". Een optie op nul blijft kiesbaar en
is gedempt; `null` is "geen cijfer" en tekent niets, nooit een nul.

```js
const facets = {
  kind: (item) => item.kind,
  mine: (item) => (item.favourite ? 'yes' : 'no'),
}
const chosen = (filter, value) => (filter.kind === 'toggle' ? (value ? ['yes'] : []) : value)

function remaining(items, filters, values) {
  return items.filter((item) =>
    filters.every((filter) => {
      const options = chosen(filter, values[filter.key])
      return !options.length || options.includes(facets[filter.key](item))
    }),
  )
}

function withCounts(items, filters, values) {
  return filters.map((filter) => ({
    ...filter,
    value: values[filter.key],
    options: filter.options.map((option) => {
      const only = filter.kind === 'toggle' ? true : [option.value]
      const count = remaining(items, filters, { ...values, [filter.key]: only }).length
      return { ...option, count }
    }),
  }))
}
```

`count` is de regel boven de lijst, in jouw woorden: "12 producten" zonder keuze, "3 van 12
producten" met. De kolom leest hem beleefd voor als hij verandert; zeg hem dus niet nog eens vanuit
een eigen live-regio.

Boven de kolom staat het woord "Filters", even hoog als die regel, zodat de eerste groep op de
hoogte van het eerste resultaat begint. `heading: false` laat het woord weg; de ruimte blijft, en
de kolom houdt haar naam voor een schermlezer.

## Het event en de URL

`lintje-values-change` draagt `{ key: value, … }` voor de filters die vastleggen: naast de lijst
meteen, op een telefoon bij "Toepassen". Schrijf de waarden in de URL, teken opnieuw en zet `data`
terug; de kolom houdt zelf geen keuze vast. Neem je een keuze niet over, zet dan de waarde die wel
geldt: een antwoord met dezelfde filters als het vorige leest de kolom als "nog geen antwoord", net
als de filterbalk, en dan blijft de keuze van de lezer staan. Wat je in de URL schrijft, lees je
dus ook weer terug. Een standaardwaarde komt niet in de URL. Een lijst van
waarden schrijf je als dezelfde sleutel per gekozen optie (`?kind=data&kind=ai`), zoals een
formulier met vinkjes hem verstuurt, en lees je met `getAll`.

```js
column.addEventListener('lintje-values-change', (event) => {
  const params = new URLSearchParams(location.search)
  for (const filter of filters) {
    if (!(filter.key in event.detail)) continue
    params.delete(filter.key)
    for (const option of chosen(filter, event.detail[filter.key])) params.append(filter.key, option)
  }
  history.replaceState(null, '', `?${params}`)
  render()
})
```

Biedt de lege lijst "Alle filters wissen", zet dan elke filter terug op zijn standaard, net als
"Filters wissen" in de regel boven de lijst.

## Op een telefoon

Onder 768 px staat de kolom er niet. Boven de lijst staan een knop "Filters", met het aantal
keuzes, en het aantal. De knop opent het filterblad met dezelfde vormen onder elkaar; een keuze
geldt daar pas bij "Toepassen", en de aantallen blijven die van wat al geldt. Jij hoeft er niets
voor te doen: hetzelfde `data` en hetzelfde event.
