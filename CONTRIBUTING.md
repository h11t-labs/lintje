# Bijdragen

Hoe je bijdraagt, en het recept voor het schrijven of wijzigen van een component. Elk onderdeel
van Lintje is een standaard custom element, geschreven met [Lit 3](https://lit.dev); er is één
implementatie, en elke host laadt dezelfde bundel. De uitgangspunten van het ontwerp staan in
[`docs/DESIGN_SYSTEM.md`](docs/DESIGN_SYSTEM.md), het gebruik van de tags op een pagina in
[`docs/guides/`](docs/guides/start.md).

## Hoe je bijdraagt

Een bijdrage is welkom. Welke weg ze neemt, hangt af van wat ze verandert:

- **Een fout of een kleine verbetering** gaat direct als pull request.
- **Een nieuw component, een nieuwe variant of een wijziging in het ontwerp** begint als issue
  (het sjabloon *Voorstel*), vóór er code is. Het ontwerp verschuift niet in een pull request
  (regel 1), en een tweede component met dezelfde betekenis is een fout (regel 2): in het issue
  wordt afgesproken wat er komt.
- **Wat nog openstaat**, staat als issue op GitHub. Een issue met het label `agent` zegt wat er mis
  is, hoe het moet zijn, waar het zit en wanneer het klaar is, zodat een agent het zonder verdere
  uitleg kan oppakken. Noemt zo'n issue een regel in `docs/OPEN_ISSUES.md`, dan vervalt die stap:
  dat bestand bestaat niet meer.
- **Een kwetsbaarheid** meld je niet in een issue, maar zoals [`SECURITY.md`](SECURITY.md) zegt.

Een pull request slaagt voor `npm run typecheck`, `npm run lint`, `npm run check:unused`,
`npm run format:check`, `npm test` en `npm run build:elements` — de CI draait ze ook, in Chromium, WebKit en Firefox.
Met `npm run check:contract` vergelijk je de werkmap met `origin/main`. Geef een andere basis mee
met bijvoorbeeld `npm run check:contract -- HEAD`. De opdracht gebruikt Git en tar.
Bij een pull request vergelijkt de CI de proefmerge met de basiscommit en toont in het
taakoverzicht wat verdwijnt, verandert en erbij komt. Het gaat om tags, properties, attributen,
methoden, slots, events, datatypes en de declaraties van publieke tokens in `tokens.css`.
De vergelijking leest de bron van beide versies met dezelfde manifestgenerator.
Ze berekent geen afgeleide kleurwaarden en beoordeelt geen gedrag. Een verschil vraagt om
beoordeling door de reviewer en blokkeert de merge op zichzelf niet.
`npm run test:contract` test de vergelijking.

Knip controleert met `npm run check:unused` op ongebruikte bestanden, exports en afhankelijkheden.
De ingangen van het pakket, de voorbeelden en de skill staan in `knip.json`. Het script dat de
tagreferentie maakt gebruikt de parser van Rolldown die Vite meelevert.
Op macOS 27 start de Firefox van Playwright niet, dus `npm run test:browser:all` draait lokaal
Chromium en WebKit. WebKit krijgt in elke run één herkansing, omdat de Linux-runner van de CI nu
en dan een poll mist; een test die twee keer faalt, faalt echt.
Het is bekeken in de styleguide, in licht **en** donker, op 1440 **en** 390 px; een nieuw element
of een nieuwe toestand heeft zijn specimen, en het schrijft zijn changelogregel in een eigen
bestand in [`changes/`](changes/), met zijn nummer erachter — ook een kleine fout of een wijziging
aan de CI (zie [Uitbrengen](#uitbrengen)).

Een pull request hoeft niet bij te zijn met `main` om te mergen. Werk hem alleen bij als GitHub een
conflict meldt, als hij ver achterloopt, of als er net iets gemerged is dat hetzelfde mechanisme
raakt. Twee pull requests die los van elkaar slagen, kunnen samen toch falen; daarom draait de CI na
elke merge ook op `main`. Faalt hij daar, dan gaat het herstel voor: los het op of draai de laatste
merge terug voordat er iets anders bij komt.

Je hebt Node 22.12+, 24 of 26 nodig; de CI draait op Node 26.

De projectregels staan in [`AGENTS.md`](AGENTS.md). De naam komt van de AI-assistenten die ze
ook lezen; ze gelden voor iedereen. Code en commentaar zijn Engels; de interface, de documentatie,
commitberichten en pull requests Nederlands (regel 23).

Een bijdrage valt onder dezelfde licentie als Lintje, de [EUPL-1.2](LICENSE). Met een pull request
verklaar je dat je het recht hebt het werk zo in te brengen.

## Waar wat staat

```
src/
  core/        het basiselement, de gedeelde stylesheets, beweging, media, hostconfiguratie,
               de framestatus die shell, paginakop en filterbalk delen, sneltoetsen, links
  tokens/      tokens.css en base.css (elke root adopteert ze); themes.css en fonts.css
               (alleen op de pagina)
  icons/       renderIcon(), het gegenereerde register, de iconenlader
  components/  één map per categorie (frame/, layout/, overlays/, actions/, content/,
               feedback/, inputs/, forms/, filters/, charts/, map/, graph/, tables/, chat/), met
               daarin één map per tag; components/shared/ voor wat categorieën delen, zoals
               charts/ (de renderfuncties van de grafieken; leaflet.ts: de basiskaart), de
               focus-trap en place.ts (waar een zwevend vak staat)
  bundle/      index.ts — de losse bundel: importeert elke tag, exporteert de API;
               core.ts (de host-API zonder tag), één bestand per categorie (frame.ts,
               charts.ts, …) en dev.ts — de ingangen van de bestanden die een pagina laadt
               in plaats van het geheel
  categories.json  de categorieën: de ene indeling van de tags (regel 20), met de samengestelde
                   in `composite`
  types.ts     het datacontract
skills/            de skills voor een AI-assistent die met Lintje bouwt, elk een map met SKILL.md;
                   skills/lintje/ draagt ook het opzoekscript en de starter van de controle
                   (check.mjs); de controle zelf staat in scripts/check/
bin/lintje.mjs     `npx lintje`: de stijlgids, de voorbeelden en het installeren van de skills
```

Een component heeft een eigen map in zijn categorie (regel 20); `components/shared/charts/` heeft
één map per soort grafiek, en de `index.ts` van elke laag staat in de root ervan.

**Van elk bestaat er precies één.**

- `core/host-config.ts` — de hostconfiguratie (`setHostConfig`, `scrollRoot`, `lockScroll`).
- `core/media.ts` — `MediaController` met `MOBILE` en `WIDE`.
- `core/shortcuts.ts` — het ene register van sneltoetsen van de pagina. Een component roept
  `registerShortcut()` aan in `connectedCallback` en de teruggegeven functie in
  `disconnectedCallback`; het luistert nooit zelf op het document.
- `components/shared/place.ts` — waar een zwevend vak staat: dat van de popover, de tooltip, de
  toggletip, de multiselect en de datumreeks.
- `core/focus.ts` — de focus door shadow roots heen, en van wie de Escape is;
  `components/shared/focus-trap.ts` is de ene trap-stack die elk modaal ding activeert.
- `components/shared/dialog-close.css` — de ene sluitknop van een dialoog.
- `components/shared/month-grid.ts` — het ene maandraster, van de datuminvoer en de datumreeks.
- `components/inputs/shared/field-foot.ts` — de ene voet van elk veld: de hint, of de
  melding die die vervangt.
- `components/inputs/shared/input.css` — wat de invoeren delen: hun hostregels, de box van
  tekstveld, datum en tijd, en het vinkje, de radio en de schakelaar. Een regel die de host van
  een veld opmaakt, noemt zijn tag: `lintje-data-table` adopteert het blad ook.
- `renderBadge()` (`components/feedback/badge/badge.ts`) — de ene tekening van een badge, ook voor een root
  die een badge tekent zonder het element.
- `types.ts` — het datacontract, met de vormen van de grafieken en de applicatie-elementen
  opnieuw geëxporteerd vanaf waar ze gedeclareerd zijn.

Hoe je een imperatieve bibliotheek inpakt, staat bij de kaart in
[`src/components/shared/charts/README.md`](src/components/shared/charts/README.md).

## Het recept: een component schrijven

Vijf stappen. `components/actions/button/button.ts` en `components/charts/kpi/kpi.ts` zijn de uitgewerkte
voorbeelden; lees er een naast deze lijst.

### 1. Het stylesheet

Eén `.css`-bestand naast het element (`components/layout/tile/tile.css` voor `LintjeTile`), gewone
BEM-CSS met de `:host`-regels boven de `/* --- */`-scheiding (regel 24).

- **Een toestandsklasse heet naar de ARIA-toestand die ze spiegelt**: `is-current` bij
  `aria-current`, `is-selected` voor een gekozen optie (`aria-selected`, of een aangevinkte
  optie), `is-pressed` bij `aria-pressed`, `is-disabled` bij `aria-disabled` en `is-open` bij
  `aria-expanded`. `is-active` is alleen de optie onder het toetsenbord
  (`aria-activedescendant`). Een toestand zonder ARIA-tegenhanger krijgt een eigen woord
  (`is-sorted`, `is-hovered`, `is-pointer`).
- **`has-*` zegt wat een blok bevat** (`has-icon`, `has-tabs`, `has-backdrop`), vastgemaakt aan
  een BEM-klasse zoals `is-*`. Het is een aanwezigheid die uit de inhoud volgt: geen variant die
  de host kiest (`--modifier`) en geen toestand die tijdens het gebruik wisselt (`is-*`).

`shadowCss()` (`core/styles.ts`) herschrijft de selectors die een shadow root niet kan
matchen, zodat de regels onder de scheiding blijven zoals het ontwerp ze schrijft:

| zoals het ontwerp het schrijft | in de shadow root |
|---|---|
| `:root` | `:host` |
| `:root:not(X)` | `:host(:not(X))` — `:host:not(X)` matcht in Chromium **niet** |
| `[data-mode='dark'] .x` | `:host([data-mode='dark']) .x` |
| `@font-face` | vervalt — de pagina declareert de lettertypen |

Twee dingen die de transformatie niet kan, en jij wel moet doen:

- **De host is het layoutvak.** Geef hem `display` en `min-width: 0`, en geef
  het BEM-block erin `height: 100%` als het een gridcel moet vullen. Een grid-item
  heeft standaard `min-width: auto` en loopt dan over.
- **Een regel die in een ander component reikt.** De actie van de tegel is een
  `<lintje-icon-button>` met een eigen shadow root, dus een vervagende `opacity` van buitenaf
  zou vermenigvuldigen met elke die de knop zelf zet. Zie het gemarkeerde blok
  in `components/layout/tile/tile.css` voor de vorm van de oplossing: van buitenaf alleen
  verbergen (`opacity: 0`); laat het zichtbare uiterlijk aan het component dat er eigenaar van is.
  Bereik een kindcomponent via zijn tag en attributen
  (`lintje-icon-button[variant='tile']`), nooit via een klasse erin.

### 2. De klasse

```ts
export class LintjeThing extends LintjeElement {
  static override styles = shadowCss(thingCss)        // or [a, b] for several files

  static override properties: PropertyDeclarations = {
    tone: { type: String, reflect: true },
    items: { attribute: false },
    open: { state: true },
  }

  tone: Tone = 'neutral'          // a default: a plain field, assigned in the constructor
  declare items?: Item[]          // no default: `declare`, so TS emits nothing

  protected override render(): TemplateResult {
    return html`<div class="lintje-thing">…</div>`
  }
}

define('lintje-thing', LintjeThing)

declare global {
  interface HTMLElementTagNameMap { 'lintje-thing': LintjeThing }
}
```

- **Geen decorators.** Alleen `static properties`, en `tsconfig.json` zet
  `useDefineForClassFields: false` — met `define`-semantiek zou een klasseveld
  de accessor van Lit overschaduwen en zou de property ongemerkt niet meer reactief zijn.
  Vite (esbuild) leest hetzelfde bestand, dus de build en de typecheck komen overeen.
  Annoteer
  `static properties` als `PropertyDeclarations`, anders leidt TypeScript een letterlijk
  type af dat de subklasse niet kan verbreden.
- **`define()`, niet `@customElement`** — het laat een tag die een andere kopie van de
  bundel al definieerde met rust, zodat twee bundels op één pagina niet botsen.
- **Overschaduw nooit een globaal HTML-attribuut** met een reactieve property: `title`,
  `id`, `slot`, `lang`, `style`, `dir`, `hidden`. De titel van de tegel is `heading`
  en die van het icoon `label`, omdat `title` op de host het hele
  ding een native tooltip zou geven.
- **Rijke data als property, platte configuratie als attribuut.** `.items`,
  `.trend`, `.data` (markeer ze `attribute: false`); `variant`, `size`, `span`,
  `state` als attributen, `reflect: true` als CSS erop sleutelt. Een server-gerenderde pagina
  geeft een rijke property als JSON-script-kind (`readDataSources()` in `core/element.ts`); een
  component doet er niets voor.
- **Een woord voor een vorm betekent overal hetzelfde.** `plain` is zonder eigen kader: geen
  tegel, geen lijnen, geen vlak, wel de toestanden. `flush` is inhoud tot de rand van haar
  kader. `bare` op de datatabel is de tabel alleen, ook zonder haar toestanden.
- **Een Boolean staat standaard uit; een uitzetter heet negatief** (`no-legend`, `no-dividers`,
  `no-stepper`, `hide-label`, en `show-label` waar het label standaard verborgen is). Een Boolean
  met standaardwaarde `true` is niet met een attribuut te sturen: `?dividers=${false}`
  *verwijdert* alleen een attribuut, en een attribuut dat nooit gezet is, vuurt geen
  `attributeChangedCallback`, dus de `false` gaat verloren. `?disabled` en `?hidden` zijn in
  orde: hun standaardwaarde is `false`.
- **Een maat waartegen een percentage moet resolven, staat op de host.**
  `lintje-skeleton` schrijft `width`/`height` op zichzelf en de glans erin
  vult die; op de binnenste span zou een `height: 100%` resolven tegen een host met
  height auto — nul.
- **Een nieuwe tag volgt regel 20**: map in zijn categorie, `categories.json` (in `composite` als
  hij samengesteld is), `npm run build:categories` voor `bundle/<category>.ts`, barrel, voor een view ook `LINTJE_VIEWS` en
  `types.ts`, en een eigen bestand in de build uit zijn `define()`. `bundle/entries.test.ts`
  bewaakt wat een categorie bereikt, `categories.test.ts` dat een bouwsteen niets samengestelds
  bereikt.
- **De broncode is de referentie.** Het manifest leest ook de slots, de velden van de types in
  `data` en de tags die een tag tekent, en de styleguide toont het resultaat op de pagina van het element. Zeg in de JSDoc wat een host niet kan raden: het formaat van een
  waarde, welk antwoord een event verwacht, een beperking. Eén regel per punt.
- **Het kopcommentaar van een tag heeft één vorm**, want de stijlgids toont het onder "Over deze
  tag". Hooguit twaalf regels: eerst `<lintje-…>` en in één zin wat het is, dan wat een host moet
  weten om hem goed te gebruiken — wat hij vasthoudt en beantwoordt, wat het element nooit zelf
  doet, een beperking die hij niet kan raden — en als laatste de regel `Events:` met elk event,
  zijn detail en, als de naam het niet zegt, wat het betekent. Wat over één eigenschap gaat,
  staat in de JSDoc van die eigenschap. Slots, standaardwaarden en verwijzingen naar regels staan
  er niet in: de referentie leest ze uit de code.

  ```ts
  /**
   * `<lintje-drawer>` — a side panel over the page, for a detail or a short form.
   *
   * The host holds `open`: Escape, the close button and the scrim only ask. While `busy` none
   * of them asks. Focus goes to the first field, else the close button.
   *
   * Events: `lintje-close` `{ reason: 'escape' | 'button' | 'scrim' }`.
   */
  ```

### 3. Slots

Een `<slot>` is `display: contents`, dus een lege voegt geen vak en geen flex-gap toe —
slots zijn veilig in een `gap`-layout. Een **wrapper die je rond een slot rendert**
is dat niet: de voetnoot van de tegel heeft een lijn erboven, dus de `<p>` blijft in de template
en wordt in plaats daarvan verborgen met `?hidden=`. De `<slot>` uit de template halen
zou erger zijn: een slot dat niet gerenderd wordt kan nooit zijn inhoud melden, dus
`slotchange` zou nooit meer vuren. `LintjeButton.onSlotChange` is het patroon.

### 4. Modus

Die krijg je vanzelf. `LintjeElement` bepaalt hem in de volgorde van
[`docs/guides/theming.md`](docs/guides/theming.md) en reflecteert hem op de host als
`data-mode`, waarop de token-overrides sleutelen. `this.resolvedMode` is reactief als de
*markup* moet veranderen (niet alleen de CSS); een view maakt `data.mode` beschikbaar door
`get dataSettings()` te overschrijven.

**Zet geen `color` op `:host`.** Elk element heeft een `:host`, dus een kleur daar
breekt de overervingsketen bij elke elementgrens en komt een `lintje-icon` in de
navigatie bijna zwart op marineblauw uit. Kleur hoort bij het block dat eigenaar is van
de tekst; `currentColor` doet de rest. `tokens/base.css` zegt hetzelfde.

### 5. Beweging

`core/motion.ts`: `durationMs(this, '--dur-draw')` leest de eigen duur van het ontwerp
uit het token *waar het element staat*, zodat een lokale override wordt
opgepikt — en het parseert de eenheid, omdat een CSS-minifier `900ms` schrijft als
`.9s`. `prefersReducedMotion()` is de andere helft; met verminderde beweging verschijnt het
ding meteen, het verdwijnt niet. Een intro die moet spelen waar hij te zien is,
gebruikt een `IntersectionObserver` op de host bij 35 % (`LintjeKpi`).

## Iconen

**In een component is een icoon `renderIcon`, nooit `<lintje-icon>`.** Het element
is een eigen shadow root, met een eigen kopie van de tokens, de reset en de
icoonregels erin geadopteerd en een eigen plek in de modus-ronde van het basiselement —
voor een glyph van een dozijn padcommando's. Dus een component importeert de functie en het
ene stylesheet dat de glyph nodig heeft, en tekent de `<svg>` in de root die het al heeft:

```ts
import { iconStyles, renderIcon } from '../icons/render'

static override styles = [iconStyles, shadowCss(thingCss)]

render() {
  return html`<button class="lintje-thing__action">
    ${renderIcon('functioneel-delta-omlaag', { size: 16 })} Meer
  </button>`
}
```

`renderIcon(name, { size, label, src, className, rotate, flip })` geeft een `TemplateResult`
van lit-html terug, dus het gaat direct in een template — ook als de hele
tak van een conditie (`${open ? renderIcon('functioneel-kruis', { size: 16 }) : nothing}`), waar
anders een geneste `html\`…\`` had gestaan. `rotate` en `flip` draaien de glyph met een
CSS-transform: `renderIcon('functioneel-delta-omlaag', { rotate: 180 })` is de chevron omhoog en
`renderIcon('functioneel-delta-rechts', { flip: 'horizontal' })` de chevron links — één icoon
dat de andere kant op wijst is hetzelfde icoon, geen tweede bestand. `className` zet een
BEM-klasse op de glyph (`lintje-select__icon`); een renderfunctie die een eigen icoon
tekent (`filters/shared/sentence.ts`) laat `iconStyles` over aan de componenten die hem
renderen. `<lintje-icon>` is publiek, voor een gewone HTML-pagina die tags schrijft in plaats van
templates, en tekent zelf via `renderIcon`: één resolutievolgorde, één set
regels.

Een glyph die binnenkomt *nadat* de pagina getekend is, tekent zichzelf opnieuw: `renderIcon` onthoudt
de namen die niets vonden en vraagt, als er een opduikt, elk verbonden element om
één keer te renderen (`redrawAllElements()`).

De regels voor een icoon staan in regel 11, de set in [`assets/README.md`](assets/README.md) en
hoe een pagina de iconen serveert in [`docs/guides/loading.md`](docs/guides/loading.md).

## Stijlen: wat waar wordt geadopteerd

Elk element adopteert drie soorten stylesheet, in deze volgorde:

1. `tokens/tokens.css` — de design tokens op `:host`, licht, donker en compact;
2. `tokens/base.css` — de reset, de focusring, `.visually-hidden` en de
   `@keyframes` (een keyframe werkt alleen in de root die hem gebruikt);
3. het eigen bestand of de eigen bestanden van het component.

`LintjeElement.finalizeStyles()` zet 1 en 2 vooraan, dus een subklasse declareert alleen
de eigen. `shadowCss()` houdt één `CSSResult` per bronstring en Lit houdt één
`CSSStyleSheet` per `CSSResult`, dus een bestand dat twee elementen allebei gebruiken wordt één keer geparsed
en door beide roots geadopteerd. Een component roept `shadowCss(x)` aan, niet `unsafeCSS(x)`,
anders krijg je een tweede stylesheet voor dezelfde bytes; alleen CSS zonder `:root` of
`[data-mode]` mag één keer als constante op moduleniveau door `unsafeCSS`, zoals in
`components/shared/charts/shared/chart-styles.ts`.

**Bind nooit het `style`-attribuut.** De host stuurt `style-src 'self'`, wat
zowel het attribuut als een `<style>`-blok dekt: de browser zet het en
gooit de declaraties weg, dus een `style="top: ${y}px"` — en `styleMap()`,
waarvan de eerste commit datzelfde attribuut is — verdwijnt zonder foutmelding. Een waarde
die de data bepaalt (een plek, een kleur, een hoogte, een vertraging per item) gaat via
`styleProps()` (`core/style-props.ts`), dat hem met het CSSOM schrijft; een waarde
die altijd hetzelfde is, is een klasse in het eigen stylesheet van het component.
`core/style-props.test.ts` faalt op elke template die `style` weer bindt.

De tokens landen op elke `:host`, geneste elementen inbegrepen. Dat is bewust:
de waarden zijn gelijk, dus het kost niets, en het is wat
`<lintje-tile mode="dark">` één element op een lichte pagina van modus laat wisselen.

## Bouwen en controleren

De commando's staan in de [`README`](README.md), wat de build oplevert in
[`docs/guides/loading.md`](docs/guides/loading.md), de styleguide en de voorbeeldapplicaties in
[`examples/README.md`](examples/README.md).

`tokens.css` is de enige plek waar een tokenwaarde bestaat. Het eigen stylesheet van elk component is
`?inline` en reist mee in de module, dus daar is niets te scopen. De build minificeert die
stylesheets (lightningcss, zonder browserdoel: niets wordt omlaag vertaald), dus wat een element
uit een token leest, is de korte schrijfwijze — `.9s` voor `900ms`, `#0000001a` voor een `rgba()`.
Het paginabestand `tokens.css` blijft zoals het geschreven is.

De styleguide is de referentie: een wijziging aan een component wordt daar gecontroleerd, in licht
**en** donker, op 1440 **en** 390 px.

## De skills

Een skill zegt hoe een assistent te werk gaat, niet wat Lintje bevat: tags, attributen en tokens zoekt
hij op in `custom-elements.json` en `tokens.json`, en hoe een pagina in elkaar zit in
[`docs/guides/pages.md`](docs/guides/pages.md). Een nieuw element vraagt dus geen wijziging in een skill;
een nieuwe soort pagina hoort in de handleiding.

- **Een nieuwe skill** is een map in `skills/` met haar naam als `name` in de kop. `npx skills add`,
  `npx lintje skills` en de build vinden haar vanzelf; noem haar in de [`README`](README.md) en in
  [`docs/guides/skills.md`](docs/guides/skills.md).
- **De omschrijving bepaalt wanneer een assistent de skill leest.** Zet erin bij welke vraag ze hoort, en
  maak het verschil met de andere skills duidelijk.
- **Probeer een wijziging uit** op een applicatie die de assistent niet kent, en kijk wat er misgaat. Wat
  hij zonder de regel al goed doet, hoeft er niet in.
- `src/bundle/skill.test.ts` draait de controle over de HTML in alle handleidingen, en
  `src/bundle/manifest.test.ts` faalt op een tag of handleiding in een skill die niet bestaat.

## Uitbrengen

Een release is een tag. Elke pull request schrijft tijdens het werk zijn changelogregel in een
eigen bestand, `changes/<nummer>-<titel>.md`: het nummer en de titel van de pull request, de
titel in kleine letters met streepjes (`changes/12-gestapeld-vlak-als-grafieksoort.md`). Erin staat
wat ook in [`CHANGELOG.md`](CHANGELOG.md) zou staan, een kop en de regel eronder, met het nummer
erachter en een brekende wijziging met **Brekend:** ervoor:

```md
### Toegevoegd

- Gestapeld vlak als grafieksoort. (#12)
```

De kop is een van de zes van Keep a Changelog; meer koppen in één bestand mag. Twee pull requests
schrijven zo nooit in hetzelfde bestand, en de changelog geeft geen mergeconflict. Uitbrengen is
dan:

```bash
npm run release 0.2.0            # changes/ en [Unreleased] worden [0.2.0] - datum, package.json neemt de versie, één commit
```

Het script zet de regels per kop bij elkaar, de nieuwste pull request bovenaan, en haalt de
bestanden in `changes/` weg.

Die commit gaat als pull request naar `main`. Staat hij daar, dan is de tag de release:

```bash
git fetch origin && git tag v0.2.0 origin/main && git push origin v0.2.0
```

De workflow weigert een tag die niet gelijk is aan de versie in `package.json` of geen sectie in
de changelog heeft, draait dezelfde checks als `check.yml`, zet het pakket `lintje` klaar op npm
en maakt de GitHub-release met de tarball en die sectie als tekst; daarna zet `pages.yml` de
styleguide en de voorbeelden van die versie op GitHub Pages. De versie op npm wordt pas zichtbaar
als een maintainer hem goedkeurt met tweestapsverificatie, op npmjs.com onder *Staged Packages*
of met `npm stage approve <id>`. Een versie is
[Semantic Versioning](https://semver.org/lang/nl/): vóór 1.0 verhoogt een brekende wijziging het
tweede getal.

## Tests

Wat getest wordt, volgt uit waar het gedrag woont, niet uit wat iemand toevallig opviel. Drie
lagen:

| Laag | Bestand | Wat | Voor wie |
|---|---|---|---|
| Unit | `*.test.ts`, in happy-dom | rekenwerk, toestand, events, markup | elk component |
| Styleguide | `bundle/styleguide/suite.ts`, in vier delen naast elkaar | elk specimen getekend, in licht en donker, op 1440 en 390 px, met axe | elk specimen, vanzelf |
| Browser | `*.browser.test.ts` | wat layout, echte focus of een aanwijzer nodig heeft | per mechanisme, zie hieronder |

De stijlgids test elke grafieksoort op een eigen pagina, met alle voorbeelden van die soort.
De stijlgids verdeelt de elementen over vier bestanden op basis van het aantal voorbeelden.
Chromium en WebKit starten deze lange tests als eerste. Bij Firefox begint de helft van de
processen met de stijlgids en de andere helft met de interactietests. Zo draaien de zware
axe-controles gespreid. Bij een verdeling over meerdere processen krijgt elk proces om de
beurt een bestand, eerst de stijlgidsdelen en daarna de overige bestanden van groot naar klein.
De verdeling gebruikt geen lokale testtijden, zodat alle processen dezelfde indeling maken.
In CI draait Firefox de vier processen op één runner. De taak `check` draait de unittests.

De [indeling per testbestand](docs/test-pyramid.md) geeft aan welke controles een browser
nodig hebben. Splits een gemengd bestand per test. De lijst met voorbeelden en hun titels
wordt één keer in happy-dom gecontroleerd. De browser tekent diezelfde voorbeelden.

De stijlgids gebruikt het eerste voorbeeld ook als kopieerbaar startpunt in de referentie.
Begin met de kleinste bruikbare set gegevens. Laat uitgebreidere interacties apart zien.
In `examples/styleguide/basics.js` controleert `npm run typecheck` de voorbeelden via
JSDoc tegen de properties van de elementen.

Na `npm run build:elements` controleert `npm run test:bundle` in Chromium de productieversie.
Elke ingang krijgt een lege pagina. De test laadt de volledige bundel, de categorie formulieren
en de losse knop via de pakketexports, inclusief de bijbehorende bestanden uit `dist-elements/`.
De test opent ook de voorbeeldpagina’s en controleert de veldnamen van de getoonde data
en de namen van verstuurde events. Hij filtert het dashboard, sorteert meldingen, verstuurt
een chatvraag en kiest een tabelrij en een persoon in de stijlgids. Na elke handeling
controleert hij het resultaat. De stijlgidstests gebruiken per specimen hetzelfde
contract als `lintje check`. De Chromium-taak in CI bouwt de bundel en voert deze controle uit.

De unittestbestanden die een worker draait, delen één venster (`isolate: false`): het opzetten
ervan kostte de helft van de run. `src/bundle/unit-setup.ts` zet vóór elk bestand de pagina terug
naar wat een vers venster geeft. Wat een test aan een prototype of aan `window` verandert, zet hij
zelf terug in `afterAll`; een test die de registry van een pagina zonder iets anders bekijkt, of
een module mockt met `vi.mock`, hoort in het project `unit-window` (`vitest.config.ts`). De run die een lek vindt is
`npx vitest run --project 'unit*' --no-file-parallelism`: één worker, elk bestand erft alles.

Een browsertest die op het tekenen wacht, neemt `frames(n)` uit `src/core/test-frames.ts`: `n`
frames en daarna een macrotaak. Tab gaat via `TAB` en `SHIFT_TAB` uit `src/core/test-keys.ts`. Geen
eigen kopie per bestand.

**Een browsertest hoort bij een mechanisme, niet bij een component.** Gedrag dat componenten
delen, heeft één contract in `src/bundle/contracts/`, met een tabel van elk element dat het
mechanisme gebruikt; `bundle/` mag elke laag importeren, dus ook de schil staat in de tabel.

- `dialog.browser.test.ts` — elke gebruiker van `FocusTrap`: de focus gaat erin, Tab blijft
  erin, de pagina erachter scrolt niet, Escape sluit, de focus keert terug naar de trigger, en
  `aria-labelledby` en `aria-describedby` vinden hun doel in de eigen root; bij een venster in
  een sluier vraagt alleen een klik die op de sluier begint en eindigt om te sluiten.
- `popover.browser.test.ts` — elk zwevend paneel aan een anker: het staat aan zijn anker,
  binnen het venster, niet afgesneden door een scrollende voorouder; Escape geeft de focus terug
  aan het anker, Tab voorbij het laatste bedieningselement en een focus elders sluiten het, een
  klik erin niet.
- `focus-handoff.browser.test.ts` — wanneer het bedieningselement met de focus verdwijnt, landt
  de focus op een benoemde buur, nooit op `body`.
- `follow.browser.test.ts` — elk element dat zijn nieuwste inhoud volgt: wie omhoog scrolt,
  blijft staan terwijl het groeit, ook als de groei komt voordat de browser het event van die
  scroll stuurt, en ook als de scroll valt in het frame van de eigen sprong naar het einde.
- `breakpoint.browser.test.ts` — wat onder 768 px van weergave wisselt (regel 9): per element de
  markering van de andere weergave, niet alleen een andere hoogte; en dat op 320 × 640 en
  320 × 256 de specimens van een element de pagina niet breder maken dan het scherm (1.4.10).
- `sticky.browser.test.ts` — wat plakt: het houdt zijn hoogte vrij als scroll-padding, en een
  bedieningselement dat de focus krijgt, staat er niet onder.
- `choice-foot.browser.test.ts` — de hint en de foutmelding onder een vinkje of schakelaar, ook
  die van een optie in een groep of multiselect, beginnen waar de labeltekst begint; die van een
  groep en van een rij van een instelling staan tegen de rand.
- `required.browser.test.ts` — elke invoer met `required`, in een natief `<form>` en in
  `lintje-form`: leeg houdt hij het versturen tegen, met Enter, de verzendknop en `submit()`,
  gevuld of uitgeschakeld niet; de melding is die van Lintje en landt op het bedieningselement dat
  ook de focus krijgt.
- `disabled.browser.test.ts` — elk veld dat uitgeschakeld is, ook over een fout, ziet eruit als
  het tekstveld: dezelfde kleuren van tekst, vlak en rand, de cursor die weigert en volle dekking;
  de link terug naar de standaard is dan gedempte tekst zonder streep.
- `truncate.browser.test.ts` — tekst met een beletselteken: met een aanwijzer staat hij op één
  regel en, als hij is afgekapt, heel in de `title`; onder de focus van het toetsenbord, zonder
  hover en op 390 en 320 px loopt hij door en blijft hij binnen zijn ouder. Tekst die niets een
  `title` laat tonen, kapt nooit af.
- `text-spacing.browser.test.ts` — de tekstafstand van de lezer (1.4.12) in elke shadow root en
  een grotere standaardletter (1.4.4): geen tekst wordt afgesneden of ligt over andere tekst, ook
  niet wat een element zelf meet, zoals de assen van een grafiek.
- `reduced-motion.browser.test.ts` — verminderde beweging, waarmee elke browsertest draait: een
  vak dat openklapt, laat zijn inhoud los zodra zijn hoogte staat.
- `forced-colors.browser.test.ts` — geforceerde kleuren (`forced-colors: active` geëmuleerd): wat
  een vulling droeg, staat er opnieuw in systeemkleuren, zoals de rand in `Highlight` van een knop
  die aan staat.
- `scroller.browser.test.ts` — een scrollvak dat het toetsenbord moet bereiken: het is een
  Tab-stop met een rol en een naam, en de pijltoetsen scrollen het.
- `focus-ring.browser.test.ts` — de focusring is heel en staat op wat de focus heeft: geen
  scrollvak snijdt hem af en geen buur bedekt hem; en de links van een lijst houden elk een doel
  van 24 px.
- `unavailable.browser.test.ts` — een ingang die niet te kiezen is, blijft onder de aanwijzer
  zoals hij is: geen vlak, geen onderstreping, geen andere kleur, in beide huisstijlen; een
  ingang die wel te kiezen is, reageert. De sluitknop van een bezig venster is zo een ingang.
- `contrast.browser.test.ts` — tekst die gelezen moet worden, haalt 4.5:1 op wat eronder ligt, in
  licht en donker, met de dekking van elke voorouder meegerekend; wat alleen een vulling had,
  heeft ook een lijn.
- `inline-font.browser.test.ts` — een element dat woorden uit de zin draagt, neemt de letter
  van die tekst over, zoals `<mark>`: familie, grootte en stijl volgen de zin, en een markering
  die een knop is, ligt waar een gewone ligt.
- `in-view.browser.test.ts` — een grafiek of kaart tekent in zodra hij met een maat in beeld
  staat, ook als zijn box die maat pas krijgt terwijl hij al in beeld staat, zoals in een tab die
  later tekent.

Een nieuw element dat een mechanisme gebruikt, krijgt een rij in diens tabel, geen eigen bestand.
Een component krijgt alleen een eigen `*.browser.test.ts` voor een mechanisme dat het zelf heeft:
de selectie van de teksteditor, slepen, media, de `field-sizing`-fallback.

Een contract toetst wat een host of gebruiker merkt: focus, events, wat zichtbaar is en waar het
staat ten opzichte van iets anders. Geen pixelwaarden die de CSS al vastlegt. Een rij die vandaag
faalt, staat in de `KNOWN`-lijst van haar bestand, met het nummer van haar issue erboven; een entry
die nergens meer op past, laat de test falen, zodat de fix hem weghaalt.

Elke browsertest faalt op de waarschuwing `change-in-update` van Lit en op een toets die twee keer
in `registerShortcut` staat (`bundle/browser-setup.ts`). Een element tekent zich dus één keer: wat
het uit zijn eigenschappen kan afleiden, rekent het uit in `willUpdate`, en wat het na het tekenen
meet, schrijft het direct op de DOM (`classList`, `style.setProperty`), niet in een bewaakte
eigenschap. Kiest een meting een andere template, dan meet het element in zijn `ResizeObserver`:
die meldt een vak dat hij opnieuw waarneemt nog vóór het scherm ververst.

## Events

`this.emit()` (`core/element.ts`) stuurt één `CustomEvent`, bubbling en composed, zodat het het
element verlaat en de host bereikt; `emitLocal()` is alleen bubbling en stopt bij de shadow root die
het onderdeel bevat; `emitOwn()` bubbelt niet en is alleen op het element zelf te horen. Wat een
host ervan ziet en hoe hij antwoordt, staat in [`docs/guides/events.md`](docs/guides/events.md);
welke tag wat stuurt, staat in de referentie van de styleguide, gelezen uit de `emit()`-aanroepen.

```ts
@click=${() => this.emit('lintje-tile-expand')}
@click=${() => this.emit('lintje-values-change', values)}
```

- **De naam zegt welke soort het is**: een staat die de host bijhoudt is `lintje-<name>-change`
  (`lintje-values-change`), een verzoek is `lintje-<what>-<verb>` of een kaal werkwoord als het
  element zelf het onderwerp is (`lintje-row-click`, `lintje-navigate`, `lintje-close`). Een
  `click` op een echte `<button>` in de shadow root gaat de grens al over; stuur die niet opnieuw.
- **Het detail is een object met benoemde velden** (`{ value }`, `{ open }`, `{ ids }`), nooit
  een losse waarde; een event zonder inhoud stuurt geen detail. De unit- en browsertests
  falen op een `lintje-*`-event dat het anders doet.
- **Verzin nooit een event waarvoor een datavorm geen veld heeft**: `KpiData` heeft geen klik, dus
  `lintje-kpi` stuurt niets.
- **Een onderdeel praat met zijn eigenaar via een niet-composed event** (`lintje-change`,
  `lintje-filters-reset`, `lintje-filters-apply`, …). Zo komt één gebruikersactie niet twee keer
  bij de host aan.
- **Een element dat een onderdeel opwerpt, stopt de composed events van dat onderdeel**: de grafiektegel, de
  kaarttegel en de datatabel roepen `stopPropagation()` aan op de events van hun tegel en hun modal,
  de shell op die van zijn toast. Eén actie is dan één regel in het log van een host.
- **Een zwevende laag stuurt zijn sluiten met `emitOwn()`**: de `lintje-close` van een popover
  bubbelt niet, zodat een venster eromheen hem nooit voor zijn eigen sluiten aanziet. Wie de laag
  opent, luistert op de laag zelf.
- **Een invoer is form-associated** (`LintjeInputElement`): in een native `<form>` post hij wat
  `formEntries()` (`components/shared/controls.ts`) van zijn waarde maakt. Een bedieningselement waarvan de geposte
  vorm afwijkt van zijn waarde, overschrijft `postedValue`.
- **`name` is de poort van een invoer** (`announce()` in `components/inputs/shared/input.ts`). Een
  bedieningselement stuurt altijd de niet-composed `lintje-change`; met een `name` stuurt het ook de
  composed `lintje-values-change` `{ [name]: value }`. Daarom kan een component een
  bedieningselement in zijn eigen root tekenen zonder dat er een verdwaalde wijziging bij de host komt. `lintje-form` stopt
  elke `lintje-values-change` van binnenuit: de velden van een formulier zijn geen filters.
- **Een invoer houdt zijn waarde in `value`**, in de vorm die zijn `lintje-change` `{ value }`
  stuurt, zodat een host overal `el.value = event.detail.value` schrijft: ook een lijst gekozen
  waarden (`string[]`) en een periode (`{ from, to }`). Een vinkje en een schakelaar houden
  `checked`, de schuif met twee handvatten `from` en `to`. `selected` (meerkeuze, vinkjesgroep)
  en `range` (periodekiezer) zijn de oude namen en werken tot 1.0.0.
- **Een link is een echte `<a href>`** die de browser volgt. Roep bij een normale klik (`isPlainClick`,
  `core/links.ts`) `this.followLink(href, event)` aan: dat stuurt `lintje-navigate` `{ href }`
  en annuleert de klik alleen als de host het event annuleerde. Zonder klik om te volgen (een
  toets) gaat het zelf naar het adres.
