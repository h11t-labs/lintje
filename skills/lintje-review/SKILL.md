---
name: lintje-review
description: Een pagina of applicatie met Lintje beoordelen, zonder haar te wijzigen — kloppen de `lintje-*`-tags, hun data en events, past de opbouw bij de Rijkshuisstijl, en werkt ze in donker, op een telefoon en met het toetsenbord. Voor een review van een pagina, een diff of een pull request.
---

# Een pagina met Lintje beoordelen

Je levert **bevindingen**: wat een lezer van de pagina merkt, waar het staat en wat het wordt. De
code blijft zoals hij is, tot de vrager om de aanpassing vraagt.

De **naslag** is de map met `custom-elements.json` en `tokens.json`:

```bash
find . -name custom-elements.json -not -path '*/.git/*' | xargs -n1 dirname
```

## 1. Laat de controle lopen

```bash
node <naslag>/skills/lintje/check.mjs <naslag>/tokens.json --coverage <elk bestand met html, css of een template>
```

Geef extra HTML-id’s en CSS-variabelen mee met `--context=bestand`. Lintje 0.29.0 en ouder kent
`--coverage` en `--context` niet: laat ze dan weg.
Controleer de gedeeltelijk gecontroleerde en overgeslagen gegevens ook in de browser.

Hij vindt wat niet bestaat of verouderd is: tags, attributen, waarden, slots, events, tokens en iconen.
Klaar als elk bestand van de pagina erdoor is, scripts inbegrepen.

## 2. Lees wat hij niet ziet

Lees elke tag van de pagina op, met `node <naslag>/skills/lintje/reference.mjs
<naslag>/custom-elements.json <tag>`, en loop de code na:

- **Event en tag horen bij elkaar.** Controleer ook dynamische koppelingen. Luistert de
  pagina bij de tag die het stuurt, en leest ze de velden die in `detail` zitten?
- **Data heeft de velden uit het type**, in `<naslag>/types/`: een veld dat er niet in staat, doet
  stil niets. Let op `caption` van een tabel en `description` van een grafiek.
- **De applicatie antwoordt.** Een venster sluit pas als zij `open` zet, een filter wijzigt pas als
  zij nieuwe `data` geeft, en wat de cijfers verandert staat in de URL.
- **Ontbrekend blijft ontbrekend**: `null`, geen `0`, en geen `?? 0` onderweg.
- **`setIconSource`** wijst naar een map die er is, met de iconen die de pagina noemt.

## 3. Leg haar naast haar soort

Noem de soort pagina met `<naslag>/guides/pages.md`, open het voorbeeld dat erbij hoort
(`node_modules/lintje/examples/<naam>/index.html`) en vergelijk blok voor blok. Een verschil is een
bevinding als de lezer er last van heeft; een verschil met een reden is dat niet. Loop daarna
"Wat voor elke pagina geldt" en "Is de pagina goed?" na.

## 4. Kijk ernaar

Open de draaiende pagina in een browser, met wat je daarvoor hebt. Draait ze niet en kun je haar niet
starten, dan zeg je in je verslag dat je dit niet hebt gezien.

- **Breedte** 390, 768, 1024 en 1440 px. Zijwaarts scrollen meet je:
  `document.documentElement.scrollWidth > innerWidth`.
- **Licht en donker**: `document.documentElement.dataset.mode = 'dark'`. Valt er tekst of een lijn weg,
  dan staat er een eigen kleur.
- **Toestanden**: leeg, laden, mislukt, één item, heel veel, en een lange naam.
- **Toetsenbord**: met Tab door de pagina. Elke stop is te zien, en een venster geeft de focus terug.
- **Console**: stil, ook met `<naslag>/dev.js` geladen.

Klaar als je van elk punt weet of je het zag, en wat.

## 5. Schrijf het verslag

Begin met het oordeel in één zin. Dan de bevindingen, de ergste eerst:

1. **Werkt niet**: de lezer krijgt iets niet gedaan, of leest iets dat niet waar is.
2. **Sluit iemand uit**: met een toetsenbord, een schermlezer, een telefoon of in donker.
3. **Wijkt af van de huisstijl**: een eigen patroon, kleur of maat waar Lintje er een heeft.
4. **Kan netter.** Hooguit drie, of geen.

Elke bevinding is twee tot drie zinnen: `bestand:regel`, wat de lezer merkt, en wat het wordt, met de
tag of het token bij naam. Zoek elke tag, elk
attribuut en elk token dat je aanraadt op met `reference.mjs` (ook op `<naslag>/tokens.json`, met een
woord erachter). Eén oorzaak op vijf plekken is één bevinding met vijf plekken. Zeg van een
bevinding die je alleen uit de code afleidt, dat je haar niet hebt zien gebeuren.

Sluit af met wat je niet hebt bekeken.
