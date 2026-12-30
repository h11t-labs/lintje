<p align="center">
  <a href="https://h11t-labs.github.io/lintje/">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/h11t-labs/lintje/main/assets/logo/lintje-wordmark-dark.svg" />
      <img src="https://raw.githubusercontent.com/h11t-labs/lintje/main/assets/logo/lintje-wordmark.svg" alt="Lintje" height="96" />
    </picture>
  </a>
</p>

<p align="center">
  <strong>De Rijkshuisstijl als web components.</strong><br />
  Voor applicaties en websites: één tag in je HTML, en het element staat in de huisstijl.
</p>

<p align="center">
  <a href="https://www.npmjs.com/package/lintje"><img alt="npm" src="https://img.shields.io/npm/v/lintje" /></a>
  <a href="https://github.com/h11t-labs/lintje/actions/workflows/release.yml"><img alt="Release" src="https://github.com/h11t-labs/lintje/actions/workflows/release.yml/badge.svg" /></a>
  <a href="https://h11t-labs.github.io/lintje/"><img alt="Pages" src="https://github.com/h11t-labs/lintje/actions/workflows/pages.yml/badge.svg" /></a>
  <a href="https://github.com/h11t-labs/lintje/blob/main/LICENSE"><img alt="Licentie: EUPL-1.2" src="https://img.shields.io/npm/l/lintje" /></a>
</p>

<p align="center">
  <a href="https://h11t-labs.github.io/lintje/examples/"><strong>Voorbeelden</strong></a> ·
  <a href="https://h11t-labs.github.io/lintje/examples/styleguide/"><strong>Stijlgids</strong></a> ·
  <a href="#gebruiken"><strong>Gebruiken</strong></a> ·
  <a href="#met-een-ai-assistent"><strong>Met een AI-assistent</strong></a> ·
  <a href="#lintje-slides-en-zensical"><strong>Slides en Zensical</strong></a>
</p>

<p align="center">
  <a href="https://h11t-labs.github.io/lintje/examples/meldingen/">
    <img src="https://raw.githubusercontent.com/h11t-labs/lintje/main/docs/images/meldingen.png" alt="Het voorbeeldregister van meldingen in de nieuwe huisstijl: het embleem bovenaan, de horizontale menubalk, de paginakop als blauwe band met Exporteren en Nieuwe melding, en daaronder tabbladen en een tabel met meldingen." width="880" />
  </a>
</p>

<p align="center">
  <a href="https://h11t-labs.github.io/lintje/examples/dashboard/">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/h11t-labs/lintje/main/docs/images/dashboard-donker.png" />
      <img src="https://raw.githubusercontent.com/h11t-labs/lintje/main/docs/images/dashboard.png" alt="Het voorbeelddashboard in de nieuwe huisstijl: het menu links, de paginakop als blauwe band, de zin die zegt welke filters gelden, een melding, vijf kerncijfers met hun trend en daaronder twee grafieken." width="880" />
    </picture>
  </a>
</p>

## Wat je ermee bouwt

Je schrijft een tag als `<lintje-button>` in je HTML, en het element tekent zich in de huisstijl:
in licht en donker, in zes thema's, op elk scherm tot een telefoon van 390 px breed, en met WCAG
AA als ondergrens. De elementen zijn standaard webcomponenten (custom elements), geschreven met
[Lit](https://lit.dev). Ze werken dus in elke pagina, hoe die ook gemaakt wordt: met PHP, Python,
als statisch bestand of als JavaScript-applicatie. Ze kennen geen domein: wat ze tonen, geeft je
pagina ze mee.

Acht voorbeeldapplicaties laten zien wat dat oplevert. Ze draaien online, met fictieve gegevens:

- [**een dashboard**](https://h11t-labs.github.io/lintje/examples/dashboard/) met filters,
  kerncijfers, grafieken, een kaart en een tabel;
- [**een register van meldingen**](https://h11t-labs.github.io/lintje/examples/meldingen/): een
  tabel die je sorteert en filtert, een nieuwe melding in drie stappen, en een formulier dat een
  concept bewaart en zijn fouten op één plek samenvat;
- [**een productcatalogus**](https://h11t-labs.github.io/lintje/examples/catalogus/) met filters en
  een pagina per product;
- [**een publieke website**](https://h11t-labs.github.io/lintje/examples/afspraak/) waarop je een
  afspraak maakt, in vier stappen;
- [**een contentwebsite**](https://h11t-labs.github.io/lintje/examples/contentwebsite/) met
  onderwerpen, nieuws, een agenda, publicaties en zoeken;
- [**een chat met je gegevens**](https://h11t-labs.github.io/lintje/examples/chat/), met het
  antwoord in cijfers en grafieken;
- [**een transcriptie**](https://h11t-labs.github.io/lintje/examples/transcriptie/): een opname die
  je als tekst naast de audio leest;
- [**vertalen**](https://h11t-labs.github.io/lintje/examples/vertalen/): een tekst die vertaalt
  terwijl je typt, en documenten in een wachtrij, elk naast zijn vertaling.

Elk element los, in al zijn toestanden en met zijn code, staat in de
[stijlgids](https://h11t-labs.github.io/lintje/examples/styleguide/).

De stijlgids en de voorbeelden zitten ook in het npm-pakket, met hun broncode in
`node_modules/lintje/examples/`. Zo draai je ze op je eigen computer, in de versie die je gebruikt:

```bash
npx lintje styleguide
npx lintje examples
```

Neem je een voorbeeld over in je eigen project, pas dan de paden aan
([zo doe je dat](examples/README.md#ze-draaien)).

> **Over de naam**
>
> Lintje is genoemd naar het lint: de staande blauwe band in het logo van de Rijksoverheid. Het
> logo van Lintje is dat lint, één keer gevouwen tot een L, zonder embleem en zonder de naam van
> een organisatie.
>
> Lintje is **geen officieel product van de Rijksoverheid** en is er niet aan verbonden. De
> Rijkshuisstijl en de emblemen zijn van de Rijksoverheid en van de organisatie wier embleem het
> is; alleen een organisatie die de huisstijl mag voeren, gebruikt ze. Lintje levert de code, niet
> dat recht.

Lintje is nog in versie 0.x: tot 1.0 kan een tag, een eigenschap of een event nog veranderen.
[`CHANGELOG.md`](CHANGELOG.md) zegt per versie wat er veranderde en wat dat voor je pagina breekt.
Lintje wordt getest in Chromium, WebKit en Firefox.

## Wat erin zit

De elementen staan in groepen, dezelfde als in de stijlgids:

| Groep | Wat erin zit |
|---|---|
| Paginakader | wat om elke pagina staat: het menu, de paginakop met het kruimelpad, het submenu, de voet, zoeken en meldingen |
| Indeling | het raster, de tegel, tabs, uitklappers en twee panelen naast elkaar |
| Vensters en panelen | het venster, de dialoog, het paneel opzij, het zwevende paneel en de tooltip |
| Knoppen en iconen | knoppen, kopiëren (ook als QR-code), de iconen en het beeldmerk van je organisatie |
| Tekst en media | lopende tekst en code, audio en video met een meelopend transcript, een document, afbeeldingen en bijlagen |
| Meldingen en status | een mededeling, een korte bevestiging, een lege toestand, een foutpagina, een status, laden en voortgang |
| Invoervelden | elk veld om iets in te vullen of te kiezen: tekst, getal, keuzelijst, datum, tijd, bestand en een teksteditor |
| Formulier | secties, stappen, een groep velden die zich herhaalt, het overzicht van fouten en de knoppen onderaan |
| Filters | de filterbalk met de zin die zegt wat je ziet, de kolom naast een lijst, en op een telefoon een blad |
| Kerncijfers en grafieken | de cijfers bovenaan een pagina, de grafieken en de tekst die ze uitlegt |
| Kaart | een kaart met stromen, punten of gebieden in kleur |
| Netwerk | een diagram van dingen en hun relaties, dat zichzelf indeelt |
| Tabellen en lijsten | de tabel als overzicht en als werkblad, lijsten, kaarten, een boom, een tijdlijn of logboek en personen |
| Chat met data | een gesprek over de gegevens: de vraag, en het antwoord met cijfers en grafieken |

## Gebruiken

Installeer het pakket:

```bash
npm install lintje
```

Het pakket bevat de gebouwde bestanden, in `node_modules/lintje/dist-elements/`. Serveer die map,
zet drie regels in de `<head>` van je pagina, en schrijf daarna tags:

```html
<link rel="stylesheet" href="dist-elements/tokens.css" />
<link rel="stylesheet" href="dist-elements/fonts.css" />
<script type="module" src="dist-elements/lintje.js"></script>

<lintje-tile heading="Aanvraag">
  <lintje-text-input label="Naam"></lintje-text-input>
  <lintje-button variant="primary">Versturen</lintje-button>
</lintje-tile>
```

`tokens.css` bevat de kleuren, maten en thema's, `fonts.css` het lettertype RijksSans en
`lintje.js` alle elementen. Werk je met een bouwtool, dan importeer je dezelfde bestanden uit het
pakket `lintje`. Hoe je verder gaat, hangt af van je pagina:

- **Een pagina die op de server wordt opgebouwd, heeft geen eigen script nodig.** Een link is een
  gewone link, een formulier verstuurt zoals elk HTML-formulier, en gegevens voor een tabel of
  grafiek geef je als JSON mee in het element: [een eerste pagina](docs/guides/start.md).
- **Een pagina met script reageert op events.** Een element meldt wat de gebruiker doet (een
  waarde kiezen, opslaan, sorteren) en wacht tot je pagina het nieuwe gegevens geeft:
  [events](docs/guides/events.md).
- **Een pagina laadt alles, of alleen wat ze gebruikt**: een groep als `forms.js` of `charts.js`,
  of één element als `tag/button.js` — nooit allebei: [laden](docs/guides/loading.md).

De iconen zijn losse bestanden in `dist-icons/`: zet een kopie op `/icons/` van je site, of zeg
waar ze staan ([iconen laden](docs/guides/loading.md#iconen)). Het lettertype en de iconen komen
uit de set van RVO ([`@nl-rvo/assets`](https://www.npmjs.com/package/@nl-rvo/assets)), met de
emblemen en een paar eigen bedieningselementen erbij ([`assets/`](assets/README.md)).

### Oud of nieuw

De Rijkshuisstijl tekent online sinds 2025 anders dan eerst: een wit menu, kleine ronde hoeken op
knoppen en velden, en de kop van de pagina als band in de primaire kleur. Lintje tekent beide. Tot 1.0.0 is de oude huisstijl de
standaard, zodat een pagina die bijwerkt niet verandert; de nieuwe kies je met één attribuut:

```html
<html lang="nl" data-style-version="new">
```

`data-style-new-corner="square"` laat in de nieuwe huisstijl de grote hoek weg. Wat er verder
verandert en hoe je de lezer laat kiezen, staat in [thema's](docs/guides/theming.md#de-huisstijl-oud-en-nieuw).

| Oud (standaard) | Nieuw (`data-style-version="new"`) |
|---|---|
| ![De catalogus, met de filters in een kolom naast de kaarten, in de oude huisstijl: een gevuld menu in de primaire kleur en rechte hoeken.](https://raw.githubusercontent.com/h11t-labs/lintje/main/docs/images/huisstijl-oud.png) | ![De catalogus, met de filters in een kolom naast de kaarten, in de nieuwe huisstijl: een wit menu, de paginakop als rechte band in de primaire kleur van rand tot rand, kleine ronde hoeken op knoppen en velden.](https://raw.githubusercontent.com/h11t-labs/lintje/main/docs/images/huisstijl-nieuw.png) |

Verder lezen:

- [Thema's](docs/guides/theming.md): het thema van je organisatie, licht of donker, en oud of
  nieuw.
- [Welke pagina maak je?](docs/guides/pages.md): per soort pagina — register, detailpagina, taak,
  dashboard — de opbouw, en wat voor elke pagina geldt.
- [De indeling van een pagina](docs/guides/start.md#de-indeling-van-een-pagina): het grid van 12
  kolommen, `span` en `span-mobile`, en wat er op een telefoon verandert.
- [Eigen iconen](docs/guides/icons.md), [een dashboard](docs/guides/dashboard.md),
  [een lijst met filters](docs/guides/filter-column.md) en
  [een inhoudsopgave op de pagina](docs/guides/page-contents.md).
- De [stijlgids](https://h11t-labs.github.io/lintje/) (in deze repository
  [`examples/styleguide/`](examples/styleguide/)): per element zijn voorbeelden, hun code en wat
  je kunt instellen — attributen, eigenschappen, events en de plekken voor eigen inhoud.

### Je pagina controleren

Met `npx lintje check index.html app.js app.css` [controleer je de bestanden van een pagina](docs/guides/skills.md)
op onder meer ongeldige tags, datavelden, events en tokens.

### Met een AI-assistent

Bouw je met Claude Code, Codex, Cursor of een andere assistent, geef hem dan de skills van Lintje.
Dat zijn instructies die hij leest als je vraag erbij past. In de map van je applicatie:

```bash
npx skills add h11t-labs/lintje
```

Dat zet de laatste skills van GitHub neer voor de assistenten die je gebruikt. Heb je Lintje uit npm,
dan geeft `npx lintje skills` je de skills die bij jouw versie horen, zonder GitHub nodig te hebben.

| Skill | Wat je assistent ermee doet |
|---|---|
| [`lintje`](skills/lintje/SKILL.md) | een pagina bouwen of wijzigen: de soort pagina kiezen, de elementen opzoeken en het resultaat controleren. Ook je code bijwerken na een nieuwe versie |
| [`lintje-review`](skills/lintje-review/SKILL.md) | een pagina nakijken zonder haar te wijzigen, ook in donker, op een telefoon en met het toetsenbord |
| [`lintje-migrate`](skills/lintje-migrate/SKILL.md) | een bestaande applicatie overzetten, pagina voor pagina |

Hoe je ze bijwerkt, en hoe je de controle van de tags en je eigen CSS in je CI draait, staat in de
[handleiding](docs/guides/skills.md).

## Lintje, Slides en Zensical

Op Lintje bouwen twee pakketten voort. Alle drie tekenen ze dezelfde huisstijl, in dezelfde
thema's, in licht en donker:

| Pakket | Wat het is | Bekijken |
|---|---|---|
| [Lintje](https://github.com/h11t-labs/lintje) | De Rijkshuisstijl als web components, voor applicaties en websites. | [voorbeelden en stijlgids](https://h11t-labs.github.io/lintje/) |
| [Lintje Slides](https://github.com/h11t-labs/lintje-slides) | Presentaties in HTML, te tonen in de browser en te exporteren als pdf. | [voorbeelddeck](https://h11t-labs.github.io/lintje-slides/) |
| [Lintje voor Zensical](https://github.com/h11t-labs/lintje-zensical) | Een thema voor [Zensical](https://zensical.org/): documentatie in Markdown, als site in de Rijkshuisstijl. | [documentatie](https://h11t-labs.github.io/lintje-zensical/) |

<table>
  <tr>
    <td width="50%">
      <a href="https://h11t-labs.github.io/lintje-slides/">
        <picture>
          <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/h11t-labs/lintje/main/docs/images/slides-donker.jpg" />
          <img src="https://raw.githubusercontent.com/h11t-labs/lintje/main/docs/images/slides.jpg" alt="De titeldia van het voorbeelddeck van Lintje Slides: een foto van de Ridderzaal met de titel Begrijpelijke brieven in een blauw vlak." />
        </picture>
      </a>
      <br /><strong>Lintje Slides</strong>: een presentatie is één HTML-bestand.
    </td>
    <td width="50%">
      <a href="https://h11t-labs.github.io/lintje-zensical/">
        <img src="https://raw.githubusercontent.com/h11t-labs/lintje-zensical/main/.github/assets/licht.png" alt="Een documentatiesite met Lintje voor Zensical: de logobalk, het menu, de kopband met kruimelpad en titel, de pagina's van de sectie links en Op deze pagina rechts." />
      </a>
      <br /><strong>Lintje voor Zensical</strong>: documentatie in Markdown.
    </td>
  </tr>
</table>

## Bijdragen

Bijdragen is welkom. Welke weg je neemt, hangt af van wat je verandert:

- **Een fout of een kleine verbetering**: stuur direct een pull request.
- **Een nieuw element, een nieuwe variant of een ander ontwerp**: open eerst een issue met het
  sjabloon *Voorstel*, voordat je code schrijft. Daarin wordt afgesproken wat er komt.
- **Iets oppakken**: wat nog openstaat, staat in de
  [issues](https://github.com/h11t-labs/lintje/issues). Een issue met het label `agent` is zo
  volledig beschreven dat ook een AI-assistent het kan oppakken.
- **Een kwetsbaarheid** meld je niet in een issue, maar zoals [`SECURITY.md`](SECURITY.md) zegt.

Aan de slag, met Node 22.12+, 24 of 26:

```bash
npm ci                                   # installeert alles en zet de iconen klaar
npx playwright install chromium webkit   # eenmalig: de browsers voor de tests
npm run build:elements                   # bouwt de elementen in dist-elements/
npm run dev                              # de stijlgids en de voorbeelden op localhost:5180/examples/
```

Een pull request slaagt voor deze controles; GitHub draait ze ook, in Chromium, WebKit en Firefox:

```bash
npm run typecheck      # de typen kloppen
npm run lint           # de code volgt de regels, ook welke laag wat mag importeren
npm run format:check   # de opmaak klopt; npm run format zet hem goed
npm test               # de unittests, en elk voorbeeld uit de stijlgids in een browser
npm run build:elements # de build lukt
```

Bekijk je wijziging in de stijlgids, in licht én donker, breed én smal. Elke pull request schrijft
zijn regel voor de changelog in een eigen bestand in [`changes/`](changes/).

Lees vooraf:

- [`CONTRIBUTING.md`](CONTRIBUTING.md): hoe je bijdraagt, en het recept voor een element.
- [`docs/DESIGN_SYSTEM.md`](docs/DESIGN_SYSTEM.md): de uitgangspunten en besluiten van het ontwerp.
- [`AGENTS.md`](AGENTS.md): de projectregels, voor mensen en voor AI-assistenten.

Code en commentaar zijn Engels. Alles wat een gebruiker leest, de documentatie, commits, pull
requests en issues zijn Nederlands.

## Licentie

De code en de documentatie vallen onder de [EUPL-1.2](LICENSE). De Rijkshuisstijl en de
emblemen niet, en het lettertype en de iconen van RVO hebben hun eigen licentie
([`NOTICE.md`](NOTICE.md)).
