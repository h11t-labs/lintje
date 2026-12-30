# Lintje — design system

Lintje is de Rijkshuisstijl als web components, voor applicaties en websites van de
Rijksoverheid. Een dashboard is één toepassing ervan.

Dit document bevat de **uitgangspunten en de besluiten**: wat het ontwerp is, en waarom. Het
bevat geen maten. Elk soort feit heeft één plek:

| Feit | Plek |
|---|---|
| Een kleur, een maat, een duur | `src/tokens/tokens.css`, `src/tokens/themes.css` |
| Wat een token betekent | zijn commentaar in `tokens.css`; de Fundament-pagina's van de styleguide citeren het |
| Hoe één element eruitziet en zich gedraagt | zijn eigen `.css` en `.ts` in `src/` |
| De properties, events en slots van een tag | de broncode; de build leest de referentie daaruit |
| Hoe het eruitziet, in elke toestand, licht en donker, met die referentie | `examples/styleguide/` |
| De regels voor het wijzigen van de code | [`AGENTS.md`](../AGENTS.md), [`CONTRIBUTING.md`](../CONTRIBUTING.md) |
| Wat nog openstaat | de [issues op GitHub](https://github.com/h11t-labs/lintje/issues) |

Een besluit dat voor meer dan één element geldt, hoort hier. Een waarde niet: die hier herhalen
maakt een tweede bron die veroudert.

## Wat de Rijkshuisstijl geeft, en wat Lintje beslist

De Rijkshuisstijl geeft de kleuren, het lettertype, het logo met zijn lint, de iconenset en de
header van een overheidssite. Hij is geschreven voor communicatie, niet voor applicaties, dus het
meeste van wat een applicatie nodig heeft, staat er niet in.

Lintje beslist de rest, in de geest van de huisstijl: de tokenlagen, de donkere modus, de
thema's van organisaties, beide navigatie-indelingen, de bedieningselementen en hun toestanden,
tabellen, grafieken, feedback, en hoe alles verandert op een telefoon. Waar de huisstijl en WCAG
AA het oneens zijn, wint AA met de kleinste correctie (zie [Toegankelijkheid](#toegankelijkheid)).

### Twee huisstijlen, één schakelaar

De Rijkshuisstijl tekent online sinds 2025 anders dan eerst: een wit menu, kleine afgeronde
hoeken op knoppen en velden, de kop van de pagina als band in de primaire kleur, een donkere
focusring met een witte lijn erin, de foutmelding boven het veld. Lintje tekent beide, en de
host kiest met één attribuut op de pagina: `data-style-version="new"` op `<html>` tekent de nieuwe
huisstijl, zonder dat attribuut (of `data-style-version="classic"`) de eerdere. Elk element spiegelt de
waarde op zijn eigen host, zoals `data-mode`, zodat zijn stylesheet hem leest. **Tot 1.0.0 is de
eerdere huisstijl de standaard**, zodat een host die bijwerkt niets ziet veranderen; bij 1.0.0
wisselt de standaard naar de nieuwe.

Onder de schakelaar staat alles wat de nieuwe huisstijl anders tekent: het lichte menu en de
band in de primaire kleur als paginakop, de kleine hoek op knoppen en velden (`--radius-control`), de grote hoek van
een lade, een smalle band en een fotowand (`--radius-corner`), de focusring, de keuzerand en de veldrand in het accent, de koelgrijze sluier,
de typografische schaal van de paginatitel, de marges en de inhoudsbreedte, de vier kolommen op
een telefoon, de foutmelding boven het veld met de balk en de fouttint, de balk en de gekleurde
iconen op een statusblok, een waarschuwing in donkergeel, het woord van de tertiaire knop in de primaire kleur, de uitklapper als accordeonrij, de koppen
en het citaat in lopende tekst, het pijlvak van elk veld met een lijst, de regel en de chevrons van de voet,
de getinte paginering, het kruimelpad zonder de pagina zelf, de dialoogknoppen links zonder lijnen, het gevulde submenu, de paginakop
boven de filterbalk, en in donker het gespiegelde grijs. Wat beide delen, staat niet onder de
schakelaar: de overgang op elke hover, de hooks van een band, en
elke correctie. De grote hoek heeft zijn eigen schakelaar, alleen van betekenis in de nieuwe
huisstijl: `data-style-new-corner="square"` laat hem weg, zonder attribuut is hij rond.

## Principes

1. **Functioneel, niet decoratief.** Vierkante vormen, ingetogen randen, vlakke oppervlakken.
   Geen verlopen, geen glas, geen zwevende widgets, geen afgeronde kaders om te lezen.
2. **Kleur is nooit de enige drager van betekenis.** Naast een kleur staat altijd een glyph, een
   getal of een woord.
3. **Staat wordt in woorden gezegd.** Een status heeft een label, een filter een zin, een fout een
   melding die de uitweg noemt.
4. **Een pagina componeert; ze vormt niet.** Een pagina die er anders uitziet dan de rest, is
   fout. Een nieuw patroon komt in het design system, met tokens, toestanden en een plek in de
   styleguide.
5. **Van alles één.** Eén set iconen, één schaal van maten, één popover, één manier om een fout te
   tonen. Een tweede component met dezelfde betekenis is een bug.
6. **De host bezit de staat.** Een element haalt nooit iets op, leest nooit de URL en houdt nooit
   een timer voor de server bij. Een verzoek vertrekt als event; de host antwoordt door een
   property te zetten. Wat een event meedraagt, is een object met benoemde velden, nooit een
   losse waarde; een event zonder inhoud draagt niets.
7. **Beide modi, elk thema, elke breedte.** Niets is ontworpen voor alleen licht, desktop en één
   organisatie.

## Kleur

**Drie groepen.** *UI*-kleur volgt het thema. *Data*kleur en *status*kleur zijn vaste
Rijkshuisstijl: dezelfde in licht, in donker en in elk thema, zodat een grafiek of een
waarschuwing hetzelfde leest waar die ook staat.

**Drie lagen, in één richting.** Een component noemt een *component*- of *semantisch* token
(`--color-*`), dat zegt wat een kleur betekent. Die wijzen naar *primitieven* (`--neutral-*`,
`--data-*`, `--status-*`, `--ink-*`, `--primary`, `--accent`), de enige plek waar een
kleurliteral staat. Een component noemt nooit een primitief en schrijft nooit een literal. Om een
kleur in beide modi te veranderen, verander je de primitief; in één modus laat je de semantische
naam ergens anders naar wijzen.

### Thema's

Een thema is de kleur van een organisatie. Het zet **twee properties en verder niets**: `--primary`
en `--accent`. Al het andere dat een thema verandert, is daarvan afgeleid, met `color-mix()` en
OKLCH.

- **Een host voegt een thema toe zonder een component aan te raken**: één blok van die twee
  properties ([Tokens, thema's, modus en het embleem](guides/theming.md#het-thema)).
- **Het thema komt uit de configuratie van de host**, als `data-theme` op het document, nooit uit
  URL-staat.
- **`themes.css` blijft op documentniveau** en wordt nooit in een shadow root geadopteerd. Elk
  element adopteert `tokens.css` op zijn eigen host, dus een token dat daar gedeclareerd is, zou
  het geërfde thema verslaan. De properties van het thema staan daarom alleen in `themes.css` en
  erven naar binnen.
- **De standaard primaire kleur is lintblauw in de nieuwe huisstijl, donkerblauw in de eerdere.**
  In de eerdere huisstijl is het menu gevuld in de primaire kleur, en het lint, dat lintblauw is,
  zou op een menu van hetzelfde blauw verdwijnen. In de nieuwe huisstijl (`data-style-version="new"`)
  is het menu wit (zie [Navigatie en shell](#navigatie-en-shell)) en staat het lint op wit; daar is
  de standaard de eigen kleur van de huisstijl, lintblauw (`themes.css`, zonder thema en bij
  `rijksoverheid`). De primaire kleur kleurt daar de band, de knoppen en de woorden in het menu.

### Donker

**Licht is de koelgrijze reeks van rijksoverheid.nl.** Gedempte tekst neemt de stap die 4.5:1
houdt op het subtiele oppervlak, niet de stap die de reeks "500" noemt. De filterzone is de
uitzondering: zij is echt grijs, omdat het blauw van de reeks op een band van die breedte als kleur
leest en niet bij elk thema past.

**De hover is donkerder in licht en lichter in donker.** In licht draagt hij witte tekst en houdt
een donkerdere vulling die tekst in elk thema op AA; in donker zou een donkerdere vulling
wegzakken in de pagina.

**Donker is het spiegelbeeld van licht, in neutraal grijs.** De volgorde keert om: in licht is
het oppervlak (een tegel, de logobalk, een licht menu) het lichtst en ligt de pagina een stap
eronder; in donker is het oppervlak het donkerst en ligt de pagina een stap erboven, de subtiele
vulling weer een stap hoger. Het gevulde menu van de oude huisstijl staat een stap onder het
oppervlak, zoals zijn blauw in licht een eigen band is. De tinten zelf zijn niet de omgekeerde
koelgrijsreeks van de huisstijl: die is blauwgrijs, leest op donkere waarden als marineblauw en
concurreert met de blauwe datakleuren van een dashboard, dus Lintje neemt de neutrale reeks van
Logius, dezelfde voor elk thema behalve de primaire kleur. Donker herdefinieert de zeven
`--neutral-*` en laat de paar namen waarvan de betekenis verandert ergens anders naar wijzen. Een
losse donkere kleur wordt nooit geschreven. De band in de primaire kleur (de hero, de paginakop
bij een licht menu) is in donker gedempt, met meer van de tint van het thema erin dan de waas
heeft (OKLCH houdt de tint, de verzadiging is begrensd) en wit erop; op volle sterkte zou hij het
enige felle vlak van de pagina zijn. Hij is een stap lichter dan de waas en de pagina, zodat het
verschil met een hero in de waas niet alleen in de tint zit, en houdt genoeg verzadiging om als de
kleur van het thema te lezen.

Wit en bijna-zwart die in beide modi gelijk moeten blijven (tekst op een primaire knop, op het
menu, een QR-code, het beeld van een video), zijn `--ink-white` en `--ink-black`, geen neutralen.
Een media-oppervlak heeft daarvoor een eigen token, niet dat van tekst op een lichte vulling. Een QR-code wordt in
donker nooit geïnverteerd: veel camera-apps lezen alleen donkere modules op een lichte rustzone.
De bibliotheek maakt de code zelf (de generator van Nayuki, meegeleverd), zodat elk deelmenu hem
heeft zonder werk van de host.

**In donker splitst themakleur zich in drieën naar wat ze moet doen**, omdat de
contrastondergrenzen verschillen:

| Gebruik | Token | Ondergrens |
|---|---|---|
| Een vulling met witte inhoud erop | `--color-accent` (de primaire kleur zelf) | — |
| Een lijn: omlijning, ring, het gevulde stuk van een schuifregelaar; ook de stip van een radio, die zonder witte inhoud op het oppervlak staat | `--color-accent-line` | 3:1 (WCAG 1.4.11) |
| Een woord, of een icoon dat ervoor in de plaats staat | `--color-accent-text`, `--color-link` | 4.5:1 (WCAG 1.4.3) |

In licht zijn alle drie de primaire kleur. De lijntint is per constructie 3:1, dus **een woord
wordt nooit getekend in `--color-accent-line`**. Een lijn op een vlak dat lichter is dan het
oppervlak (een gekozen rij, een actief menu-item, een term, vandaag in een gekozen periode) neemt
in donker de teksttint: de lijntint haalt alleen op het oppervlak 3:1. Daarvoor zijn er
`--color-selected-edge`, `--color-nav-active-edge`, `--color-term-line` en
`--color-today-in-range`.

**De baan van een schuifregelaar is grijs, geen themakleur**: `--color-slider-track`, 3:1 op het
oppervlak, onder de regelaar, de positiebalk en de volumebalk. De vulling in de lijntint staat er
zo los van, ook waar die even licht is als de baan.

**Een tint voor de donkere modus tilt alleen de waargenomen lichtheid op** (OKLCH): hij houdt de
eigen kleurtoon en chroma van de kleur, zodat hij leest als de primaire kleur, niet als
grijsblauw. Eén lichtheid per ondergrens, de kleinste die er in elk thema overheen komt, zodat
een tint even licht is wat de primaire kleur ook is; een kleur die al lichter is, houdt zijn
eigen. De statustekens en het woord en de rand van gevaar tillen op dezelfde manier op. De
tintladder van de datakleuren blijft een aandeel wit: dat is die van de Rijkshuisstijl zelf.

Vijf gevolgen:

- **De volgorde van licht houdt in donker: menu onder pagina onder oppervlak.** Het menu is
  bijna-zwart en neutraal, hetzelfde in de rail en in de balk, zodat het een eigen band is naast
  de pagina en onder de logobalk; hover en actief van een item zijn een stap hoger. De pagina
  ligt halverwege het menu en het oppervlak, zodat een tegel, een band en de logobalk erop staan
  en niet alleen hun rand ze scheidt.
- **Elke primaire vulling tekent een rand in `--color-action-primary-border`.** Onzichtbaar in
  licht; in donker het enige dat het vak een rand geeft. De huisstijl zet een donkere primaire
  knop in donker om naar een lichte variant; Lintje houdt de vulling, met die lichtere rand die
  3:1 haalt, ook in het pijlvak van de select, zodat de primaire kleur in beide modi dezelfde
  blijft. Een bewust besluit.
- **Een veld staat in de nieuwe huisstijl in donker een stap boven de pagina** (`--color-bg-field`),
  zoals de huisstijl een donker veld tekent: het oppervlak ligt daar onder de pagina, en een veld
  erop zou als een gat lezen. In licht en in de eerdere huisstijl is het veld het oppervlak.
- **Een woord op een statusoppervlak of een getint vlak (de sprekertint van een fragment) neemt
  `--color-link-on-status`**: geen tint van de primaire kleur haalt daar 4.5:1.
- **Een ondergrond die een veld, een knop of een paneel draagt, is `--color-bg-inset`**: een stap
  onder het oppervlak in beide modi, zodat wat erop staat ook in donker lichter is. Een rustige
  vulling onder alleen tekst of een icoon (een chip, een groepskop, code) is `--color-bg-subtle`
  en gaat in donker een stap omhoog. Een hover is `--color-bg-subtle`, nooit `--color-bg-selected`:
  dat is voor een gekozen of aangevinkte toestand.
- **Een gekozen rij ziet er overal hetzelfde uit**: het vlak `--color-bg-selected` met een rand
  links in `--color-selected-edge`, in een lijst, een tabel, een boom en een logvenster; een
  gekozen miniatuur draagt diezelfde randkleur. Wat links al staat (de foutlijn van een logregel,
  het kleurstaal van een lijstrij), staat naar binnen, zodat beide zichtbaar zijn. In forced
  colors wordt de rand een echte rand in `Highlight`, op dezelfde plek.
- **De filterzone onderscheidt zich in beide modi als band van de pagina**, en haar velden een
  stap onder de zone.

**Het lichte oppervlak van de primaire kleur is één waas, vast in waargenomen lichtheid**
(`--primary-wash`, in OKLCH): even licht in elk thema, in de eigen kleurtoon van de primaire
kleur, onder de hero en achter een term. Een aandeel wit in sRGB valt per thema lichter of
donkerder uit en maakt een donkere primaire kleur grauw. In donker ligt de waas halverwege tussen
het menu en de pagina, onder de pagina zoals in licht, zodat een paneel of een tab die op de
hero staat lichter is dan de hero, zoals in licht; het vak van een term is daar het subtiele
oppervlak.

### Datakleuren

Eén kleur per variabele, genoemd naar de Rijkshuisstijlkleur die het is (`sky-blue`,
`dark-yellow`, `red`, `green`, `mint-green`, `violet`, `orange`, `pink`, `dark-green`, `purple`,
`ruby-red`, `yellow`, `dark-brown`, `brown`, `dark-blue`, `light-blue`, `moss-green`), nooit naar
letter of naar domein: welke variabele hemelblauw is, beslist de pagina.

- **De namen bestaan één keer**, in `src/tokens/colors.ts`. De unies van het contract, de
  accenten van een KPI, de kleurentabel van de grafieken en de reeksen van de kaart volgen eruit.
  De volgorde ligt vast en een kleur komt er alleen achteraan bij: op een kaart is de vorm op
  haar plaats het standaardpaar van elke kleur, en een ingevoegde kleur zou elke reeks erna van
  vorm laten wisselen.
- **Het paar kleur-vorm van een kaartreeks is een standaard, geen garantie.** Zonder stijl
  tekent een reeks de kleur van haar naam met de vorm daarvan; met een stijl (`seriesStyles`:
  een kleur, een vorm, of allebei) beslist de pagina, zoals ze beslist welke variabele hemelblauw
  is. Een stijl is er voor reeksen die alleen in vorm verschillen, in één neutrale kleur, waar
  de kleur anders een betekenis zou dragen die er niet is; het onderscheid blijft dan bij de
  vorm en de legenda (regel 13).
- **Hemelblauw is de standaard.** Een figuur die geen kleur noemt, tekent in
  `--color-chart-default`, en de gedeelde tintladder (`--color-chart-tint-*`) is die van
  hemelblauw. Een grafiek met meer dan één variabele noemt per reeks de kleur van haar variabele;
  zonder kleur waarschuwt `lintje-chart` in de ontwikkelbuild. Een vergelijking telt niet mee.

- **Vergelijking is altijd grijs; trend, drempel en doel altijd de nadrukkleur.** `neutral` is
  de rol van een reeks die in kleur niets draagt, zoals gelijkwaardige bronnen op een kaart: ze
  tekent datzelfde grijs en is nooit een nieuwe datakleur.
- Vast is de kleur van een variabele. De grijzen (`--data-comparison`, `--data-other`), het
  raster en de nadrukkleur volgen de modus. **Het vergelijkingsgrijs is in donker stiller dan elke
  datakleur die zelf 3:1 haalt**, en haalt zelf 3:1 op de tegel, de pagina en de kaart: de reeks
  die het verhaal draagt, valt het eerst op. **Geel is nooit tekst.** Het grijs van "Overig"
  (`--data-other`, in een treemap en bij de sprekers) is in donker zo licht dat bijna-zwart erop
  4.5:1 haalt, en een label op de rest van een geheel (`remainder`) neemt de tekstkleur.
- **Een lichte kleur krijgt als lijn of teken een rand in haar eigen donkere kleur**
  (`--color-chart-<kleur>-edge`; die van donkergeel is een eigen donker goud), zodat ze in licht
  3:1 haalt op het oppervlak en op het land van de kaart; in donker smelt de rand weg in de kleur
  en ligt het land op het oppervlak, zodat een kleur daar leest als op een tegel. Een vlak krijgt
  geen rand.
- Elke datakleur heeft de tintladder van de Rijkshuisstijl. Een component leest er een van twee
  benoemde reeksen uit — *onderverdelingen van één variabele* (donkerste eerst) en *ordinale
  klassen* (lichtste eerst) — nooit direct een sport. Een kleur waar een animatie naartoe loopt,
  staat als literal in de tokens, niet als `color-mix()`: Chromium interpoleert naar een mix
  verkeerd. Daarom is de ladder van hemelblauw, waaruit de klassen van de kaart komen, uitgeschreven.
- **Een figuur die een kleur meebrengt, brengt haar tinten mee**: elke kleur heeft haar eigen
  componentladder (`--color-chart-<kleur>-tint-2` … `-5`) naast `--color-chart-<kleur>`.
- **De onderverdelingen spreiden over de ladder met hun aantal** (`tintsFor`): twee buren op de
  ladder lezen naast elkaar als één kleur, dus twee delen nemen de eerste en de vierde sport, vijf
  de hele ladder. Nooit lichter dan het aantal vraagt.
- **Geen twee delen van één variabele krijgen dezelfde tint.** Zijn er meer dan vijf, dan houden
  een taart, een stapel en de staaf van een sankey op een telefoon de vier grootste en vouwen ze de
  rest tot één "Overig"; een stapel houdt daarbij haar volgorde, met "Overig" bovenop. De tooltip
  noemt de gevouwen delen, ingesprongen onder "Overig" en zonder vakje, de CSV elk deel.
- **"Overig" is het laatste lid van de set van de variabele.** De delen en "Overig" spreiden samen
  over de ladder, en "Overig" neemt de laatste, lichtste sport: vier delen en "Overig" de hele
  ladder, twee delen en "Overig" de eerste, tweede en vierde. Dat geldt voor wat vouwt, voor het
  eigen "Overig" van de host en voor `color: 'other'`; een andere kleur die de host een deel geeft,
  wint. Heeft elk deel een eigen kleur, dan is er geen ladder en blijft "Overig" grijs, zoals in
  een treemap, waar "Overig" delen in verschillende kleuren verzamelt.
- Categorische kleuren alleen als de variabelen echt verschillende dingen zijn.
- **De sprekers van een opname zijn categorisch**: ze nemen hemelblauw, donkergeel, roze,
  mintgroen, violet en groen in volgorde van eerste optreden, daarna het grijs van "overig".
  Oranje valt af: dat is het accent en de aandachtsstatus. Een spreker wordt altijd naast de
  kleur genoemd.
  Het rondje van een spreker deelt zijn kleur met de golfvorm en het transcript.

### Status en destructieve actie

Statuskleuren liggen vast. Elk heeft een achtergrondtint die over het oppervlak gemengd is, zodat
één declaratie beide modi dekt. Een teken op die tint neemt de lijnkleur van de status, die daar
in beide modi 3:1 haalt. Een actie die niet ongedaan kan worden, neemt de **foutkleur, nooit de
primaire kleur**. De kleur is de waarschuwing, niet de instemming: de actie vraagt nog steeds om
bevestiging in een dialoog.

De focusring heeft eigen tokens en volgt noch het accent noch een status.

## Typografie

RijksSans, de variabele editie, uit de assets van RVO (`@nl-rvo/assets`); hoe een pagina de
bestanden serveert, staat in
[Tokens, thema's, modus en het embleem](guides/theming.md#het-lettertype).

- **Elke maat is in `rem`**, zodat de tekst een lezer volgt die de tekst van de browser vergrootte.
- **Tekst blijft op de ondergrens van de tekstschaal** (`--text-small`). Alleen een kort label dat
  een getal of teken bij iets groters benoemt — as- en datalabels, een teller, een
  schaalverdeling — mag een stap kleiner (`--text-axis`). Secundaire tekst — een hint, een
  onderregel, een metaregel — is dat ene token, met één regelhoogte, zodat twee hints onder
  elkaar nooit verschillend lezen.
- **Eén schaal, die van de huisstijl**: 12, 14, 16, 20, 24, 32, 40, 48 en 64 px, als
  `--text-*`-tokens in rem; 28 en 18 staan er niet in. De namen volgen de hiërarchie van de
  pagina (de `h1` van de pagina, de `h2` van een titel, de titel van een tegel), niet een tag.
  Cijfers zijn tabulair waar ze in een kolom staan of ter plekke veranderen.
- **Een element dat woorden uit de zin draagt, neemt de letter van die tekst over**, zoals
  `<mark>`: een markering, een naam. Een element met een eigen vorm, zoals een toets of een
  badge, zet zijn eigen letter.

Tekst die een host niet zelf schreef — gerenderde markdown, een notitie — gaat door
`lintje-prose`, dat de schaal op gewone tags legt, zodat een pagina nooit een kop opnieuw opmaakt
in haar eigen stylesheet. Moet de tekst in de pagina zelf staan, voor ankers, zoeken of een pagina
zonder script, dan geeft `prose.css` dezelfde regels aan de HTML tussen `<lintje-prose>` en
`</lintje-prose>` en aan een blok met de klasse `lintje-prose`: één bron, geen kopie. Het is de enige
stylesheet van Lintje die HTML van de pagina opmaakt, en alleen binnen dat blok; een host linkt hem
zelf, en het element plaatst hem nooit, zodat een `lintje-prose` in de shadow root van een ander
element zijn eigen opmaak houdt. De zes
kopniveaus lopen af over de schaal, zoals de huisstijl ze tekent: 40, 32, 24, 20, 16 en 16 px; een
blok dat onder de titel van een pagina staat, begint bij `h3`, want de pagina heeft de `h1` en de
titel de `h2`. De koppen staan in de primaire kleur, zoals de
huisstijl ze zet (de teksttint, want een kop is een woord). Een citaat is het kader van de
huisstijl: twee lijnen in de accentlijn, boven en links, met de ene afgeronde hoek waar ze elkaar
raken, en eronder de bron achter een streepje (`<cite>` of `<footer>` in het `<blockquote>`).
Een artikel opent met een inleiding een stap boven de lopende tekst (`lintje-prose__lead`), en wat
een lezer naast de tekst niet mag missen, staat in een tekstkader (`lintje-prose__frame`): een vlak
op de waas van de primaire kleur, recht, zonder lijn. Geen `<aside>`: in `main` is dat een
landmark van zichzelf.

## Ruimte, maat en vorm

- **Een schaal van 4 px** (`--space-*`). Niets krijgt ruimte buiten de schaal.
- **Vaste hoogtes zijn tokens**: rijen, balken, velden, knoppen, chips. Een bedieningselement
  naast een ander neemt de hoogte van dat andere.
- **Elk aanwijsdoel is minstens `--h-target`.** Een vak dat kleiner tekent, haalt dat via een
  transparant klikgebied, nooit via een grotere tekening. Drie uitzonderingen: een lijst tekstlinks
  (de linklijst, de kolommen van een footer), waarin elke link een regel tekst op de WCAG AA-ondergrens is
  (`--h-target-text`), zoals op rijksoverheid.nl; een dichte rij keuzes — een dag in de datumkiezer,
  een optie in een keuzelijst, een rij in een boomstructuur — op `--h-option`, en het knopje dat een
  regel van een logboek opent op de hoogte van die regel, omdat een groter klikgebied over de
  buurregels valt; en een strook tussen twee panelen, waarvan het klikgebied over de randen van de
  panelen valt: een vinger krijgt daar de AA-ondergrens, een muis alleen de strook, omdat een breder
  gebied de inhoud en de scrollbalk van de panelen afdekt.
- **Een grid van 12 kolommen, met de maten van de huisstijl.** Op een desktop een buitenmarge
  van één lint en een goot van een halve lint; op een tablet beide een halve lint; op een
  telefoon een marge van 20 px, vier kolommen en een goot van 12 px (de stap van de schaal het
  dichtst bij de 10 px van de huisstijl). Een item neemt op een telefoon alle vier de kolommen,
  tenzij `span-mobile` er minder noemt, zoals een postcode en een huisnummer naast elkaar; de
  kerncijfers staan er vanzelf twee naast elkaar. In de oude huisstijl stapelt een telefoon in
  één kolom. De balken boven de pagina springen even ver
  in als de inhoud, zodat tegels uitlijnen met de tekst erboven.
- **De inhoud heeft een maximale breedte**, midden in de ruimte die het menu overlaat. Wat de
  pagina indeelt — de kleur van een balk, de lijn boven het vraagvak van het gesprek — loopt tot
  de randen; alleen wat erin staat, houdt zich aan die breedte.
- **De inhoud is hoogstens 1280 px breed**, zoals de huisstijl, behalve op een pagina met cijfers
  (1600 px, zie [Pagina's met cijfers](#paginas-met-cijfers)); een host die anders wil, zet
  `--lintje-content-width`.
- **De hoeken zijn klein, in de nieuwe huisstijl, en alleen op wat je bedient.** De huisstijl
  tekent online knoppen en velden met vier kleine afgeronde hoeken, en zo tekent Lintje onder
  `data-style-version="new"` elke knop (ook de icoonknop, de segmenten en de schakelgroep in de
  balk), elk invoervak, het vinkje, de chips en het handvat van een schuifregelaar
  (`--radius-control`, 4 px). Ook een kaart die als geheel een link is, bedien je: ze is één grote
  knop, met de hoek en de lijn van de tweede knop. Elk ander omkaderd blok (een
  kaart met eigen knoppen, een tegel, een kerncijfer, een dialoog, een melding) blijft recht
  (`--radius`, 0), zoals de huisstijl een melding en een venster tekent. In de eerdere huisstijl staan beide op 0. De
  ene uitzondering is het label op een foto in een fotowand: het is geen bedieningselement, maar
  een etiket zo klein als een chip, en draagt dezelfde kleine hoek. Nooit groter dan de kleine
  hoek. Rond is alleen wat een cirkel ís: een stip, een radio, een schakelaar, een avatar, een
  teller, de laadring; een teller die je bedient, zoals die op een knoop van de graaf, is een knop
  en draagt de kleine hoek. Knoppen die als één groep tegen elkaar staan (de segmenten, de
  zoomknoppen, vorige en volgende) ronden alleen hun buitenhoeken af. Een gevuld deel tegen de rand
  van een afgerond kader (de werkbalk van de teksteditor, de stapknoppen van het getalveld, de
  toevoeging en de knop van een veld) volgt de hoek binnen die rand, anders tekent het de ronde
  hoek recht. Een veld met een knop aan zijn eind is één kader: recht waar veld en knop elkaar
  raken, rond alleen aan de buitenkant. Dat zet het veld zelf op zijn eigen knop (`attached`); een
  host heeft geen hoek om te zetten, dus geen knop wordt ronder dan de kleine hoek.
- **De ene afgeronde hoek loopt nooit van de pagina af.** De vormtaal van de huisstijl is een
  rechthoek met één afgeronde hoek: hoogstens drie per beeld, spaarzaam, nooit een vlak met een
  hoek in een vlak met een hoek, en nooit op een vlak dat van de pagina afloopt. De band aan de kop
  van de pagina (de hero, de paginakop bij een licht menu) en de voet lopen van rand tot rand, en
  zijn dus recht: dat ze de volle breedte nemen, weegt zwaarder dan de hoek. In de nieuwe
  huisstijl draagt een lade de hoek, een lint groot (`--radius-corner`, 48 px), aan de vrije kant
  bovenaan, een band die met `narrow` binnen de marges staat, rechtsboven, en zo ook het blok in
  de primaire kleur op de foto van een hero, en een fotowand op de foto rechtsboven, op een
  telefoon op de eerste foto, hoogstens een halve lint;
  `data-style-new-corner="square"` laat hem weg. Het label met de kleine hoek op een foto van de wand is
  geen tweede vlak met een hoek: het is een etiket, geen vorm. De andere uitzondering is het
  citaat in lopende tekst: als citaat-element heeft het zijn eigen hoek van 24 px
  (`--radius-quote`), de hoek van de huisstijl als aanhalingsteken.
- **Schaduwen geven diepte aan en verder niets**: een vastgeplakte balk, een popover, het menu
  over de pagina. Alleen de gedefinieerde `--shadow-*`.

**Er is één dichtheid.** De huisstijl heeft geen compacte weergave; een pagina die meer op het
scherm nodig heeft, kiest wat ze toont, niet kleinere maten. Een kleinere vorm van één element
heet naar zijn soort: een bedieningselement kiest zijn maat met `size` (`regular` of `compact`),
een blok wordt kleiner met de boolean `compact` (kaart, kaartlijst, lege toestand, audiospeler,
voet). Een avatar heeft een schaal (`small`, `medium`, `large`), geen dichtheid.

## Navigatie en shell

Eén shell rond elke pagina, die van een dashboard en die van een applicatie evengoed, in twee
indelingen, naar keuze van de host:

- **Links**: het menu naast de pagina, vastgezet of als rail die over de inhoud uitklapt. Onder
  1440 px is het altijd de rail.
- **Boven**: de header van de Rijkshuisstijl — de logobalk met het hele logo, en daaronder een
  navigatiebalk waarvan de groepen een submenu openen. De logobalk scrolt weg met de pagina; de
  balk eronder blijft bovenaan staan.

Besluiten die voor beide gelden:

- **Het menu is gevuld in de themakleur, of licht; de huisstijl kiest, of de host.** Gevuld is
  de eerdere huisstijl: de rail en de navigatiebalk in de primaire kleur, met witte tekst. Licht
  is de nieuwe, en een host kiest zelf met `nav-tone` op de shell. Licht is
  de navigatiebalk zoals de huisstijl hem tekent en de side navigation van Mijn Omgeving: het
  oppervlak met een lijn eronder of ernaast, de woorden in de tekstkleur van het accent, een
  rij onder de aanwijzer gevuld in de primaire kleur met wit erop, de pagina van de lezer in de
  waas met de accentlijn als rand en vet, en in de balk onderstreept. Het is een tweede set
  waarden voor dezelfde menutokens, dus de rail, de balk en de mobiele header veranderen verder
  niet; de kop van de rail met het lint verandert in geen van beide. In donker is de lichte toon
  het spiegelbeeld van licht: de balk en de rail op het oppervlak, zoals de logobalk, een stap
  onder de pagina. Bij een licht menu verhuist de kleur naar de paginakop:
  `lintje-page-header` en `lintje-hero` in een slot van de shell worden dan vanzelf de band in
  de primaire kleur, recht van rand tot rand, en elke knop erop tekent zichzelf in zijn omgekeerde vorm; een
  host kiest daar niets voor, en een hero die de waas wil houden, zegt `tone="wash"`.
- **De navigatiebalk is één rij.** Als de items niet passen, gemeten en niet per breakpoint,
  maken ze plaats voor één item, "Menu", waarvan het paneel het hele menu bevat. Een groep opent
  bij hover; op een aanraakscherm opent een tik een groep en sluit een tweede tik hem. Een groep
  die een tik opende, sluit niet doordat de muis de balk verlaat; een groep die onder de muis
  openging wel. "Menu" opent en sluit met een klik en leest "Sluiten" zolang het open is. "Menu"
  draagt geen actief-markering: de pagina van de lezer zit er bijna altijd in.
- **De bovenbalk van de indeling Links houdt zijn gereedschap ook op één rij.** Zoeken,
  "Weergave" en "Delen" zijn knoppen met hun woord — zoeken met zijn toets, `/` — totdat zij en
  de naam niet passen, gemeten; dan zijn het de kale iconen van de navigatiebalk.
- **Onder 768 px draagt de header dezelfde iconen**, en zoeken, "Weergave" en "Delen" openen van
  onderen als sheets met de kop van de filtersheet — hun naam en een sluitknop — en zijn modaal
  zoals die. Als het gereedschap van de header
  niet past, gemeten, toont "Menu" alleen zijn glyph; zijn woord blijft zijn naam.
- **Het lint is de eenheid.** De logobalk en het logo zijn afgeleid van `--w-ribbon`, en groeien
  dus samen mee met de tekstgrootte van de lezer. Het logo in het menu en in de mobiele header
  houdt de vaste maat van zijn balk.
- **Het embleem is het eigen bestand van het thema**, door de host genoemd en getekend zoals het
  bestand tekent. Zonder het bestand is een lege plek beter dan een gok. Eén uitzondering, die van
  de huisstijl zelf: in donker neemt een lintblauw lint de lichtere tint van de Rijkshuisstijl,
  alleen in het logo.
- **Niets anders staat in de logobalk**, met één uitzondering: de omgeving, buiten productie.
- **De omgeving wordt getoond in het accent van het thema**, niet in een statuskleur: het is geen
  waarschuwing.
- **Het menu naast de pagina tekent zijn eigen scrollbalk.** De balk van de browser is een
  vreemd licht vlak op het menu, en een gestileerde neemt breedte, zodat de vulling van de rijen
  de rand van het menu niet meer haalt. Een smalle duim over de rechterrand volgt de scrollpositie
  en is te slepen; hij verschijnt zacht als de aanwijzer op het menu staat, en meteen als de focus
  in de lijst staat. Een schermlezer hoort hem niet: toetsen en het wiel scrollen de lijst zoals
  altijd.
- **Elke ingang van het zijmenu heeft een icoon.** De ingeklapte rail toont alleen iconen, dus
  een ingang zonder icoon is daar een lege rij. De rail tekent geen vervanger, en de shell
  waarschuwt in de console als er een ontbreekt.
- **Onder 768 px is er geen rail**, in beide indelingen hetzelfde: de logobalk scrolt met de
  pagina weg, en eronder blijft een balk van de hoogte van de bovenbalk plakken. Links de naam,
  en zodra de paginakop uit beeld is de titel van de pagina met de naam klein eronder; een
  pagina dieper (`back`) draagt Terug ervoor. Rechts zoeken, de bel, de avatar en de knop Menu.
  Het menu opent als blad van onderen, zoals elk blad op een telefoon: zo hoog als wat het
  draagt, met de naam en een sluitknop bovenin en een sluier erboven. Is het langer dan het
  scherm, dan reikt het tot bovenaan en scrolt het onder zijn vaste kop. Van kort naar lang: de
  omgeving als band, Weergave, Delen en het `end`-slot, dan de pagina's en de groepen, onderaan
  feedback en de versie. De balk is er altijd; onder de sluier is hij inert, de knop Menu blijft
  Menu en de focus gaat naar de sluitknop van het blad.
- **Tabs onderaan zijn een keuze van de host** (`mobile-tabs`): onder 768 px staan de losse pagina's
  dan als tabs onder de duim, ten hoogste vijf, met Menu als laatste. Het zijn dezelfde ingangen als
  de rail en de navigatiebalk, met dezelfde markering (de vulling en de lijn eronder, niet vet) en
  dezelfde badge, op de hoek van de glyph. Elk deel van de shell staat op één plek: wat `tab-parts`
  naar de tabs stuurt (standaard alleen Menu), staat niet ook in de balk. Het paneel van Menu opent
  boven de tabs en draagt alle pagina's, ook die een tab zijn, zodat het nooit leeg is; Menu is een
  knop en draagt nooit de markering. Wat uit een tab komt, laat de tabs zichtbaar: het blad komt van
  onderen, schuift achter de tabs door en stopt erop, zo hoog als zijn inhoud, met zijn naam en een
  sluitknop bovenin en een sluier over de pagina erboven. Een tik op een andere tab sluit het. Wat
  van elders komt (de bel of de avatar bovenaan, een filterblad, een dialoog), bedekt ze. Verder is
  elk blad op een telefoon hetzelfde: van onderen, zo hoog als zijn inhoud en nooit hoger dan
  `--h-sheet`, met een strook sluier erboven, zijn naam en een sluitknop bovenin, en bij sluiten
  zakt het weer weg. Zoeken is de ene uitzondering op die hoogte: zijn blad is altijd `--h-sheet`
  hoog, zodat het veld boven het toetsenbord op zijn plek blijft terwijl de resultaten bij elke
  letter veranderen. Wordt het scherm 768 px of breder, dan sluit elk blad, ook dat van zoeken.
  Knoppen onderin een blad staan onder elkaar over de hele breedte, de hoofdactie bovenaan, zoals in
  een dialoog en een lade. Die vorm staat op één plek (`components/shared/sheet.css`); een nieuw
  blad gebruikt hem en tekent geen eigen. Een blad van de host dat uit een tab komt (`action`), zet
  zijn onderkant op `--lintje-shell-bottom`. Zolang het toetsenbord open is, wijken de tabs. Een
  ingang met `action` opent iets van de host in plaats van een pagina.
- **Een teller bij een ingang neemt de vorm van zijn vlak.** Op het paginavlak (het submenu van
  de navigatiebalk, de sub-nav) is het de tellerbadge. Op de vulling van het menu (de rail, het
  telefoonmenu, de tabs) is het de pil in de kleuren van het menu, ook als die vulling in de
  lichte toon wit is.
- **De gebruiker heeft in elke indeling hetzelfde menu**: naam en rol met "Afmelden" als icoon
  ernaast, de rijen van de host en de versie. De avatar in de balk opent het naar beneden, de voet
  van het zijmenu naar boven, en op een telefoon opent het als blad van onderen, over de tabs
  heen. Met de pijltjes komt
  "Afmelden" na de rijen. Zolang het open is, blijft de rail uitgeklapt. De versie staat op één
  plek: met een gebruiker in diens menu, anders onderaan het menu, en overal als "Versie 2.4.1"
  in de gewone letter.
- **De shell bevat de pagina.** Zijn inhoud houdt zich aan de breedte en padding van de pagina;
  wat van rand tot rand loopt — een hero, de filterbalk, een gesprek — staat erboven.
- **De instellingen van de lezer zijn van de host**: modus, thema, waar het menu staat. De shell
  toont ze en vraagt om een wijziging; hij bewaart er geen en leest geen URL.
- **De voet is die van de huisstijl**: op de vulling van het menu, de regel die zegt wat de site
  is cursief in het gewone gewicht, kolommen met een vette kop en links met een chevron ervoor,
  en onder een lijn de vaste links. Een formulier of een taakpagina krijgt de compacte voet
  (`compact`): de regel en de vaste links op één rij, zonder kolommen, op het subtiele
  oppervlak (in de nieuwe huisstijl op de waas van de primaire kleur). De regel is 32 px en de
  koppen 20 px, een stap onder de maten van de huisstijl: de voet van een applicatie vraagt
  minder ruimte dan die van een site. Een site met lange pagina's om te lezen sluit de onderste rij
  af met "Naar boven" (`back-to-top`): een pijl omhoog en het woord, rechts, zodat Tab daarna
  weer bovenaan begint.
- **De taalkeuze staat aan het eind van de balk** (`lintje-language-nav`, in het slot `end`):
  een knop met de huidige taal en een pijltje, de talen in een lijst eronder met de taal van de
  pagina gevuld in de primaire kleur, elke taal in haar eigen `lang`. Een taal met een `href` is
  een link, zodat een pagina per taal zonder script werkt.
- **De logobalk en de mobiele header blijven onder de statusbalk van een telefoon**
  (`env(safe-area-inset-top)`): het lint begint onder de notch, zoals de huisstijl vraagt.
- **Een skiplink naar de inhoud is de eerste tabstop.**
- **Elk deel van de shell staat in een gebied.** Logobalk, menubalk, naam en slot `end` vormen
  samen de ene `banner`, met de skiplink erin; in de indeling opzij staat de skiplink vooraan in
  het menu, zodat hij de eerste tabstop blijft.
- **De naam van de shell staat in een balk op één regel**, afgekapt met een beletselteken voordat
  hij de items eruit duwt.
- **Een website geeft haar naam een eigen balk** (`name-bar`, alleen in de indeling Boven): tussen
  de logobalk en het menu, in de primaire kleur, van rand tot rand en recht, met de naam groot en het
  zoekveld open ernaast. Wie op een website komt, zoekt vaker dan hij bladert; een applicatie, waar
  de lezer het menu kent, houdt de naam klein in de menubalk en zoeken achter een icoon. De balk
  scrolt weg met de logobalk, alleen het menu blijft staan. Hij is de ene band van de pagina: het menu
  eronder is licht, en de paginakop en een hero krijgen daar de primaire kleur niet vanzelf. Op een
  telefoon is er één balk onder het logo, in dezelfde kleur, en is zoeken weer een icoon.
- **Een startpagina mag openen met een hero** (`lintje-hero`): één band in de waas van de
  primaire kleur, zodat band en menu nooit samenvloeien. Eén per pagina, en nooit op een
  werkpagina dieper in. Zijn afbeelding ondersteunt de titel; ze is nooit een tweede weg verder en
  zegt nooit iets wat nergens anders staat.
- **Een hero mag een foto achter de tekst hebben**, zoals de titeldia van een presentatie en de
  startpagina van een rijkssite: de foto vult de band, en de tekst staat in een blok linksonder
  erop — wit, of in de primaire kleur — nooit op de foto zelf. De ene hoek staat op één vlak: met
  `narrow` op de foto, anders op het blok in de primaire kleur, dat binnen de marges staat. Op
  een telefoon staat de foto boven het blok, allebei over de volle breedte en het blok recht.
  Zonder titel houdt het blok een korte linklijst met een eigen kop: het is dan smal en staat los op
  de foto, halverwege de hoogte.
- **De paginakop mag een band in de primaire kleur zijn** (`lintje-hero tone="primary"`), zoals
  de huisstijl hem op de sites van de Marechaussee en het RIVM tekent: kruimelpad, titel en
  inleiding in wit op de primaire kleur, van rand tot rand en recht. Met `narrow` staat de band
  binnen de marges, in de kolom van de inhoud, en draagt hij in de nieuwe huisstijl de ene hoek
  rechtsboven (`--radius-corner`, op een telefoon een halve lint); dat kan alleen een band die
  minstens drie keer zo hoog is als de hoek. Waar wit op een lichte primaire kleur geen 4,5:1 haalt
  (het oranje van Defensie), is de tekst bijna-zwart, zoals het omgevingslabel beslist. Dan is dat de ene band
  van de pagina: niet naast een hero in de waas, en klein naast een gevulde rail, anders vechten
  twee vlakken om de kleur.
- **Tabs komen in twee vormen.** Een rij boven de inhoud, de gekozen tab onderstreept; en grote
  tabs boven een omrand paneel, voor de paar modi waartussen een hele pagina wisselt: elk met een
  icoon en een hint, waarbij het eigen oppervlak van het paneel doorloopt in de gekozen, zonder
  lijn. Op een telefoon zet de grote tab zijn icoon boven zijn label; de hint blijft eronder
  staan, op elke breedte, en breekt af waar de ruimte op is.
- **De rij tabs boven de inhoud blijft één regel.** Hebben alle tabs een icoon, dan vallen in een
  rij die niet past eerst de namen weg, zoals bij een keuze met iconen: alleen de gekozen tab houdt
  de zijne, een aantal blijft staan. Een icoon is een keuze van de applicatie, voor alle tabs of
  voor geen. Wat dan nog niet past, gaat naar "Meer", direct achter de laatste tab, zoals de acties
  van de paginakop; de laatste tab gaat als eerste, de eerste nooit. Kiezen verandert niet welke
  tabs er in de rij staan. Staat de gekozen tab in het menu, dan houdt "Meer" zijn naam en krijgt
  hij de lijn, is de tab in het menu gemarkeerd en staat zijn naam boven de inhoud. Op een
  telefoon is er geen "Meer" en valt er geen naam weg, want een vinger heeft geen tooltip: daar
  veegt de lezer de rij opzij, en een schaduw zegt aan welke kant er meer is. Pijlen aan de randen
  zijn er niet.
- **Een submenu is de side navigation van de huisstijl** (`lintje-sub-nav`): links in de
  linkkleur zonder rand, de pagina van de lezer vet op de waas van de primaire kleur, een rij
  onder de aanwijzer gevuld in de primaire kleur met wit erop, groepen gescheiden door ruimte,
  nooit door een lijn.
- **"Op deze pagina" is het submenu, geen eigen element**: dezelfde rijen, met ankers naar de
  koppen van een lange pagina, en met `expanded`, zodat elk niveau er staat en de lijst niet
  verspringt terwijl ze gelezen wordt. De host vult de ankers, volgt het scrollen en zet de
  sectie in beeld als `active`, en plaatst de lijst: vanaf 1024 px plakt ze naast de tekst,
  onder de balk van de shell, en smaller staat ze erboven
  ([Een inhoudsopgave op de pagina](guides/page-contents.md)).

**Modus heeft drie instellingen**: systeem, licht, donker. Systeem is de standaard en volgt
`prefers-color-scheme` live; hoe de host hem herleidt, staat in
[Tokens, thema's, modus en het embleem](guides/theming.md#modus).

## Basis, bouwsteen, samengesteld

Alles in Lintje staat in één van drie lagen. Een laag gebruikt alleen wat in haar eigen laag of
eronder staat.

| Laag | Wat het is | Waar |
|---|---|---|
| **Basis** | Wat geen tag is: de tokens met hun eigen drie lagen (zie [Kleur](#kleur)), de lettertypen, de iconen, en gedrag zonder eigen uiterlijk, zoals focus, plaatsen, sneltoetsen en opmaak | `tokens/`, `icons/`, `core/` en de `shared/`-mappen |
| **Bouwsteen** | Eén bedieningselement, één waarde, één stuk inhoud of één kader | elke tag die niet samengesteld is |
| **Samengesteld** | Ordent een verzameling van de host — rijen, reeksen, berichten, velden, de delen van een pagina — uit bouwstenen | `composite` in `src/categories.json` |

- **De toets is van buiten.** Zet je hem als één ding ergens in, dan is hij een bouwsteen, hoe hij
  van binnen ook getekend is: een multiselect tekent checkboxen en is één veld, een tegel houdt
  elke inhoud vast en is één kader. Ordent hij zelf een verzameling, dan is hij samengesteld.
- **Een bouwsteen bereikt nooit iets samengestelds**, ook niet via een bestand in diens map. Een
  samengestelde tag mag een andere bevatten: een antwoord in het gesprek toont een grafiek.
- **Een tag gebruikt een andere via zijn tag, zijn module of zijn stylesheet.** Een hulpbestand
  dat meer tags nodig hebben, staat in een `shared/`-map, nooit in de map van één van hen.
- **Een onderdeel heeft de laag van zijn ouder**: `repeater-row` die van `repeater`, `filter-zone`
  die van `filter-bar`.
- **De laag is een label, de categorie de indeling.** Je zoekt een tag op wat hij doet, dus een
  veld staat bij de velden, welke laag het ook is. De stijlgids toont bij elke tag zijn laag,
  waaruit hij bestaat en waarin hij gebruikt wordt.
- **Een view is een rol, geen laag.** Een melding en een notitie zijn bouwstenen en toch een view
  die een host met `data` vult.

## Elementen

Hoe elk element eruitziet en zich gedraagt, staat in zijn eigen bestanden en in de styleguide.
De besluiten hieronder gelden voor alle elementen.

### Bedieningselementen en formulieren

- **Elk bedieningselement kent dezelfde toestanden, op dezelfde manier getekend.** Een fout is
  de melding boven het bedieningselement, gekoppeld aan dat element, zoals de huisstijl het veld
  opbouwt: label, toelichting, foutregel, dan het veld. In een rij staan de vakken van de velden
  op één lijn: een toelichting boven het ene veld tilt zijn label, niet de vakken ernaast. Een
  keuzelijst vult haar kolom zoals een tekstveld, tot `--w-field`. Het hele veld krijgt een balk links in de
  foutkleur (2 px, fijner dan de balk van een statusblok), en een invoervak een rand van 1 px in
  de foutkleur met de fouttint als vulling, zoals de huisstijl het tekent; in de eerdere huisstijl
  een zwaardere rand van 2 px zonder balk. Een veld met een eigen breedte (tijd, keuzelijst,
  meerkeuze, schuif) houdt de ruimte voor de balk en zijn inspringing ook in rust vrij: een fout
  verandert zijn breedte niet, verschuift niets ernaast en laat de getypte waarde leesbaar. Een
  veld dat zijn kolom vult, staat ze af van zijn ruimte. In een rij krimpt een veld met een eigen
  breedte niet onder die breedte, want zijn inhoud moet erin passen: wat overblijft, gaat naar het
  veld dat zijn kolom vult. Past de rij niet, dan breekt ze af naar de volgende regel en steekt
  niets uit; dat doet de rij, want die is van de host. Onder 768 px krimpt zo'n veld mee met zijn
  ruimte; gestapeld en als rij van een instelling vult het die. Uitgeschakeld is bij elk veld hetzelfde: het subtiele
  oppervlak, gedempte tekst, de sterke smalle rand, een cursor die weigert en volle dekking; het
  wint van de rand en de vulling van een fout, en de melding blijft staan. De link terug naar de
  standaard is dan gedempte tekst zonder streep. Een keuze die na het antwoord vergrendeld is,
  houdt het gekozene leesbaar en maakt de rest grijs. Een uitgeschakelde knop blijft focusbaar
  (`aria-disabled`); een uitgeschakeld veld valt uit de tabvolgorde. Een optie die uit is, staat
  er net zo bij als de hele groep die uit is, met ook haar omschrijving in gedempte tekst; een
  waarde die haar noemt, telt als geen waarde.
- **De toelichting en de foutregel van een keuze springen in tot de tekst van haar label**, bij
  een vinkje, een schakelaar en een optie in een groep, zodat ze niet lijken op de kop van de
  optie eronder; bij een losse keuze staan ze onder haar label, want die heeft geen label erboven.
  Onder het label van een veld staan ze tegen de rand, net als in een rij van een instelling,
  waar de labeltekst zelf links staat.
- **Een waarde die afwijkt van haar standaard** draagt op elk bedieningselement twee markeringen:
  het label in de accentkleur en een oranje stip. Geen extra rand, geen gekleurd oppervlak, geen
  vette waarde.
- **Het vinkje en de radio hebben een rand van 1 px in de accentlijn**, zoals de huisstijl ze in
  lintblauw tekent; het label van een veld staat vet op de bodygrootte, ook in de filterbalk en
  het filterblad, en het kruimelpad ook.
- **Elk veld dat een lijst opent, draagt het pijlvak van de huisstijl** — de select, de combobox
  en de meerkeuze: aan het eind van het veld, binnen zijn rand, een vak in de primaire kleur met
  het witte teken; uitgeschakeld grijs, zoals het veld. In de eerdere huisstijl is het een
  pijltje in de tekstkleur. De meerkeuze toont het in elke vorm, met chips, met de plaatshouder
  en als samenvatting. Alleen de bronkeuze in het vraagvak heeft het rustige pijltje van een
  secundaire knop: ze staat tussen knoppen, en daar is verzenden het enige gevulde vlak.
- **Een veld legt vast als de lezer het verlaat of op Enter drukt.** Enter verstuurt daarna het
  formulier eromheen, ook in een datum- of tijdveld. Weigert het veld wat getypt is — een dag die
  niet bestaat, een getal, dag of tijd buiten `min` en `max` — dan zegt het waarom op de plek van
  de hint en legt het niets vast. Zolang die tekst er staat, houdt het veld het formulier tegen,
  met Enter en met de verzendknop: een gewoon formulier zet de focus erop met die melding, zoals
  bij een leeg verplicht veld, en `lintje-form` zet de focus erop en noemt het vanaf
  twee fouten ook in de foutsamenvatting. De tekst verbeteren of wissen geeft het formulier vrij; een `error` van de host
  houdt niets tegen. Verlaat de lezer het veld met een druk van muis of vinger, dan verschijnt of
  verdwijnt de melding pas na het loslaten, zodat wat hij indrukt niet onder hem wegschuift.
- **Een leeg verplicht veld houdt het formulier tegen, met de woorden van Lintje.** In een gewoon
  formulier en in `lintje-form`, met Enter, de verzendknop en `submit()`, in elke soort veld:
  `lintje-form` stuurt dan geen `lintje-submit`, zet de melding bij het veld (vanaf twee
  fouten ook in de foutsamenvatting) en de focus op het eerste lege veld, zoals bij geweigerde tekst. De melding is
  nooit de tekst van de browser maar die van Lintje, per soort: "Vul dit veld in." bij tekst,
  "Kies een optie." bij een keuze uit opties, "Vink dit aan." bij een vinkje. Een
  host zet per veld een eigen tekst met `required-message`; een regel van de host in `errors` voor
  dat veld gaat voor. `soft-required` en het eigen antwoord van een keuzegroep zeggen alleen
  `aria-required` en houden niets tegen. De melding gaat weg zodra het veld gevuld is, na het
  loslaten van een druk, net als bij geweigerde tekst.
- **Een vaste toevoeging aan een veld staat in een eigen vak** (een valutateken, een domein, een
  eenheid, een vast voorvoegsel): het gedempte oppervlak met een lichte lijn naar de invoer, zodat
  wat vaststaat apart staat van wat de lezer typt. Ze hoort nooit bij de waarde en beschrijft het
  veld voor een schermlezer. Eén knop in een veld is een secundaire knop aan het eind, zoals
  Tonen bij een wachtwoord; hij legt eerst vast wat getypt is, zoals Enter.
- **Een schakelaar is alleen voor direct effect**, nooit in een formulier. Hij stuurt geen
  formulierwaarde en `required` doet niets; de ontwikkelversie waarschuwt. Uit is zijn baan
  gevuld in het grijs van de veldrand, niet bleek met een ring: de vulling alleen haalt 3:1. Aan
  is het bolletje de inhoud op de primaire vulling, zodat zijn plaats ook in donker 3:1 haalt.
- **Een instelling is een rij**: de naam in normaal gewicht en de uitleg eronder links, het
  bedieningselement rechts (`layout="row"`); de kop van de sectie erboven is de vette. De rij
  leest haar eigen breedte, dus ze stapelt op een telefoon en in een lade evengoed. Een instelling
  die afwijkt van haar standaard, is gemarkeerd en biedt haar weg terug ("Terugzetten naar …").
- **Een gekozen optie is rustig, niet gevuld.** In een rij opties neemt de gekozen de waas van de
  primaire kleur, een rand in de accentlijn en vette tekst; het gevulde oppervlak blijft voor de
  ene primaire actie, zodat een formulier nooit meerdere gevulde blokken boven zijn knop toont.
  Het vet verschuift niets: een optie, een tab, een paginanummer, een rij in het submenu, een
  rij in een boom en een woord in een rij woorden houden de breedte van hun vette label vrij, zodat de rij bij elke keuze even breed blijft. Een rij die breder is dan haar ruimte, staat als
  kolom, elke optie een rij over de volle breedte; ze loopt nooit uit beeld. Een woord in een rij
  woorden (`variant="tags"`) is gekozen zonder waas: een zwaardere rand in de accentlijn en het woord
  vet in de tekstkleur van het accent. Een gekozen rij met een vinkje of een radio blijft in
  normaal gewicht: het teken draagt de keuze.
- **Een aantal bij een keuze is de tellerbadge achter het label**, in een tab en in een segment
  evengoed; nooit een getal in de tekst van het label. Een aantal dat nog laadt (`null`) houdt de
  badge leeg op haar plek, zodat herladen niets laat verspringen; zonder aantal is er geen badge.
  In een rij met een vinkje, een radio of een schakelaar, en in een woord van een rij woorden, is
  het een gedempt getal aan het eind, in tabelcijfers; daar tekent `null` geen getal, nooit een
  nul. Een keuze waar niets bij overblijft, blijft kiesbaar en dempt haar label: ze verdwijnt niet
  en schakelt niet uit, zodat de lijst niet verspringt en de lezer ziet wat er niet is.
- **Een tweede regel bij een keuze staat onder elke optie**, niet alleen onder de gekozen: wie
  kiest, ziet van elke optie wat ze is. Een stand in die regel is een stip met haar woord. Het
  kader is dan een regel hoger; in een filterbalk valt de regel weg, zodat de balk één hoogte
  houdt.
- **Een icoon bij een keuze staat voor het label.** Heeft elke optie een icoon, dan laat een rij
  die niet past eerst haar labels weg, en pas daarna staat ze als kolom; een pagina mag ook op
  elke breedte alleen de iconen tonen. Zonder label is het label de tooltip en de naam voor een
  schermlezer, zoals bij de icoonknop.
- **De naam van een knop met alleen een icoon staat in de tooltip van Lintje**, nooit in de
  `title` van de browser. Hij verschijnt na een korte pauze onder de aanwijzer en meteen bij
  focus met het toetsenbord, in de huisstijl getekend, zodat ook wie met het toetsenbord werkt
  ziet wat de knop doet. Een afgekapte tekst houdt de `title`: die toont alleen de hele tekst.
  Staat de laag open die de knop opent (een menu, een toelichting, een paneel), dan zwijgt de
  tooltip, zodat één Escape die laag sluit.
- **Chips op één regel staan er heel, zoveel als er passen; de rest telt "+n".** In de filterkolom
  is "+n" een knop die de rest als lijst opent. In de meerkeuze opent het veld zelf de lijst, dus
  noemt daar de tooltip van Lintje de rest: boven "+n" onder de aanwijzer, en onder het veld bij
  focus met het toetsenbord, zodat het label leesbaar blijft. Er staat altijd minstens één chip in
  het veld; alleen die ene kort af als hij te breed is.
- **Een opname die nu loopt, is de live-badge**: de foutvulling met een stip voor het woord, het
  enige rood dat geen fout is.
- **Wat op het punt staat te gebeuren, is een rij vakken** (`lintje-cells`): één vak per
  instelling, wat gewijzigd is met "Aangepast" en de weg terug, een probleem met de glyph van zijn
  toon, zijn woorden en de actie die het oplost.
- **Een knop heeft de drie gewichten van de huisstijl.** Primair is gevuld, voor de ene hoofdactie;
  secundair is omlijnd in de primaire kleur, met onder de aanwijzer de waas; tertiair is alleen het
  woord in de primaire kleur, zonder kader, voor de derde actie in een rij (annuleren, wissen, de
  weg terug) en het gereedschap in een balk. Annuleren weegt naar wat het venster vraagt: een
  dialoog stelt een vraag met twee antwoorden, dus daar is Annuleren secundair naast de hoofdknop;
  in een formulier of een lade is het de weg terug, en tertiair. Een platte icoonknop, ook de pijl
  bij een dag of een maand, is de tertiaire knop zonder woord en heeft dezelfde kleur, behalve in
  een balk waarvan al het gereedschap de tekstkleur heeft. Ingedrukt is elke knop een stap
  voorbij zijn hover. Op een themavulling (de band van een hero of van een paginakop) tekent elke
  knop zichzelf vanzelf omgekeerd, via de overervende `--lintje-button-*`-hooks die het vlak zet:
  primair wit met het woord in de primaire kleur, secundair wit omlijnd, tertiair een wit woord.
  Buiten zo'n vlak kiest een host die vorm zelf met `inverse` en `inverse-secondary`.
- **De menuknop en de kopieerknop spreken de woorden van de knop.** `variant` zegt alleen hoe hij
  eruitziet, in elke vorm: primair gevuld, secundair omlijnd, tertiair zonder lijn; bij de menuknop
  ook de drie puntjes. `icon-only` laat de tekst weg. Bij de menuknop is het label dan de naam en
  het icoon `leading-icon`, anders de drie puntjes; de kopieerknop heet "Kopiëren" en toont het
  kopieericoon. `size` is de maat van de knop: `regular` is zo hoog als de knoppen ernaast,
  `compact` zet het element dat hem tekent in een tabelrij, een lijst of een werkbalk tussen
  icoonknoppen. De knop raadt nooit zelf waar hij staat. Tertiair heeft in beide huisstijlen geen
  lijn, ook uitgeschakeld, zodat het woord in beide hetzelfde betekent.
- **Een gesplitste knop is één knop: de menuknop met `split`**, nooit een eigen samenstelling van
  twee knoppen. De eigen helft doet de gewone actie, het pijltje opent de andere wegen ernaartoe:
  een menu met `items`, of zonder `items` de eigen inhoud als paneel, voor keuzes die geen actie
  zijn (hoe een bericht verstuurd wordt). Zo draagt hetzelfde element de export van de transcriptie
  en de verzendknop van het gesprek, met één bezige toestand en één manier van focus; een eigen
  tag zou de menuknop als tweede gesplitste knop laten staan. Alleen de buitenhoeken zijn rond, en
  tussen de helften staat een lijn in de inkt van het pijltje, niet een kier: een kier toont wat
  erachter ligt en leest alleen op een band als lijn. Met `action-disabled` is alleen de eigen
  helft uit, zodat een bericht dat nog niet weg kan zijn opties houdt; met `icon-only` is ze op
  een telefoon alleen haar icoon.
- **Een uitgeschakelde knop zegt waarom**: `reason` wordt met de knop voorgelezen; de host zegt
  het ook op de pagina.
- **Acties die niet op één regel passen, klappen in** naar één menu "Meer", vóór de acties die
  blijven staan; de laatste knop, de primaire, blijft altijd in het zicht. Gemeten, niet per
  breekpunt, zoals de navigatiebalk. De volgorde van de host is de prioriteit: de eerste knop gaat
  als eerste het menu in. Een menu met één rij bestaat niet: als één knop weg zou moeten, gaan er
  twee, en naast de primaire klapt een enkele knop nooit in. Dit is de algemene vorm van "Eén
  actie in het zicht, de rest in het menu" van de werklijst; de paginakop doet het, en de tabs
  doen het met hun laatste tabs.
- **Een naam wordt hernoemd waar hij staat.** De titel van een pagina toont een potlood als ernaar
  gewezen wordt of als hij focus heeft; een rij in een lijst verandert in haar veld met opslaan en
  annuleren. Geen dialoog voor één naam.
- **Opties die elk een regel nodig hebben, zijn kaarten** (`variant="cards"`): naast elkaar, de
  gekozen rustig zoals in de gesegmenteerde keuze.
- **Vinden is iets anders dan zoeken** (`lintje-find`). Zoeken stuurt een vraag weg en de host
  toont iets anders (`lintje-text-input type="search"`, `lintje-app-search`); vinden markeert een
  woord in wat al op het scherm staat en gaat langs de treffers, zonder iets weg te filteren. Wie
  alleen de treffers wil zien, kiest dat apart. De teller en vorige, volgende en wissen staan in
  het vak zelf, zodat typen niets eromheen laat verschuiven of groeien.
- **Een zoekveld dat niets vindt, zegt "Geen resultaten voor “…”"**, met wat de lezer typte, als
  gewone tekst links in de lijst, zoals de teller "3 resultaten" het zegt: in de combobox, de
  meerkeuze, app-zoeken en de lange lijst van de filterkolom. Een lijst zonder opties zegt "Geen
  waarden om te kiezen." Vinden telt treffers en zegt "Geen treffers".
- **Een log volgt tot de lezer omhoog scrolt** (`lintje-log-viewer`): alleen omhoog scrollen
  stopt het volgen en alleen weer onderaan komen hervat het. Een balk onder het venster zegt altijd
  wat het doet, en telt wat er onder bijkwam. Een snelle stroom is geen live-regio: een eigen
  statusregio vat hoogstens eens per vijf seconden samen. Een regel zonder niveau krijgt er geen;
  het element raadt nooit. Leegmaken is alleen het venster, nooit de bron. Zijn filterrij leest
  haar eigen breedte: eerst klapt het niveau in tot een keuzelijst, pas daarna worden de drie
  knoppen één menu en opent zoeken met een knop op een eigen regel. De regels staan op het
  oppervlak, zodat de regel onder de aanwijzer en de gekozen regel hun vulling tonen. In een smal
  log staat de tijd in de kantlijn, zonder milliseconden, met het bericht ernaast en het pijltje
  voor de details in het midden van de regel. "Info" staat er dan niet bij: bijna elke regel is het,
  en een schermlezer leest het wel voor.
- **Een paar keuzes die allemaal in beeld blijven, zijn een groep vinkjes**
  (`lintje-checkbox-group`): één label, één hint en één foutregel voor de groep, zoals de
  radiogroep. Een lange lijst om in te zoeken is de multiselect; in de filterkolom een zoekveld
  boven de groep. Een optie met opties eronder (`children`) is een ouder: de kinderen staan
  ingesprongen onder haar, zonder eigen pijltje, haar vinkje kiest of wist ze allemaal en toont het
  streepje zolang er maar enkele gekozen zijn; een ouder is zelf nooit een waarde. Korte woorden
  staan als rij woorden naast elkaar (`variant="tags"`), die doorloopt naar een volgende regel en
  nog steeds een groep vinkjes is.
- **Een eigen antwoord is een optie van de groep, met een veld eronder** (`other`): "Anders,
  namelijk" staat als laatste, en gekozen staat er een tekstveld onder, ingesprongen tot de lijn
  van de labels, zodat het leest als het vervolg van de keuze. Nooit een los veld van de host onder
  de groep. De tekst is een waarde naast de keuze (`<name>-other`) die blijft staan als de keuze
  weggaat, en de host controleert hem zoals elk veld. Gekozen houdt de optie de focus en is het veld
  de volgende Tab-stop; het veld zegt alleen met `aria-required` dat het ingevuld moet worden, zodat
  het geen formulier tegenhoudt. Een filter, een rij knoppen en kaarten hebben geen eigen antwoord.
- **Een tijd voor een afspraak is een optie in een dag** (`lintje-slot-picker`): de dagen naast
  elkaar, elke tijd een optie, de gekozen rustig zoals in een rij opties. Een optie die niet
  beschikbaar is, verdwijnt niet: ze blijft staan, uitgeschakeld, met het woord erbij ("Vol").
- **Een lade schuift van rechts in, of van links** (`side="left"`), in de nieuwe huisstijl met
  de ene hoek (`--radius-corner`) bovenaan aan de kant van de pagina, zoals de huisstijl een lade
  tekent; op een telefoon is ze schermvullend en zonder hoek, en staan haar knoppen onder elkaar
  over de hele breedte, het antwoord bovenaan, zoals in een dialoog. Haar voet is die van de
  dialoog: de knoppen in `actions`, een zin over het resultaat in `footer`. In de nieuwe
  huisstijl staan haar knoppen links, het antwoord eerst, zoals in een dialoog.
- **De sluier onder een dialoog, een venster en een lade is het koelgrijs van de huisstijl op
  80 %** (Cool Gray 900); in donker is hij zwart op 60 %, omdat het koelgrijs een donkere pagina
  blauw kleurt. Het venster staat erop met zijn eigen oppervlak en rand.
- **Wat over de pagina ligt, ligt in een vaste volgorde**, sluier en kader samen, van onder naar
  boven: het menu van de schil, een lade, het zoekpaneel of het meldingenblad, een groot venster,
  een dialoog, een popover of toggletip, een toast en een tooltip. Een vraag boven een open lade,
  zoekpaneel of meldingenblad ligt er dus helemaal boven.
  Wat onder de sluier ligt, krijgt geen klik; een popover, toggletip of tooltip in een venster
  staat erboven. Een toast blijft bereikbaar terwijl een venster open is: de aanwijzer raakt hem
  en Tab gaat van het venster naar de toast en terug. Reikt de voet van het venster tot waar de
  toast staat, dan staat de toast erboven en bedekt hij de knoppen nooit; anders blijft hij in
  zijn hoek.
- **Een dialoog met een formulier is smal** en zo hoog als zijn inhoud; de knoppen staan links in
  de voet, het antwoord eerst, zoals de huisstijl een dialoog tekent, en een zin over het
  resultaat erachter. De titel staat in de primaire kleur; het grote venster heeft geen lijnen
  tussen kop, inhoud en voet. Een groot venster is op een telefoon schermvullend, zonder rand en
  met de binnenruimte van een lade en een blad.
- **`busy` betekent op een dialoog en een lade hetzelfde**: niets vraagt om te sluiten, de laatste
  primaire of gevaarlijke knop is bezig en de andere knoppen zijn uitgeschakeld.
- **Een bezige knop houdt zijn breedte en zijn kleuren**; alleen de inhoud maakt plaats voor de
  ring.
- **Een focus op de tag zelf gaat naar zijn eerste bedieningselement**: `focus()` op een knop,
  menuknop, kopieerknop of datumstapper zet de focus op wat je bedient, zoals bij elk veld.
- **Een limiet waarschuwt en blokkeert nooit**: een geplakte tekst komt er heel in.
- **Het concept van een formulier is van de lezer zelf**: alleen in de browser bewaard als de host
  erom vraagt, en nooit in de URL.
- **Een formulier dat één keer verstuurt, zegt niets over opslaan**: een aanvraag of een afspraak
  op een publieke website bewaart niets tot hij verstuurd is, dus de actiebalk toont geen
  "Wijzigingen nog niet opgeslagen" (`hide-status`). Zijn knoppen blijven de stand volgen.
- **Eén fout staat alleen onder zijn veld**: de foutsamenvatting komt er pas bij vanaf twee
  fouten, bij een fout van het formulier zelf, of als geen veld in beeld de fout toont. Anders
  gaat de focus bij één fout naar dat veld; een
  samenvatting met één regel herhaalt alleen wat eronder al staat.
- **Een menurij kan een schakelaar zijn of één uit een keuze**: een schakelaar wordt gemarkeerd
  met een vinkje, één uit een keuze met het rondje van een radio, zoals in een formulier; houdt
  de rij vooraan een icoon, zoals de vormen van de kaart, dan staat de keuze als vinkje achteraan,
  en houden de andere rijen daar geen plek voor vrij;
  een kop boven rijen noemt hun groep en staat aan de rand van het menu, in de labelvorm: klein,
  vet en in kapitalen met spatiëring, zoals elke kop boven een groep rijen in de shell.
- **Een menu heeft hoogstens één laag submenu's**: een rij met eigen rijen (`items`) opent die
  naast het menu, links als rechts de ruimte ontbreekt, en is zelf nooit een actie. De aanwijzer
  opent haar na een korte rust en sluit haar pas na een langere op een andere rij, zodat de weg
  schuin ernaartoe haar niet sluit; een klik, een tik, Enter, spatie en Pijl rechts openen haar,
  Pijl links en Escape sluiten één laag en zetten de focus terug op de rij. Onder 768 px neemt het
  submenu de plaats van het menu in, met "Terug" erboven en de rij als kop, zoals het deelmenu
  zijn QR-code toont: naast elkaar past niet, en uitgeklapt eronder wordt het menu een lange lijst.
  Dit is voor acties; een pagina in een groep is navigatie en hoort in de navigatiebalk van de
  schil.
- **Een reeks hangt aan een rail**: vierkante tekens verbonden door een lijn, in de stepper, de
  tijdlijn en de stappen van de assistent evengoed. In de stepper is de lijn doorgetrokken
  tot de huidige stap en gestreept daarna, zodat de weg die nog te gaan is nooit op kleur alleen
  rust. Een stap kan eigen inhoud dragen, zonder vlak eromheen en zonder eigen kleur: in de kolom
  onder zijn kop, waar de rail langs doorloopt; in de rij en op een telefoon alleen die van de
  huidige stap, onder de rij of de balk. Op een telefoon staat onder het aantal een regel met het
  teken voor fout, "1 stap met fouten", als link naar de eerste afgeronde stap met fouten, zodat
  de telefoonvorm niets laat vallen.
- **Een tijdlijn is dezelfde rail, met de tijd erlangs**, en een logboek is een tijdlijn: wie
  deed wat, met het rondje van een persoon vóór de naam. De host bepaalt de volgorde, het oudste
  of het nieuwste boven; waar nu is, leest de tijdlijn uit wat gepland is of uit de tijden. Een
  moment staat aan één kant met de datum ervoor, om en om, of per kant met een naam erboven. Een
  moment heeft drie regels: boven de kop klein de datum en een label, dan de kop, en eronder de
  zin, een link en eigen inhoud van de host, zoals een badge. De datum staat altijd boven, of aan
  één kant in een kolom vóór de rail. Om en om schuiven de momenten
  in elkaar, maar een moment begint nooit vóór het vorige. Vandaag is een streep op de rail die de
  host noemt; daarna is de rail gestreept en is een teken hol. Het laatste moment dat geweest is,
  staat in de accentlijn. De rail van de tijdlijn weegt zwaar, met donkere tekens: wie een reeks
  leest, volgt de lijn. Een lange reeks krijgt koppen op de rail en toont eerst de momenten het
  dichtst bij nu; "Toon eerdere" staat waar de rest zit. Liggend staat elk moment op zijn plek in de tijd, met zijn
  label aan een steel boven of onder de rail; past een label niet tot het volgende, dan staat de
  tijdlijn. Op een telefoon staat alles aan één kant, de datum boven de kop.
- **Een kalender is één maandraster**, in de datuminvoer en de datumreeks evengoed: zoveel weken
  als de maand heeft, de dagen ernaast leeg, 1 px tussen de cellen, zodat twee gekozen dagen los
  van elkaar blijven. Vandaag is een ring in de accentlijn, nooit een statuskleur; een gekozen
  dag, en begin en eind van een periode, zijn gevuld in de primaire kleur met een lichtere rand,
  en de dagen ertussen dragen een tint ervan die binnen een week doorloopt. Een dag is zelf een
  cel van het raster, geen knop: de cel neemt de focus, de pijlen lopen erlangs en Enter en
  spatie kiezen hem, zoals het datumraster van de WAI-ARIA Authoring Practices. De host geeft
  elke dag in ISO, ook `min`, `max` en `today`; alleen de `lintje-change` van de periodekiezer
  spreekt tot 1.0.0 nog dag-maand-jaar.
- **Een greep is in rust grijs** (`--color-text-muted`), in beide huisstijlen; aangewezen, opgetild
  of gesleept neemt hij de kleur van het accent. Zo valt hij niet op naast de inhoud en zegt de
  kleur pas iets als je hem pakt: de greep van een sorteerbare rij en die van de split pane.

### Feedback

- **Een fout in inhoud is altijd de melding**, nooit een eigen rood blok. De ene uitzondering is
  de videospeler: een mislukte laadpoging zegt dat op het beeld, waar de video zou staan, omdat de
  lichte vulling van de melding op het donker zou zweven.
- **Een melding is alleen een live-regio als de host dat zegt**: de host weet of het bericht
  nieuws is. Dan onderbreekt een storing en wachten de andere soorten hun beurt.
- **Inhoud die niet laadt, is een fout, geen storing**: een opname, een video of een document
  evengoed als een lijst of een tabel. Een fout wordt beleefd voorgelezen; alleen een storing,
  de dienst zelf die niet werkt, onderbreekt.
- **De actie van een melding staat naast de tekst waar de melding breed is**, en eronder waar ze
  smal is, zodat de volgende stap binnen bereik blijft zonder een eigen regel.
- **De ene actie die een element zelf in zijn melding zet, is een secundaire compacte knop**, met
  of zonder icoon: "Opnieuw proberen" na een mislukte lading, "Downloaden" bij een document dat
  niet te tonen is. Zo is dezelfde stap overal dezelfde knop; een rij in een werklijst zegt kort
  "Opnieuw".
- **Een melding kiest haar marge naar haar eigen breedte**, op dezelfde grens als haar actie:
  smal is ze krap, breed ruim. De host kiest geen compacte vorm. Ook de foutsamenvatting van een
  formulier kiest haar marge naar haar eigen breedte, op dezelfde grens als een melding, met het
  teken op de maat van elk statusblok.
- **Wat vanzelf verdwijnt, is een toast; wat bij een veld hoort, is de foutregel van het veld.**
- **Blijvende toasts staan op elkaar in de volgorde waarin ze kwamen**, de eerste onderaan; een
  toast die vanzelf verdwijnt, staat erboven. Zijn het er meer dan drie, dan staan de nieuwste drie
  open en liggen de oudere als echte meldingen achter de onderste. De voorste steekt uit als een
  regel die zegt wat er ligt ("Nog 5 meldingen", met het teken en het aantal per soort) en opent
  ze; opgezet als een melding, met de woorden op de tekstkolom. Onder de open stapel staat een
  eigen voet met "Inklappen" en "Alles sluiten". Zo groeit de stapel nooit vanzelf over de pagina,
  en past een open stapel niet in het venster, dan scrolt hij daarbinnen boven zijn voet.
- **Een toast heeft één breedte voor een stapel en mag een titel hebben**; met een titel, en op
  een telefoon altijd, staat de actie onder de tekst, zodat de uitleg de hele breedte houdt.
- **Een kopieerknop bevestigt pas als het klembord de kopie heeft aangenomen**: een pagina zonder
  klembord of een geweigerde schrijfactie is een mislukte kopie, die de lezer in een fouttoast
  meldt als "Kopiëren is niet gelukt" en nooit als "Gekopieerd", in de kopieerknop en de
  logviewer evengoed.
- **Een statusbericht draagt het gekleurde teken van de huisstijl voor zijn soort**: de vorm
  gevuld in de lijnkleur van de status met het teken erin wit, op de tint, met in diezelfde
  kleur de balk links: een driehoek voor een waarschuwing, een cirkel met een kruis voor een
  storing of mislukking, het vierkant met *i* voor info en de cirkel met een vinkje voor ok.
  Elders (een badge, een kaart, een regel) blijft het teken in één kleur. Een
  titel staat op een eigen regel naast het teken, de tekst eronder. Alleen de foutregel van een
  veld houdt de driehoek; de foutsamenvatting van een formulier en een geweigerd bestand nemen het
  teken en de tint van de toon fout, zoals elk statusblok. Een stap met fouten in de stepper
  neemt het teken van de toon fout, want ook die vat fouten samen. Een kerncijfer met een fout
  zet het teken van de toon fout voor zijn regel, in één kleur.
- **Laden houdt het vak.** Een skelet heeft de maat van waar het voor staat, zodat de pagina niet
  springt. Een deel dat al inhoud toont, houdt zijn hoogte tijdens een tweede ophaling, en een
  verversing waar niemand om vroeg, tekent geen skelet.
- **`busy` is werk van de host dat loopt, `loading` is inhoud die nog komt.** Een knop, een
  formulier, een dialoog, een lade, het chatvak en een zoekopdracht die op de host wachten, zijn
  `busy`. Een kaart of kaartlijst die haar inhoud nog krijgt, is `loading` en toont een skelet,
  en een tegel of kerncijfer heeft de toestand `loading`.
- **Leeg zegt waarom**, en noemt de uitweg in woorden. Er is geen opnieuw-knop op een tegel: die
  herlaadt met de pagina.
- **Een element met rijen zonder data is één regel**: de compacte lege toestand, met de tekst
  van de host in `emptyText` (`empty-text`) en anders een eigen Nederlandse zin, in een lijst, een
  boom, een sorteerlijst, een tijdlijn, de wachtrij en het meldingenpaneel evengoed. Nooit een lege boom, lijst
  of rail, die een lezer als gat hoort.
- **Een lijst die de filters van de lezer leeg maakten, is het volle lege blok in een kader**
  (`framed`), zo breed als de lijst, waar de resultaten hadden moeten staan: icoon, kop, de zin die zegt waarom,
  en de uitweg als knop. Eén regel onder de filters zie je over het hoofd; het kader houdt de plek
  van de lijst vast. Een lijst die nog niets heeft, blijft één regel.
- **Een pagina die er niet is, is een pagina, geen melding** (`lintje-error-page`): de code klein
  boven een titel die in woorden zegt wat er is, waarom, en de weg verder. Geen illustratie, geen
  groot getal, geen rood vlak; alleen geen toegang en een storing dragen een teken naast de code.
  Een storing geeft een referentie die de lezer kopieert en doorgeeft.
- **Er is één toonset.** Een toon is een statuskleur met haar teken: neutraal, subtiel, bezig,
  gelukt, let op, fout, informatie, aandacht en live. Elk element dat een status toont, tekent in
  die tonen, en een element dat eigen woorden heeft (de leveringsstatus van een bron, de staat
  van een taak, de soort van een melding) vertaalt ze zelf naar een toon; een host vertaalt
  nooit. De woordenschat staat één keer, in `components/shared/tone.ts`, met de staat van werk
  (wachtrij, bezig, onderbroken, klaar, mislukt, geannuleerd) ernaast. Een staat heeft overal
  dezelfde toon, in een badge en in een voortgangsbalk; een balk zonder label draagt het teken van
  zijn staat vóór de balk.
- **Een toestand leest als toestandswoord, een bericht met zijn voorvoegsel.** Een cel, een
  beschrijvingslijst en een statusstip beschrijven hoe iets is en zeggen "in orde", "storing" of
  "onbekend" (`components/shared/tone.ts`). Een melding en een toast melden wat er gebeurde en
  beginnen met "Gelukt" of "Fout".
- **Inhoud kent vier toestanden**: klaar, laden, leeg en fout, met één `message` en één
  `lastKnown`, voor een tegel en een kerncijfer evengoed. Een bron die niet antwoordt, is een
  fout in de toon fout, zoals de losse melding, niet een waarschuwing: de laatst bekende waarde
  eronder zegt wat er nog staat.
- **De tegel stelt samen.** Leeg en fout in een tegel zijn dezelfde blokken als de losse lege
  toestand en de losse melding (`components/shared/`), nooit nagetekend, en alle drie de
  toestanden zijn een live-regio van de tegel: wat erin laadt, zwijgt zelf.
- **Op een applicatiepagina staat inhoud op de pagina**, zonder tegel (`plain`): een tabel, een
  kaart en een entiteitendiagram. De kop of tab van de pagina noemt hem, dus titel en
  tegelknoppen vallen weg; de legenda en de vier toestanden blijven, en het element is zelf hun
  live-regio. In een dashboard blijft hij een tegel tussen tegels.
- **Een maat is een meter met een woord** (`lintje-level-meter`): het geluid als stemvorm die het
  niveau volgt, elke andere maat in stappen (`steps`), zoveel verlicht als de maat haalt, in de
  lijnkleur van zijn toon. Het woord draagt de betekenis en de staven zijn er een echo van; het
  woord van een maat in stappen is van de host.

### Links, toetsen en overlays

- **Een knop die navigeert, is een link**: met een `href` tekent de knop een `<a>` in dezelfde
  vorm.
- **Een link is een link**: een echte `<a href>` die de browser volgt. Een gewone linkerklik wordt
  ook gemeld als `lintje-navigate`, en een host met een router annuleert dat event om de klik over
  te nemen. Een klik met een modificatietoets is van de browser.
- **Een rij of teken met een `href` gaat erheen**, tenzij de host zijn event annuleert: een
  klikbare tabelrij, een teken in een grafiek en een markering op de kaart, zoals een linkrij van
  de lijst. Het element gaat via `lintje-navigate`, zodat een router het overneemt; een selectie
  ongedaan maken gaat zo naar de `clearHref`. Een klik met een modificatietoets of de middelste
  knop opent de `href` in een nieuw tabblad, zoals een link, via `lintje-navigate` met `newTab`.
  Zo'n teken in een grafiek heet daarom een link, ook bij een host die het event annuleert om zelf
  te routeren; alleen waar de host de keuze bijhoudt (`selectedId`, ook `null`) kiest het, en is
  het een wisselknop met `aria-pressed`.
- **Een link naar een andere site opent in een nieuw tabblad en zegt dat** (`external`): het teken
  van de externe link na de woorden, en voor een schermlezer "opent in een nieuw tabblad". Zo in
  een kaartactie, de linklijst, de voet en het menu; in de tabbalk, waar geen ruimte is, alleen de
  woorden. Zo'n link gaat buiten `lintje-navigate` om: een router heeft er niets mee.
- **Toetsen lopen via één register** (`src/core/shortcuts.ts`). Een toets is nooit de enige manier
  om iets te doen, en een toets zonder modificatietoets gaat nooit af zolang de focus in een veld
  staat. De eigen toetsen van een speler (spatie, de pijlen, F, C) werken alleen zolang de focus
  erin staat, buiten het register.
- **Een toets op het scherm wordt op één manier getekend**: `<kbd class="lintje-key">`, uit
  `components/shared/key.css`. Een host tekent hem met `<lintje-key>`, één element per toets; een
  combinatie is twee toetsen naast elkaar.
- **Escape sluit wat open is**, en in een popover alleen de popover. Een toast sluit met Escape
  alleen vanuit zichzelf: een Escape elders is niet de zijne; op de voet van een open stapel
  vouwt Escape de stapel op. Escape is eerst van het kleinste:
  één Escape doet één ding. Elk element dat op Escape iets sluit, wist of ongedaan maakt, slaat
  een Escape over die al beantwoord is (`preventDefault`) en beantwoordt hem zelf als het
  handelt (een venster, de onderste laag, slaat hem alleen over); de regel staat op één plek,
  `core/escape.ts`. De tooltip hoort hem als eerste, behalve de tooltip met de naam van een knop
  met alleen een icoon of met wat de "+n" van een veld telt: die verdwijnt bij Escape en laat hem
  door, zodat de laag waar de knop of het veld in staat op dezelfde druk sluit. Dan komen de zwevende lagen — de uitleg, de popover, de lijst van een veld — van de laatst geopende naar de
  eerste, dan wat eromheen staat: een bewerking ter plekke, een keuze, een venster. Of er een
  dialoog boven een open popup staat, volgt uit de focus: Escape blijft ongemoeid zolang de focus
  in een `aria-modal="true"` staat waar de popup niet in zit. Een dialoog zet dus `aria-modal` en
  neemt de focus bij het openen; één die dat niet doet, telt niet mee.
- **Twee vensters: een groot voor inhoud, een klein voor een vraag of een kort formulier.**
  `lintje-modal` toont inhoud, zoals een vergrote tegel of een tekst, en is zo hoog als die
  inhoud, ten hoogste het venster: een grafiek die de ruimte vult, maakt hem vol, een halter of
  een korte tabel een lagere. Op een telefoon staan zijn knoppen als die van de dialoog onder
  elkaar, het antwoord bovenaan en een download onderaan. `lintje-dialog` stelt een
  vraag of vraagt een paar velden, in één kader zonder lijnen tussen kop, inhoud en knoppen. Een
  vraag die een antwoord nodig heeft, is een `alert`: geen sluitknop, de focus op de veilige knop
  (`autofocus`), en het antwoord als laatste knop, zodat het op een telefoon bovenaan staat.
  Iets kleins van de kop zelf (een toelichting, een status) staat in het slot `header`, tussen
  de titel en de sluitknop en in de Tab-volgorde daartussen; de titel blijft de naam. Op een
  telefoon staat het op een eigen regel onder de titel, zodat een lange titel leesbaar blijft.
- **Een venster met vaste woorden is een recept, geen element**: een bevestiging, de sessie die
  verloopt en het overzicht van de sneltoetsen zijn een `lintje-dialog` met inhoud van de host,
  voorgedaan in de stijlgids.

### Uitklappers

- **De uitklapper is de accordeonrij van de huisstijl**: een lijn erboven en eronder, de pijl
  vooraan, de kop vet, de inhoud ingesprongen in lijn met de titel. Open of dicht, de kop houdt
  dezelfde kleur. Een losse uitklapper die een eigen vlak nodig heeft, is de variant `card`: omlijnd
  op het oppervlak; in een tegel is hij `plain`, zonder lijnen en zonder vlak.
- **Een pijl vóór de titel wijst dicht naar de titel en open omlaag** (› ⌄), zoals een rij in een
  boom; een pijl aan het eind van een rij wijst omlaag en open omhoog (⌄ ⌃), want een › aan het
  eind betekent "ga naar". Zo draait ook de pijl van een veld dat een lijst opent, de combobox en
  de meerkeuze; alleen de native select kan niet draaien. De pijl draait in de tijd dat de inhoud
  openschuift.
- **Alleen de kop van een uitklapper staat in de accentkleur, en zijn pijl volgt die titel**: in de
  nieuwe huisstijl zijn beide in de tekstkleur van het accent, in de eerdere beide donker. Een groep
  of rij met een pijl ervoor (de filterkolom, de sorteerbare lijst) houdt de tekstkleur voor haar
  naam, met een blauwe pijl: een blauwe naam tussen vinkjes leest als een link.
- **Een accordeon is de gestapelde uitklapper** (`lintje-accordion`), geen tweede element: de rijen
  zijn uitklappers, getekend met de lijnen van de lijst, één boven de stapel en één onder elke
  rij, zonder vlak of kaart per rij. Haar acties staan op de regel van de titel, ook met een
  ondertitel, zoals bij de losse uitklapper.
- **Een losse uitklapper houdt zijn eigen maat**: in de nieuwe huisstijl een smalle strook lucht
  tussen zijn lijnen, met de pijl op het begin van de lijn. Een accordeonrij springt in zoals een
  lijstrij, zodat haar vulling bij aanwijzen in een tegel tot de rand reikt. Beide kleuren onder
  de aanwijzer, zoals elke uitklapknop.
- **Meer rijen tegelijk open is de standaard.** Eén tegelijk laat de inhoud onder de lezer vandaan
  schuiven en is er alleen op verzoek, net als "Alles openen". Wat elke lezer nodig heeft, staat
  niet achter een kop.
- **In een tegel is een accordeon een werklijst in een `flush`-tegel**, en op papier staat het
  open, zoals alles wat dichtklapt.
- **Een rij die je ordent én opent, is een rij van de sorteerbare lijst**, geen nieuw element. Haar
  kop is die van het accordeon met de greep ervoor: greep, pijl, titel. De titel met de pijl is
  één knop; de greep en een eigen actie staan erbuiten. De kop draagt wat een rij van
  `lintje-list` draagt, met dezelfde namen; de inhoud eronder is van de host, ingesprongen in lijn
  met de titel, ook onder 768 px.
- **Open is van de lijst, zoals in de boomweergave**: de host zegt hoe een rij begint, de lijst
  houdt haar eigen kopie bij en meldt elke wissel van de lezer.
- **Een opgetilde rij klapt dicht tot haar kop**, zonder beweging, zodat alle rijen die schuiven
  even hoog zijn, en opent weer waar ze landt of teruggezet wordt. Dat is geen wissel van de
  lezer en meldt niets. Het sleepvlak van de greep is zo hoog als de kop: een vinger op de inhoud
  scrolt de pagina.

### Werklijsten

- **Wat iemand maakte of liet maken, is één lijst**, in elke applicatie: vertaalde teksten,
  documenten, transcripties. Lopend en afgerond werk staan in dezelfde rij (`lintje-list`); de
  wachtrij (`lintje-job-list`) tekent die rij ook, zodat de twee nooit uit elkaar groeien.
- **Eén rij, altijd even hoog als de volgende**: de soort als icoon, de titel op één regel
  afgekapt met een beletselteken, één regel context (of wat te doen aan een mislukking), de staat
  als woord met een balk zolang hij loopt, het moment, en de acties. De titel is donker, niet de
  linkkleur: de rij is het doel, en een kolom blauw leest als een kolom links.
- **Eén actie in het zicht, de rest in het menu.** Wat een staat vraagt ("Annuleren", "Opnieuw")
  staat in de rij; verwijderen en dergelijke zitten achter de rustige ⋮. Afgerond werk vraagt om
  niets: de rij opent het resultaat, zonder "Openen" ernaast.
- **In een kader reiken de rijen tot de randen** (een `flush`-tegel): de kop van het kader noemt
  de lijst, de rijen houden de inspringing van de kop, en de lijn van de laatste rij is de streep
  van de voetnoot. Zonder kop, intro of melding erboven valt de lijn van de eerste rij op het
  kader, zoals die van de laatste zonder voetnoot: geen lege strook en geen tweede streep.
- **"Klaar" alleen waar werk nog loopt.** In een lijst met alleen afgerond werk is de staat ruis.
- **Nieuwste eerst, gegroepeerd per moment** ("Vandaag", "Gisteren", "Eerder") waar de lijst lang
  is. Een register om te doorzoeken en te sorteren is een tabel, geen werklijst.

### Tabellen

- **Eigen inhoud komt in een slot dat de data noemt.** Een item of kolom krijgt `slot`, de host
  zet zijn eigen element met die naam erin; zo blijft het element van de host in zijn eigen DOM,
  met zijn eigen stijl en events, en blijft de data JSON. Het slot neemt de plaats van de inhoud
  in, niet van wat het element nodig heeft: de greep van een sorteerbare rij, het menu van een
  lijstrij en de naam van de rij voor een schermlezer blijven. Een cel heet `<kolom>-<rij>`, met de
  waarde als terugval; een klik in eigen inhoud bedient nooit de rij. Een veld in een cel is
  eerst een `editor`; het slot is voor wat die niet kan.
- **Een kop heeft geen vulling**, ook gefilterd niet: een vulling is hoe een geselecteerde rij
  eruitziet.
- **De kop zegt alleen wat nu geldt.** Alleen de gesorteerde kolom draagt haar pijl; een andere
  kolom toont de hare onder de aanwijzer of met focus. Een kolom met een filter draagt de
  trechter, altijd, ook op een aanraakscherm, in het grijs van de kop; gefilterd is dat één
  markering, de gevulde trechter, en de chips boven de tabel zeggen in woorden waarop.
- **Sorteren en bladeren laten de kolommen staan.** Een kolom neemt de breedte van haar breedste
  waarde over alle rijen, niet alleen die van de pagina, en de sorteerpijlen staan boven elkaar in
  een vak dat even breed blijft, gesorteerd of niet.
- **Kolommen kiezen staat waar de kolommen staan**: een stil icoon in de kop van de laatste
  kolom, boven de ⋮ van de rijen, met zijn naam als tooltip; het kost geen regel boven de
  tabel. Wat de rijen raakt ("Filters wissen", "Alles inklappen") staat met zijn woord in de
  werkbalk. De telling staat één keer: onder de rijen als er gebladerd wordt, anders in de
  werkbalk.
- **Een naam die opent, is donker**, zoals in de werklijst: een kolom blauw leest als een kolom
  links en weegt zwaarder dan de cijfers ernaast. De naam onderstreept zich onder de aanwijzer en
  met focus.
- **Hoogstens één vulling per rij.** Alleen een overschreden drempel vult zijn cel; dicht bij de
  drempel is een teken en vet. Een waarde als label is een badge, in de tonen van `lintje-badge`,
  met haar woord.
- **Een datum staat zoals een Nederlandse lezer hem leest en sorteert op het moment.** De host
  geeft ISO; de tabel toont dag-maand-jaar, een tijdstip in de tijdzone van de lezer, overal
  dezelfde woorden, en sorteert op de dag of het moment, niet op de tekst. De CSV houdt ISO, dat
  elk rekenblad als datum leest.
- **Een totaal is van de host.** De tabel rekent nooit: een som, een gemiddelde en een gewogen
  cijfer komen binnen als waarde, met het woord dat zegt hoe ("gem."). De totaalrij staat onder de
  rijen, vet, boven een zware lijn, en plakt niet.
- **Een rij klapt open voor de rest van zichzelf**: de kolommen die de lezer verborg en de velden
  die nooit een kolom zijn, op desktop en telefoon dezelfde lijst. Open of dicht is beeld, geen
  toestand: het gaat niet naar de host en niet in de URL.
- **Groepen houden de volgorde van de host.** Sorteren werkt binnen een groep, een pagina breekt
  nooit in een groep, en een ingeklapte groep draagt haar subtotalen op haar eigen regel. In een
  kiesbare tabel heeft een groepskop een vinkje voor haar rijen, aan, half of uit zoals "Alles
  selecteren", ook ingeklapt.
- **Een rij is klikbaar of selecteerbaar**, nooit allebei. Een naam die zijn rij opent, maakt de
  rij niet klikbaar: de naam is de link, dus een selecteerbare tabel kan zijn rijen nog steeds
  openen. Een naam die opent, wordt niet in zijn cel bewerkt.
- **De naam van een klikbare rij is haar Tab-stop**, zoals de titel in de werklijst: een link met
  de `href` van de rij, anders een knop, met `aria-current` op de gekozen rij. De rij zelf houdt
  haar klik voor de aanwijzer, op een telefoon ook.
- **Rijacties zijn een rustige ⋮**: plat, zonder vak. Een vak in elke rij weegt zwaarder dan de
  data ernaast.
- **Pagineren is plat, zoals de huisstijl het tekent**, gecentreerd onder wat het pagineert: de
  nummers in de linkkleur zonder vak, de huidige pagina het ene licht getinte vierkant met het
  cijfer donker en vet, "Vorige" en
  "Volgende" woorden met een chevron. Waar de woorden niet passen, blijven alleen de chevrons; het
  woord blijft de naam. Aan beide uiteinden blijft de stap staan, uitgeschakeld, zodat de rij niet
  verschuift.
- **Een brede tabel scrolt binnen zijn vak**, met een schaduw waar kolommen verborgen zijn.
- **Een kolom kan haar waarden afkappen** (`truncate`): één regel met een beletselteken, zo breed
  als haar langste waarde tot een grens, zodat één lange toelichting de tabel niet breder maakt.
  Zoals elke afgekapte tekst staat de hele waarde in de tooltip en loopt ze door onder de focus
  van het toetsenbord en zonder hover; een rij zonder bediening krijgt daarvoor zelf
  toetsenbordfocus. Onder 768 px kapt niets af.
- **Een bestandsnaam kapt af in het midden, niet aan het eind**: het begin krijgt het
  beletselteken, de laatste letters en de extensie blijven staan, zodat twee versies van één
  document uit elkaar blijven. Een bijlage (`lintje-attachment`) doet dat altijd; een rij van de
  lijst, een taak in de wachtrij en een kolom van de tabel doen het waar de host zegt dat de tekst
  een bestandsnaam is (`truncate: 'middle'`). Een element raadt dat nooit zelf: een titel met een punt erin is geen
  bestand. Verder geldt wat voor elke afgekapte tekst geldt.
- **Een verandering kan alleen haar pijltje tonen** (`change-compact`): ▲ ▼ ● in de kleur van de
  verandering, voor een smalle kolom. Wat het oog ziet en wat een schermlezer hoort, zijn dan twee
  kopieën: de getekende is verborgen voor de schermlezer, een visueel verborgen kopie draagt de
  hele waarde. De woorden staan in de tooltip van het pijltje — de hele verandering, of wat de
  host per rij laat zien met een sjabloon (`tooltip`, met `{sleutel}` uit de rij). Zoals bij
  afgekapte tekst staan ze nooit alleen in de tooltip: onder de focus van het toetsenbord en
  zonder hover staan ze voluit op de plaats van het pijltje. Een rij zonder bediening krijgt
  daarvoor zelf toetsenbordfocus; die focus maakt de rij niet klikbaar. Als enige meetwaarde van een rij
  onder 768 px staat de verandering er heel.
- **Een verandering kleurt een stijging groen en een daling rood; waar stijgen slecht is
  (`inverted`), draaien de kleuren om en de pijl niet**, zoals bij de trend van een KPI.
- **Een korte kolomkop krijgt zijn uitleg achter een i** (`hint`), de toggletip, naast de
  sorteerknop en nooit erin: een tooltip op de kop zou de enige plek van die uitleg zijn, en de
  kop sorteert al bij een klik. De uitleg is ook de beschrijving van de kop voor een schermlezer;
  de cellen herhalen hem niet. Onder 768 px staat de i bij de koppen die er staan, niet bij elk
  label onder een rij, en in "Kolommen kiezen" staat de uitleg als toelichting onder de naam.
- **Onder 768 px wisselt een tabel van vorm**: de identiteit van de rij en één meetwaarde, met de
  andere kolommen op verzoek onder de rij (zie [Toegankelijkheid](#toegankelijkheid)). Geen
  rijkaarten, geen zijwaarts scrollen. Is die meetwaarde eigen inhoud van de host (een slot), dan
  staat ze op een eigen regel onder de naam, over de volle breedte van de rij: naast de naam
  heeft een veld geen plaats. Een tekst-, getal- of tagveld brengt de standaardbreedte van zijn
  invoer niet mee in een smalle cel; het krimpt met de ruimte die het krijgt.
- **De feiten van één ding staan naast elkaar in vakken** (`lintje-cells`): een gedempt label
  boven zijn vette waarde, in een vlak dat één stap van zijn grond afwijkt, met een smalle voeg
  in de kleur van de grond ertussen. Geen lijn en geen kader, zodat de rij nooit leest als een
  tabel of als een rij kerncijfers. Met `columns` staan de vakken in een uitgelijnd raster, twee
  onder 30 rem, en een vak kan twee kolommen nemen of de rest van zijn rij (`span: 'fill'`);
  zonder nemen ze hun eigen breedte, loopt de rij om en vult elke regel tot de rand. Op een waas
  nemen de vlakken het oppervlak (`surface`) en is de waas de voeg. Een toon vult het vlak en zet zijn glyph
  vóór het woord; een toon zonder glyph (bezig, live, neutraal, rustig) zet daar de stip van de
  statusstip. In geforceerde kleuren vallen de vlakken weg en krijgt elk vak een lijn. Een meting
  staat als meter vóór haar woord, het ene cijfer groot op de maat van het kerncijfer op een
  telefoon, nooit die van het dashboard. Alleen een vak dat de host `live` noemt, zegt een
  wisseling van zijn waarde (een verbinding); een looptijd en een geluid veranderen te vaak om
  gezegd te worden. Een vak zegt wat iets is en hoe het ervoor staat: een
  looptijd, een zaaknummer, een batterij. Een cijfer op zijn schaal dat geduid moet worden, is
  een KPI. Paren onder elkaar, voor een detail of een controlescherm, blijven de
  beschrijvingslijst.

### Personen

- **Een persoon is neutraal.** Het rondje heeft één vulling voor iedereen; alleen waar de
  personen zelf de variabele zijn — de sprekers van een opname — neemt het hun datakleur. De naam
  staat er altijd naast. Wat geen persoon is, zoals "Systeem", krijgt een rondje met een icoon in
  plaats van initialen, zodat de namen in een tijdlijn op één lijn blijven. Een persoon in een
  tabel, rij of kaart die zelf opent, is geen link.
- **Een aantal wordt breder, nooit afgekapt of afgerond.** Past "+n" niet in het rondje, ook niet
  met de tekstafstand van 1.4.12, dan groeit het uit tot een pil; een teller toont zijn hele getal,
  nooit "99+".

### Afbeeldingen en kaarten

- **Een schermafbeelding wordt heel getoond, nooit bijgesneden**; alleen een miniatuur toont een
  deel. In een galerij (`lintje-gallery`) en op een kaart (`lintje-card`) is dat haar
  linkerbovenhoek, waar de titel en het menu van een applicatie staan, zodat kaarten in een raster
  even hoog blijven. Een foto of illustratie op een kaart (`kind: 'photo'`) toont haar midden.
  Vier kaarten naast elkaar (`max-columns="4"`) mogen smaller zijn dan drie, zodat ze in de kolom
  van de inhoud passen; meer worden het er nooit. De miniatuur van een bijlage (`lintje-attachment`) toont haar midden: zo
  klein blijft alleen het midden herkenbaar.
- **Een foto die een plek of werkveld laat zien, wordt bijgesneden tot haar vak**, en staat met
  twee tot zes tegelijk in een fotowand (`lintje-photo-wall`), zonder keuze en zonder
  interactie. Een schermafbeelding hoort daar niet in; die staat heel in een galerij.
- **Een bijschrift staat onder de foto in lopende tekst, en op de foto in een fotowand.** Op de
  foto is het een kort label linksonder, op het oppervlak van de pagina, nooit tekst direct op het
  beeld: zo haalt het zijn contrast in licht en donker, wat de foto ook toont. Een lang label
  breekt af en kapt nooit af.
- **Een kaart is één item van een collectie** (`lintje-card`), plat, zonder schaduw. Is ze als
  geheel een link, dan ziet ze eruit als de tweede knop en reageert ze zo op de aanwijzer: de
  kleine hoek, de lijn in de accentkleur, de tint bij hover en indrukken. Met eigen knoppen, of
  zonder link, is ze recht met een grijze lijn: dan bedien je wat erin staat. Zonder afbeelding is
  ze korter, nooit een grijs vak.
- **De onderwerpen van een website staan zonder kader op een tint** (`lintje-card-list
  tone="wash"`): een groot icoon, een titel en een zin, op de waas van de primaire kleur, van rand tot
  rand en dus recht. Zo lezen ze als ingangen van de site en niet als de kaarten met nieuws eronder.
  Alleen de titel is de link: zonder kader is niet te zien tot waar een groter vlak zou lopen. Een foto
  past er niet bij; daarvoor is de kaart met kader. Niet onder een hero in de waas, dan lopen de twee
  vlakken in elkaar over.
- **Korte verwijzingen zijn een linklijst** (`lintje-link-list`), geen kaarten: een pijltje en een
  paar woorden, zonder kader en zonder streep in rust. Een kaart is er als een link ook een tekst, een
  foto of een datum heeft, een lijst (`lintje-list`) als elke rij feiten heeft. De lijst staat los op
  de pagina, in het blok op de foto van een hero, of als eigen band in de primaire kleur, van rand
  tot rand en dus recht, in hoogstens drie kolommen. De links lezen per rij. Zo'n band is de ene
  band van de pagina: niet bij een hero in de primaire kleur of in de waas zonder foto.
- **Een bestand om te downloaden zegt wat je krijgt voordat je klikt** (`lintje-download-list`):
  een rij zonder kader tussen lijnen, met het teken van de soort, de titel als link, het formaat,
  de omvang en de grootte eronder en het downloadteken aan het eind. De hele rij neemt de klik.
  Eén bestand in een tekst is een lijst van één; een andere versie van hetzelfde bestand, zoals een
  toegankelijke, staat als link onder de feiten. Een bestand met een eigen pagina is een rij van de
  lijst of een kaart, geen download.
- **De vraag of een tekst geholpen heeft, hoort bij die tekst** (`lintje-page-feedback`): één regel
  onder een lijn aan het eind ervan, met Ja en Nee als gewone knoppen, niet in een vlak en niet in
  de voet. Nee opent op dezelfde plek een veld dat niet verplicht is, met de waarschuwing geen
  persoonsgegevens achter te laten; na het antwoord staat er een bedankje. De focus gaat mee naar
  het veld en naar het bedankje.
- **Rijen data die items vergelijken, zijn een tabel**, geen kaarten.

### Entiteitendiagram

- **Een graaf van knopen en relaties tekent zichzelf** (`lintje-graph`): de host stuurt de knopen,
  hun soorten en de relaties, het element deelt in, tekent, klapt in en uit en zoomt. Gelaagd en
  kracht komen uit een bibliotheek (dagre, d3-force), radiaal is eigen werk; alle drie geven voor
  dezelfde graaf hetzelfde beeld, en een grote graaf wordt buiten de pagina ingedeeld. Tekenen doet
  het element zelf, met de tokens. Zonder indeling van de host kiest het element er een naar de
  vorm: een keten van gerichte relaties gelaagd naar rechts, een naaf radiaal, een hiërarchie
  gelaagd omlaag, een kring of een groot netwerk door kracht. Die keuze ligt vast zolang het
  middelpunt er is.
- **Een knoop is een kaart**: het icoon van haar soort, haar naam in hooguit twee regels, en alleen
  een tweede regel voor een status of een groep. Uitgezoomd is ze een merkteken met het icoon, de
  naam ernaast waar hij past; ver uitgezoomd alleen het icoon, de naam in de tooltip. De naam
  naast een merkteken loopt nooit onder de knoppen of over de rand van de tekening, ook niet die
  van de gekozen knoop of de knoop onder de aanwijzer.
- **Soortkleur staat aan**: het icoon en het merkteken nemen de datakleur van hun soort, in de
  volgorde waarin de host zijn soorten noemt. De legenda boven de tekening noemt per soort icoon,
  naam en aantal, en zet een soort uit; wat blijft, staat waar het stond.
- **Het middelpunt is de drukste knoop zoals de host de graaf stuurt, en ligt vast.** Achter een
  knoop hangt wat het middelpunt alleen via die knoop bereikt, welke kant de pijlen ook op wijzen;
  daar staat een teller voor, in de kaart aan het eind van de naamregel, de enige plek waar nooit
  een lijn komt. Dicht toont hij een plusteken en het aantal en staat hij er altijd, behalve op een
  merkteken waar hij een andere knoop zou bedekken: daar wacht hij, zoals een open teller, op de
  aanwijzer, de focus of de keuze. Open toont hij een minteken, alleen onder de aanwijzer, met
  focus of als de knoop gekozen is. Hij is een klein knopje: de kleine hoek van een knop, de lichte
  vulling en de gewone rand. Op een merkteken staat hij rechtsboven op de rand.
- **Meer dan vijf bladeren van één soort aan één knoop zijn één groep**, als een stapeltje kaarten
  met hun meervoud als naam: het "Overig" van de taart, toegepast op een graaf. De teller opent ze.
- **Wat de host nog niet laadde, haalt de teller op**: de knoop vraagt het met een event en de
  teller is bezig tot de host het stuurt.
- **Gekozen, ingeklapt en geopend zijn van de host**, zoals een selectie op de kaart: het element
  toont een klik meteen en vraagt het met een event. Zoom, de uitgezette soorten en de aanwijzer
  zijn van het element.
- **Onder de aanwijzer of gekozen blijven de knoop, haar buren en haar lijnen in het licht**, de
  lijnen in de donkere lijnkleur; de rest stapt terug. Een gekozen knoop draagt de accentrand en de
  lichte vulling, zonder tooltip: de host toont haar relaties.
- **Een lijn met een id is te kiezen, zoals een knoop; een lijn in een groep niet.** Haar woord
  staat in een kader, zodat de lezer ziet welke lijnen dat zijn. Gekozen wordt ze dikker in de rand
  van een gekozen knoop met haar woord vet, en laat een tweede klik haar gekozen; een dubbelklik of
  Enter opent haar. De dichtstbijzijnde lijn wint de aanwijzer, een knoop altijd. Tab gaat vanaf de
  knoop door haar lijnen, met de klok mee vanaf boven.
- **De tooltip is die van Lintje**: de naam, een grijze regel met wat bijzonder is (wat verborgen
  is, wie in een groep zit, anders soort en status), dan een paar relaties als zin en hoeveel er
  nog zijn. Hij staat onder de knoop, erboven als de ruimte op is. Een lijn onder de aanwijzer
  noemt haar twee knopen en haar woord.
- **Een lijn is recht in gelaagd en kracht, gebogen in radiaal**, en haaks als de host dat kiest
  in een gelaagde indeling. Een rechte lijn buigt om een knoop die in de weg staat. Ze heeft de
  kleur van de nullijn, een pijlpunt als de relatie een richting heeft, en wordt dikker met het
  getal dat ze draagt. Het woord staat op de lijn met een halo, mijdt knopen en andere woorden en
  blijft weg waar het geen plek heeft; uitgezoomd alleen op lijnen in het licht.
- **Zoomen gaat zoals op de kaart**: Ctrl of ⌘ en het wiel rond de aanwijzer, slepen op de
  achtergrond, knijpen met twee vingers, en de knoppen rechtsboven: in- en uitzoomen,
  terugzetten en inzoomen op de gekozen knoop. Terugzetten is dat van de kaart: de hele tekening
  in beeld, niets gekozen, elke tak weer open en elke groep weer dicht. Past de tekening niet
  meer, dan staat rechtsonder het overzicht, dat van de kaart. Een gepaste tekening houdt de strook
  van de knoppen vrij.
- **Bij openen blijft wat er stond staan**: wat verschuift, beweegt naar zijn nieuwe plek, een
  nieuwe knoop komt uit de knoop waar hij aan hangt en vervaagt in. **Wat wegvalt, gaat eerst**:
  het vervaagt waar het stond, met zijn lijnen, en pas daarna schuift de rest en volgt de zoom.
  Wat tegelijk binnenkomt, wacht tot het weg is. Onder verminderde beweging staat alles meteen.
- **Er is geen tabel of lijst in het element**: het is de tekening. De beschrijving van de host is
  haar tekstalternatief en de tooltip geeft de relaties. Downloaden geeft de tekening als PNG,
  zoals de lezer haar ziet, met de legenda en de woorden van de tegel.

### Gesprek

- **Een antwoord is een lijst blokken die al bestaan** — lopende tekst, cijfers, een grafiek, een
  tabel. Het gesprek voegt geen eigen visueel patroon toe.
- **Wat de assistent deed, is een reeks aan de rail die inklapt tot één regel**
  (`lintje-chat-steps`) — de uitzondering die geen is, want de rail bestaat al. De dichte regel
  toont wat nu telt: de stap die loopt, anders een mislukte, anders een gestopte, anders het
  aantal. De groep gaat nooit vanzelf open of dicht, zodat ze niet van hoogte verandert terwijl de
  lezer leest. Het teken is de staat, niet de soort stap: het werkwoord zegt wat de stap deed.
  Alleen de eerste stap en een mislukking worden voorgelezen; het antwoord spreekt voor zichzelf.
- **Een scheidslijn tussen beurten staat gecentreerd**, lijn — label — lijn, als een grens tussen
  twee delen en niet als kop boven het volgende. Een scheidslijn die over het deel erboven gaat
  ("Gesprek ingekort"), wijst ernaar en zegt het in woorden, zodat de pijl of het gewicht nooit de
  enige drager is.
- **Een suggestie staat onder het antwoord, een vraag van de assistent boven het tikveld.** Een
  suggestie is gestreept: iets wat de lezer zou kunnen vragen. Een vraag van de assistent wacht
  op antwoord en staat in de vragenlijst, waar de lezer antwoordt (`lintje-chat-questions`), in
  hetzelfde kader als het tikveld. Het tikveld blijft eronder werken: een nieuwe vraag slaat de
  open vragen over, en pas versturen doet dat, nooit het openklappen ervan. Komen de vragen
  terwijl de lezer al een volgende vraag typt, dan blijft de focus in het tikveld, dat ook op een
  telefoon open blijft, en zegt alleen de statusregel dat de assistent iets vraagt: een spatie zou
  anders een keuze versturen.
- **Het antwoord van de lezer is altijd zijn bericht.** Wat hij in de vragenlijst koos, staat in
  het gesprek als een gewoon bericht van hem, één regel per vraag, zodat het gesprek leest zoals
  het ging en hij het kan bewerken zoals elke vraag.
- **Een term in een verstuurd bericht is alleen onderstreept**: het bericht staat op een gevuld
  vlak, en in donker is de tint van een term gelijk aan dat vlak. In het vraagvak en de strook
  draagt een term de tint en de lijn; de lijn is overal het teken van een term.
- **Wat een bewerking vervangt, zegt dat in een woord en vervaagt niet**: boven het eerste
  antwoord dat vervangen wordt staat "Wordt vervangen", en de antwoorden staan op volle sterkte,
  zodat de lezer nagaat wat hij vervangt; hun bediening werkt niet (`inert`).
- **"Iets anders" staat altijd in een vraag van de assistent**: de lezer zit nooit vast aan de
  opties die de assistent bedacht. Het is de `other` van de keuzegroepen, ook in de korte vorm.
- **Een bestand in het gesprek is een bijlage** (`lintje-attachment`), in het vraagvak, het
  bericht en het antwoord evengoed: een stille chip die lichter weegt dan een bericht. Een bijlage
  met een fout gaat nooit mee.
- **Niets wordt opgeslagen.** De host bezit het gesprek en het transport ervan.
- **Het gesprek scrolt mee met de pagina**, zoals alle inhoud. Het vraagvak blijft onderaan in
  beeld, en een lezer aan het eind blijft daar terwijl een antwoord groeit; wie omhoog scrolde,
  wordt niet verplaatst.

### Vertalen

- **Een tekst en zijn vertaling zijn één oppervlak van twee helften** (`lintje-translator`), geen
  twee velden. De vertaling volgt het typen: er is geen vertaalknop, en kopiëren is de ene
  primaire knop.
- **Het gereedschap bij een helft is plat**: icoonknoppen zonder vak, met hun naam als tooltip;
  een vak om elk zou zwaarder wegen dan de tekst. Alleen de wisselknop houdt zijn vak, omdat hij op
  de lijn tussen de helften staat.
- **Wat nu luistert of spreekt, is live**: de primaire vulling met bewegende balkjes naast het
  icoon (`live` op de icoonknop), en een label dat zegt hoe je het stopt.
- **Kaal is een variant, geen component** (`variant="plain"`): binnen zo'n oppervlak laten het
  veld en de streamende tekst hun eigen vak weg en nemen ze de typografie van het oppervlak over.

## Pagina's met cijfers

Deze gelden waar een pagina getallen toont die filters vernauwen: een dashboard, een rapport.

1. **Dicht, zolang de hiërarchie overeind blijft.** De lezer is een analist.
2. **Eén plek voor filters**: de filterbalk onder de titel. De balken erboven bevatten
   instellingen, nooit filters.
3. **De "Je ziet"-zin** zegt in woorden wat elk getal op de pagina betekent. Hij wordt gebouwd uit
   de gedeclareerde filters en verandert mee — een regel, geen optie.
4. **Filters zijn data.** De host declareert ze; de bibliotheek bezit geen filter en noemt geen
   domein.
5. **Een link delen is het beeld delen.** Alles wat de getallen verandert, gaat in de URL, en
   alleen waarden die afwijken van hun standaard. Een standaard staat nooit in de URL.
6. **Ontbrekende data is nooit nul.** Een ontbrekende waarde is `null` en wordt overgeslagen,
   gearceerd of afgekapt.
7. **Breder dan een leespagina.** De 1280 px van de huisstijl is een leesbreedte, voor lopende
   tekst; een pagina met cijfers vergelijkt tegels, tabellen en grafieken naast elkaar en zet de
   inhoud tot 1600 px (`--lintje-content-width` op de pagina), in beide huisstijlen.

**De filterbalk is in rust dicht**: wat tijdens het lezen op de pagina staat, is de zin; de
bedieningselementen zijn er zolang de lezer kiest, en verder scrollen sluit ze. Op een telefoon
zijn de filters een sheet, en wijzigingen gelden pas bij "Toepassen". Verandert de pagina haar
filters terwijl de sheet open is (Terug, een link), dan loopt hij mee; alleen een keuze die de lezer
nog niet heeft toegepast, blijft staan. De zin opent hem: de hele
balk is de knop, met het aantal aangepaste filters en een pijl, dus de header heeft geen eigen
knop "Filters". Op elke breedte plakt de zin bij het scrollen direct onder de balk van de shell,
en de shell houdt zijn hoogte vrij boven de focus. Zonder shell plakt hij tegen de bovenrand, net
als de vraag van het gesprek en de tabs van een paginakop; een host met een eigen vaste balk zet
`--lintje-shell-top`. Heeft de paginakop in een shell tabs, dan plakt de zin direct onder hun rij, met
één lijn ertussen: beide blijven in beeld en liggen nooit over elkaar. Daarom staat zo'n paginakop in
beide huisstijlen boven wat in `full` staat; in de eerdere huisstijl blijft hij in de kolom van de
inhoud.

**De knop die filters terugzet, zegt wat hij doet, in de onbepaalde wijs.** In de filterbalk, de
dichte balk en het filterblad heet hij "Standaard herstellen", want een filter kan daar een
standaardwaarde hebben, zoals een periode; in de filterkolom en boven een tabel "Filters wissen",
want daar is de standaard leeg.

**De pijl van een KPI draagt de richting, het woord het oordeel; de kleur bevestigt ze alleen.**
Naast de pijl staat "Gunstig" of "Ongunstig" in de tekstkleur, één keer gezegd. Waar stijgen slecht
is, draaien woord en kleur om en de pijl niet.

**Het verloop in een KPI is een lijn met haar vlak, zonder assen** (`sparkline`): de eigen
waarden van de variabele, dus in haar kleur, met het vlak eronder zoals de lijngrafiek het tekent,
nooit de nadrukkleur.
Ze schaalt van de laagste tot de hoogste waarde, niet vanaf nul, want ze toont de beweging, niet de
hoogte; het cijfer ernaast is de hoogte. De laatste waarde is een punt, een ontbrekende waarde
breekt de lijn, en de beschrijving van de host is haar tekstalternatief, zoals bij een grafiek.

## Pagina's met een lijst

Deze gelden waar een pagina dingen opsomt die filters vernauwen: kaarten, rijen, een catalogus.

**De filters staan in een kolom naast de lijst** (`lintje-filter-column`); de filterbalk is voor
pagina's met cijfers. Een balk kost hoogte boven de lijst en klapt als geheel in en uit; in de kolom
klapt elke groep apart, en een keuze verschuift het eerste resultaat nooit. Filters zijn ook hier
data van de host, en alles wat de lijst vernauwt staat in de URL.

- **Elke vorm is in rust even hoog als na een keuze.** Een gekozen rij wordt niet hoger en breekt
  niet anders af, een lange lijst wordt alleen hoger door haar eigen knop of het vinkje van een ouder, houdt de ruimte van haar
  rijen ook bij minder treffers en zet
  elke naam op één regel, afgekapt zoals elke afgekapte tekst (in het filterblad, dat scrolt,
  breekt hij af), en de datumvelden van een eigen periode staan er ook leeg. Over de pagina zweven alleen de lijst
  achter "+n" en de kalender van een datumveld.
- **Elke optie draagt een aantal, en de host telt het**: wat er over zou blijven met die optie als
  enige keuze van haar groep, met de keuzes van de andere groepen. Een groep telt nooit tegen haar
  eigen keuze, dus de aantallen in een groep blijven staan als de lezer er een tweede optie bij
  kiest. Binnen een groep is een keuze "of", tussen groepen "en"; niets gekozen is alles, dus een
  lijst vinkjes heeft geen optie "Alle". Een optie op nul blijft kiesbaar en is gedempt.
- **Een keuze geldt meteen**, zonder knop ernaast.
- **De regel boven de lijst is één regel**, zonder chip en met veel evengoed: een chip per keuze,
  getekend als de chip boven de tabel, met het kruisje dat haar wist; wat niet past, staat achter
  één knop "+n", die de rest als kleine lijst opent; "Filters wissen" vanaf twee chips; en het
  aantal in de woorden van de host ("3 van 12 producten"). Het aantal verdwijnt nooit achter "+n"
  en wordt beleefd voorgelezen als het verandert, dus de host zegt het niet nog eens.
- **De kolom begint met het woord "Filters"**, getekend als de titel van het filterblad en even
  hoog als de regel boven de lijst: de eerste groep begint op de hoogte van het eerste resultaat,
  en het woord noemt de kolom voor een schermlezer. Een host kan het woord weglaten; de ruimte en
  de naam blijven.
- **Op een telefoon staat de kolom er niet**: boven de lijst staan één knop "Filters", met het
  aantal keuzes als tellerbadge erachter, en het aantal. De oranje badge van de filterbalk telt
  iets anders: de filters die van hun standaard afwijken. De knop opent het filterblad met dezelfde vormen onder elkaar; daar
  gelden keuzes pas bij "Toepassen", zoals bij de filterbalk, en blijven de aantallen die van wat
  geldt. Bij het sluiten gaat de focus terug naar de knop.
- **De naam van elke groep opent en sluit haar**, met het pijltje ervoor zoals bij een uitklapper.
  De host kiest welke groepen dicht beginnen: wat zelden gebruikt wordt. Een dichte groep noemt
  hoeveel van haar keuzes gelden ("2 gekozen"); de chips boven de lijst blijven ze tonen. Open of
  dicht is het zicht van de lezer en verandert geen cijfer, dus het staat niet in de URL. In het
  filterblad op een telefoon klapt niets.
- **De kolom blijft staan zolang hij in het venster past**: hij plakt onder de vaste kop van de
  pagina, en een kolom hoger dan het venster scrolt met de pagina mee.

**Elke soort filter heeft één vorm in de kolom**, onder de naam van het filter, die de groep opent
en sluit:

- een paar opties: een lijst vinkjes met hun aantallen; één uit een paar: een lijst radio's, met
  "Alle …" van de host als eerste;
- een lange lijst: een zoekveld boven een vast aantal rijen, op aantal, met eronder hoeveel er nog
  zijn: "Nog 7 tonen" opent ze op hun plek en "Minder tonen" klapt ze weer in, zonder scrollvak in
  de kolom. De volgorde ligt vast: een keuze verplaatst nooit een rij. Ingeklapt blijft elke keuze
  in beeld, ook voorbij de vaste rijen, met puntjes waar opties zijn overgeslagen; een keuze
  die de lezer daar uitvinkt, gaat terug achter de knop. Typen zoekt in alle opties
  en klapt de lijst in; het getal telt dan de treffers;
- een indeling: één laag diep, de ouder kiest haar kinderen. Een ouder met veel kinderen toont ze als
  een lange lijst, zonder zoekveld en in de volgorde van de applicatie. De applicatie kiest het
  aantal rijen één keer voor de hele kolom, voor hoofdopties en kinderen samen;
- trefwoorden: korte woorden als knoppen naast elkaar, die hun vette breedte houden;
- aan of uit: een schakelaar met zijn aantal;
- een woord: een zoekveld dat filtert terwijl de lezer typt; een getal: het getalveld;
- een schaal: één of twee grepen, met erboven eventueel de verdeling als staafjes, in de vaste
  grammatica van de grafieken: een stuk zonder cijfer krijgt geen staaf, nooit een nul;
- een periode: vaste perioden met hun aantal en "Eigen periode" met twee datumvelden eronder,
  die er altijd staan; hun kalender zweeft over de pagina en verschuift niets.

## Grafieken

Eén grammatica, geen grafiekbibliotheek.

**Een grafiek kies je op de vraag van de lezer**, niet op wat er mooi uitziet: verloopt het in de
tijd, hoe verhouden groepen zich, uit welke delen bestaat het geheel en waar komen ze terecht, hoe
is het verdeeld, hangen twee maten samen, halen we het doel. Elke soort beantwoordt één van die
vragen en zegt ook wanneer een andere beter past; die keuze staat bij de soorten in
`components/shared/charts/kinds.ts` en in de stijlgids. Past geen soort, dan is het een tabel.

- **Eén kleur per variabele**, met de tintladder voor de onderverdelingen. Vergelijking grijs;
  nadruk voor trend, drempel en doel.
- **De legenda staat boven de grafiek** en is klikbaar. Het symbool zegt welk teken het is: een
  vierkant voor een staaf of vlak, een lijn voor een lijn, de vorm van de reeks voor een punt,
  gestreept voor een drempel of vergelijking. Een drempel of doel is in elke soort dezelfde lijn:
  dun en gestreept in de nadrukkleur, ook de norm van het spinnendiagram en de halter. In de legenda
  heet een norm "Norm" met zijn waarde, en buiten de halter met zijn eenheid, en het doel van
  voortgang tegen een doel "Doel" met zijn percentage, zodat de legenda het getal ook noemt als de
  lijn uit staat. Geeft de host de lijn een eigen naam, dan staat die overal zoals hij haar
  schrijft. De tooltip noemt de norm of het doel onder de waarden, met het streepje van de legenda.
  De halter geeft daar het verschil met de norm. Een histogram noemt hem niet: zijn norm staat op
  de as van de klassen, en de tooltip geeft aantallen. Elke reeks en elke referentielijn (drempel, doel, mediaan) is een schakelaar; een
  sleutel als "Geen gegevens" niet, en één reeks zonder referentielijn ernaast ook niet, want
  uitgezet laat ze een lege grafiek achter. Een grafiek in rijen zonder reeksnaam, zoals horizontale
  staven en voortgang tegen een doel, heeft alleen die schakelaar. Een raming en haar marge zijn
  sleutels, geen schakelaars: ze zeggen hoe de reeks getekend is. Alleen de reeks schakelt, en haar
  raming en marge gaan mee. Is er niets uit te zetten zonder het geheel te breken, zoals een knoop
  van een sankey, dan heeft de legenda geen schakelaar. Een klasse van de heatmap gaat in dezelfde
  legenda uit, maar haar cellen dimmen: een lege cel leest als geen meting.
- **De nullijn is donkerder dan het raster.**
- **Onder nul loopt de as door.** Alle staven en lijnen beginnen bij nul; is een waarde negatief,
  dan gaat de as ook onder de nullijn verder. Een staaf hangt dan aan die lijn met zijn getal
  eronder, een liggende staaf gaat naar links, een stapel gaat per richting van nul af, en een vlak
  vult naar de nullijn toe. De namen blijven aan de rand van de grafiek, want bij de nullijn staan ze
  over de tekening heen. Een waarde onder nul houdt de kleur van haar variabele: of het slecht is,
  zegt de grafiek niet. Gaat een stapel beide kanten op, dan staat er geen totaal bij, want die lengte
  ziet niemand. Een marge van een raming alleen opent de as niet onder nul: zij stopt op de nullijn.
  Twee assen delen één nullijn, zodat een staaf en een lijn aan dezelfde kant hetzelfde betekenen.
  Een spreidingsdiagram krijgt ook een staande nullijn zodra er links van nul een punt staat. Wisselt
  een deel van een gestapeld vlak van kant, dan draait het precies op de plek waar het door nul gaat.
- **Waar een grafiek arceert, staat "Geen gegevens" als sleutel achteraan in de legenda**, in elke
  soort en op de kaart; een staaf zonder waarde zegt het ook bij haar plek als het past.
- **Datalabels zijn alles of niets**: als er één niet past, toont de grafiek er geen, en de
  tooltip geeft nog steeds elke waarde.
- **Meten, niet rekken.** De tekening krijgt de maat van de gemeten breedte, zodat astekst zijn
  echte maat houdt in een smalle tegel.
- **Elke grafiek heeft een `<desc>`** met een leesbare samenvatting: het toegankelijke
  alternatief.
- **Een tegel toont één weergave**: geen wissel tussen de tekening en een tabel, ook niet bij een
  kaart of een diagram. De tooltip en de CSV geven de cijfers; een tabel die de lezer nodig heeft,
  staat apart.
- **Een norm, een doel en een mediaan staan in de CSV als eigen kolom**, met hun naam, ook als
  het getal op elke rij hetzelfde is.
- **Hover verandert nooit de lengte die de waarde draagt.**
- **De nadruk volgt de aanwijzer meteen**, ook waar de tooltip nog wacht. Van teken naar teken
  springt hij; alleen het eerste teken tilt hij met beweging op. De tooltip glijdt mee naar zijn
  nieuwe plek, zodat het oog hem houdt.
- **De tooltip staat vast bij zijn teken**, op de plek die het toetsenbord gebruikt, nooit bij de
  aanwijzer en nooit over zijn eigen teken: ernaast, en op een kaart of heatmap waar dat aan geen
  kant past eronder of erboven. Hij verandert pas als de aanwijzer een ander teken aanwijst. Hij vangt de aanwijzer: hij blijft staan zolang die op het teken of op de tooltip
  staat, en op weg erheen mag de aanwijzer over een buur gaan; elke andere beweging volgt hij
  meteen. Bereikt de aanwijzer hem, dan gaat de nadruk terug naar zijn teken. Escape haalt hem weg zonder de focus te verplaatsen. Op een aanraakscherm laat hij een tik door naar het teken eronder.
- **Een taart rangschikt en vouwt zelf.** Haar delen zijn de onderverdelingen van één variabele:
  de kleur van de spec, of hemelblauw. Het grootste deel is het donkerste, in welke volgorde de
  host ze ook stuurt, en de tinten spreiden over de ladder met het aantal delen en "Overig". Meer
  dan vijf delen worden vier en één "Overig" dat niet klikbaar is: een samengevoegd stuk heeft geen
  plek om naartoe te gaan. "Overig" en de rest van een geheel (`remainder`) staan achteraan:
  "Overig" in de laatste sport, de rest in haar eigen lichtgrijs. De legendatabel volgt de getekende volgorde; zonder
  legendatabel staat de gewone legenda boven de tekening, een item per deel en geen schakelaar.
  Een deel zonder gegevens is geen stuk en staat als "geen gegevens" in de legenda, en het totaal
  noemt wat het mist, zoals bij de treemap; een negatief deel hoort niet bij een geheel en valt
  weg. Is het totaal 0, dan is er niets te verdelen: geen stukken, en de tabel noemt de aantallen
  met een streep als aandeel.
- **Een treemap vouwt op aandeel, niet op aantal.** Ze toont veel delen en hun onderdelen in één
  vlak, dus een deel blijft staan zolang het telt: wat onder 1 % van het geheel blijft, wordt
  samen één grijs "Overig" dat niet klikbaar is, ook binnen een deel, en één klein deel blijft
  zichzelf. De CSV noemt elk samengevoegd deel apart. Een aandeel is er een in het geheel, ook bij
  een onderdeel in de rijen op een telefoon; alleen de tooltip noemt daarnaast dat in zijn deel.
  Het geheel is het kader: de legenda draagt
  alleen de sleutels en schakelt niets uit, en de grafiek noemt zelf het totaal van wat getekend
  is en wat daarin ontbreekt.
- **Onderdelen van een deel delen zijn tint.** Een eigen tint zou een tweede variabele
  suggereren; de maat draagt de waarde en de lijn in de oppervlaktekleur de indeling, dun tussen
  onderdelen en breder tussen delen. Bij twee niveaus is het deel het klikdoel, ook vanuit een
  onderdeel.
- **In de rijen op een telefoon draagt een gekozen rij de omlijning van haar vlak**: het vlakje
  omlijnd, de naam vet, en de vlakjes van de andere rijen stappen terug, in de treemap, de taart
  en de sankey; een rij zonder vlakje krijgt een kader en de vette naam, en stapt niet terug.
- **Een vlak noemt zichzelf zo volledig als past**: naam, bedrag en aandeel, dan kleiner, dan
  zonder aandeel, dan alleen de naam, en als laatste stap de naam afgekapt; waar zelfs dat niet
  past, blijft het vlak leeg. In een treemap zijn er altijd vlakken te klein voor tekst, dus daar
  geldt "alles of niets" niet: de maat is er altijd, de naam waar hij past, de tooltip en de
  CSV geven alles.
- **Een gestapeld vlak toont de onderverdelingen van één variabele** in haar ladder, de eerste
  onderaan en de donkerste, in volle tinten met een lijn in de oppervlaktekleur tussen de lagen.
  Ontbreekt een laag op een punt, dan breken die laag en alles erboven daar af, want hun
  ondergrens is onbekend; de lagen eronder blijven staan en erboven is het gearceerd. De tooltip
  leest de tekening van boven naar onder en sluit af met het totaal, dat ontbreekt zolang een
  getoonde laag ontbreekt. Een gestapelde staaf breekt net zo af; genormaliseerd is zonder het
  totaal geen aandeel bekend, dus dan is de hele staaf gearceerd.
- **Een grafiek houdt haar assen als je iets uitzet**: wat blijft, staat waar het stond, zodat
  het oog alleen ziet wat verdwijnt. Een stapel houdt het geheel als kader.
- **De klassen van een histogram raken elkaar**, omdat de as doorloopt: geen ruimte tussen de
  staven, alleen de scheidingslijn in de oppervlaktekleur, en de labels staan op de grenzen van de
  klassen, niet onder hun midden. Een open laatste klasse ("30+") heeft geen grens om op te staan
  en wordt onder haar midden genoemd.
- **Een histogram kan een tweede set dragen, over de eerste.** Zonder kleur is ze de vergelijking,
  in grijs; met een kleur een tweede variabele. De host kiest per set de vulling en de lijn langs
  de bovenkant van de klassen; de standaard is gevulde staven met de tweede set als trap erover,
  zodat de klassen elkaar blijven raken. Een doorzichtige vulling heeft altijd een lijn, want die
  draagt het contrast. Nooit arcering, want arcering is "geen gegevens"; een ontbrekende klasse
  breekt de lijn af.
- **Een mediaan is een doorgetrokken nadruklijn**, naast de gestreepte van een drempel, elk met
  zijn label naast de lijn. Raken de labels elkaar, dan zakt het rechter een regel.
- **Een trend is een doorgetrokken nadruklijn**, met de vaste sleutel "Trend" in de legenda;
  gestreept blijft van drempel en vergelijking.
- **Een staaf begint bij 0, want haar lengte draagt de waarde.** Een grafiek die een positie
  draagt in plaats van een lengte, zoals het halterdiagram, mag de as inkorten.
- **Voortgang tegen een doel oordeelt niet met kleur.** Elke staaf heeft de kleur van de
  variabele; de gestreepte doellijn en het getal zeggen of het doel gehaald is, zoals de meter
  van een kerncijfer en de halter.
- **Een waarde buiten een ingekorte as staat op de rand, met een afkapteken**: een klein
  driehoekje in de kleur van het punt dat naar buiten wijst. De as blijft zoals de host haar koos;
  de echte waarde staat in de tooltip en de CSV, en een verschil rekent ermee. De
  legenda noemt het teken "Buiten de as" zolang er zo'n punt is. Een punt verdwijnt nooit en de as
  rekt nooit stilletjes op.

**Een sankey toont hoe één aantal door de stappen van een proces stroomt.** Een stap is een
kolom knopen, een stroom een band zo breed als zijn aantal, met één schaal voor alle stappen.
Wat stroomt is één variabele, dus knopen en banden hebben één kleur: de uitkomsten zijn
onderverdelingen, en hun naam en getal zeggen wat ze zijn.

- **Een variabele kleurt niet naar haar uitkomst.** "Afgewezen" in rood en "Toegekend" in groen
  is oordelen met kleur, en het rood leest als een status die het niet is. Ook geen tint per
  stap: de kolom draagt de stap al, en een lichtere kolom leest als minder.
- **Banden van één kleur mogen elkaar kruisen; vlakken van meer kleuren niet.** Waar banden van
  één variabele over elkaar liggen, wordt het donkerder in dezelfde kleur. Vlakken van twee
  variabelen mengen tot een kleur die geen variabele heeft (zie het spinnendiagram).
- **Een knoop is een deel van het geheel, een stroom een deel van zijn bron.** Zo staat het
  aandeel in het label, de tooltip en de CSV, en nergens door elkaar.
- Een ontbrekende stroom is een gearceerde stomp bij de bron, nooit een band van 0, en het doel is
  dan "minstens" het bekende deel. Een kleine stroom houdt een zichtbare band rond zijn echte
  plek; zijn echte getal staat in de woorden. Stromen samenvoegen tot "Overig" doet de host, want
  het verandert de route die hij declareerde.
- De namen staan er altijd: de tekening wordt hoger met de drukste stap. Getal en aandeel zijn
  alles of niets.
- Onder 768 px stelt hij per overgang zijn vraag — waar gaat het heen — met per bron één staaf,
  verdeeld over haar doelen in de tintladder, en een rij per doel eronder als legenda.

**Een kerncijfer op zijn schaal is een KPI, geen grafiek.** De meter is een instelling van
`lintje-kpi`: een halve boog met het getal in de mond, of een balk onder het getal. Een getal dat
niet in de mond past, ook met de tekstgrootte of tekstafstand van de lezer, staat boven de boog,
zoals boven de balk, nooit over de boog. De vulling is de kleur van de variabele, de rest van de
schaal het lichtgrijs van een rest, het doel gestreept in de nadrukkleur. Valt het doel op een eind
van de schaal, dan vervalt het getal van dat eind: het doellabel noemt het al. De vulling oordeelt
niet: of het cijfer goed staat, zegt de trendregel met pijl en woord, zoals bij elke KPI. Een cijfer
zonder meting tekent de schaal en het doel, nooit een lege vulling als nul, en toont een streep zonder
eenheid. Een feit van het ding
dat de lezer bekijkt, een looptijd, een aantal verwerkte regels, is geen KPI maar een vak
(`lintje-cells`).

**Onvolledige perioden.** Een periode die nog loopt, is gearceerd. Als er nog veel van open is,
wordt de reeks afgekapt bij het laatste volledige punt en zegt een peilmomentlijn waar. De assen
houden de volledige periode en schaal, zodat de vorm herkenbaar blijft en een ochtend niet wordt
opgeblazen tot een piek.

**Een raming zet een gemeten reeks voort**, op een lijn of in staven; het is geen eigen soort.
Gemeten en geraamd staan nooit ongemarkeerd naast elkaar. Stippels betekenen raming, en alleen
dat: gestreept blijft van vergelijking en drempel. Een geraamde staaf is open, een geraamd
hoverpunt ook, en de tooltip en de CSV noemen elk geraamd punt zo. De marge rond een raming vult
alleen bij één reeks, of bij de reeks die de lezer in de legenda aanwijst, om dezelfde reden als
bij het spinnendiagram. Met een raming heeft de grafiek één grens: de lijn tussen gemeten en
geraamd, met beide woorden erboven en het geraamde deel op een eigen ondergrond, in donker onder
het oppervlak, zodat de stippels er 3:1 houden. Past het woord van de raming niet rechts van de
lijn, dan staat het een regel hoger, nooit over de lijn of over "Gemeten". Een lopende periode
wordt dan niet gearceerd of afgekapt; de host laat haar weg of rekent haar tot de raming. Een
vergelijking heeft geen raming: haar waarden zijn gemeten. Een schermlezer hoort dat ook: de naam
van de tekening zegt waar het meten ophoudt, zoals ze haar gebeurtenissen noemt, en "raming"
staat bij elke geraamde waarde, niet bij de categorie.

**Gebeurtenissen.** Wat er op een moment gebeurde, is een genummerd vierkantje boven zijn
categorie met een doorgetrokken lijn tot de nullijn, apart van de gestreepte peilmomentlijn; de
reeksen liggen eroverheen. Ze zijn genummerd van links naar rechts, en een vierkantje dat een
ander zou raken, zakt een rij, zodat elk nummer zichtbaar blijft. De tekst staat altijd in een lijst onder de grafiek, ook op een
telefoon, en in de tooltip en de CSV: de tekening alleen draagt de betekenis nooit.

**Klassen** (heatmap, choropleet) krijgen hun grenzen uit de getoonde data, afgerond op stappen
die een lezer herkent. Een host zet de grenzen vast als twee perioden op kleur vergelijkbaar
moeten zijn.

**Op een kaart is een reeks een kleur en een vorm**, en een selectie kan altijd ongedaan worden
gemaakt.

**Een spinnendiagram toont een profiel op één schaal.** De schaal begint in het midden bij 0,
want het vlak draagt de waarde; de ringen zijn veelhoeken in het raster en de spaken zijn de
assen, in de kleur van de nullijn, met hun naam waar ze voorbij de buitenste ring doorlopen. De
cijfers van de schaal staan op één as, omdat alle assen haar delen. Een laag is een lijn met de
vorm van haar reeks op elk hoekpunt, de vergelijking een doorgetrokken grijze lijn, de norm een
gestreepte veelhoek in de nadrukkleur: gestreept is hier alleen de norm, want een gestreepte
vergelijking erover leest als een tweede norm. Vlakken over elkaar mengen tot een kleur die geen variabele heeft:
één laag vult haar vlak, van meer lagen alleen de laag die de lezer in de legenda aanwijst, en
de andere stappen terug. Elk vlak staat er al, ook ongevuld, zodat de nadruk niets opnieuw laat
intekenen; een laag die de legenda uitzet, blijft onzichtbaar staan, en de schaal, de ruimte voor
de waarden en de rijen op een telefoon bewegen niet mee. De tooltip tekent een laag zoals de
legenda: de vorm van haar reeks, een grijze lijn voor de vergelijking, gestreept voor de norm. Een ontbrekende waarde breekt de lijn, laat het vlak vervallen en arceert de spaak.
Onder 768 px wordt elke as een rij staven.

**Een halterdiagram toont één maat op twee momenten, per rij.** Het eerdere moment is een open
ring in het grijs van de vergelijking, het latere een stip in de kleur van de variabele: ze
verschillen in vorm én kleur. De verbinding ertussen oordeelt niet, net als de vulling van de
meter: of stijgen goed is, weet de grafiek niet, en groen of rood zou een oordeel vellen dat de host
niet gaf. De richting staat als verschil met teken in een vaste kolom naast elke rij, ook bij het
kleinste verschil, waar een pijlpunt niet past. De rijen staan in de volgorde van de host; een
ontbrekend moment laat de verbinding en het verschil vallen en arceert de rij. Onder 768 px staat
de naam op een eigen regel boven de halter.

**In een spreidingsdiagram is een reeks ook een kleur en een vorm**: dezelfde vorm die die kleur
op de kaart heeft, met gelijke oppervlakte, zodat geen reeks luider is. Een punt heeft een rand in
de oppervlaktekleur, zodat punten die elkaar overlappen te onderscheiden blijven. Alleen de punten
die de host noemt, tonen hun naam; de rest leest de lezer uit de tooltip of de CSV.

**Een grafiek schrijft een getal zo precies als de host het geeft**: zijn preciesste waarde bepaalt
de decimalen van alle getallen, en een berekende waarde wordt afgerond. De as schrijft de decimalen
van haar eigen stappen en telt alleen gehele getallen als alle waarden geheel zijn.

**Op de kaart begint een schaal bij 0, of bij de laagste waarde als die lager is.** Een punt of een
stroom onder nul heeft geen eigen grootte en staat als de kleinste; het getal staat in de tooltip.

**Een kaart stapelt haar lagen en blijft één kaart.** De eerste laag ligt onder en de laatste
boven, en het toetsenbord volgt de stapel; een choropleet kleurt het land zelf en ligt daarom
altijd onderop. Er is één selectie over alle lagen en één legenda, boven de kaart zoals bij
elke grafiek, met per laag één regel: haar naam — die van de host, anders die van haar soort —
met het vakje van een checkbox ervoor, dat de laag aan en uit zet, dan haar sleutel — of niets,
voor een laag van punten waarvan het getal geen maat is —, dan haar reeksen, elk een schakelaar
zoals in elke legenda, en achteraan "Geen gegevens" als een mark van die laag geen cijfer heeft.
Het vakje van een laag is kleiner dan het vinkje van een formulier: zo groot als de sleutel
ernaast, zodat het de aandacht niet van de data trekt.
Een kleur die in meer lagen dient, staat bij elke laag en schakelt per laag. De sleutel is
dezelfde tekening als de kaart: vijf klassen van 0 tot het maximum, drie cirkels van klein naar
groot met het bereik, of één wig van dun naar dik met het bereik; een cijfer spreekt altijd de
eenheid van zijn eigen laag.
Meer dan drie lagen vouwen op de tegel onder "Nog n lagen"; de vergroting toont alles, en daar
krijgt elke klasse haar bereik en staan de cirkels genest op ware maat met hun getal. Op een
telefoon staat de naam boven de sleutel en krijgen de reeksen een eigen regel. Een vlak dat niet
in de geometrie van de kaart staat, draagt zijn eigen omtrek en is verder een gebied: dezelfde
klassen, gearceerd zonder cijfer, en met focus een ring om zijn vorm, zoals een punt die krijgt.

**Een route is een reeks punten in de volgorde van de host, elk met een rechte lijn naar het
volgende.** De lijn ligt onder de punten, in één kleur met een rand in het oppervlak, met
halverwege elk stuk een pijlpunt in de richting van de route (de host kan die weglaten), en is
geen teken: wat ze zegt, zeggen haar punten, met hun plaats op de route ("punt 3 van 7") in de
tooltip, het paneel, de CSV en voor een schermlezer. Een punt van een route draagt geen cijfer
en is dus nooit "geen gegevens". Een stuk dat niet gemeten maar aangenomen is, zoals een weg die
niet bekend is, is gestippeld: dat is een raming, de enige betekenis van stippels. De legenda
noemt het met het woord van de host, en het punt aan het eind van dat stuk zegt het ook. Zet de
lezer een reeks uit, dan gaan haar punten en blijft de lijn: de weg is dezelfde.

**Een kaart opent op het hele gebied, of op haar data** (`fit`). In beide gevallen houdt de
opening de strook van de knoppen vrij, zoals een entiteitendiagram, zodat geen teken in het
eerste beeld onder een knop ligt. Op een smalle kaart, waar die strook een groot deel van de
breedte is, houdt het hele gebied zijn zoom: de ondergrond en de vormen gaan dan voor, en een
teken dat het toetsenbord bereikt, schuift onder de knop vandaan. Op de data opent ze op de
tekens, tot op straatniveau, en zet de reset haar daar terug; uitzoomen gaat nog altijd tot het
hele gebied. Kiest de host een punt of een vlak, vanuit een lijst naast de kaart bijvoorbeeld, dan
schuift de kaart het naar het midden als het niet vrij in beeld staat, zodat ook de omgeving te zien
is; de focus blijft waar hij is. Een keuze op de kaart zelf ligt al in beeld.

**Een host kiest welke bediening een kaart heeft** (`controls`): zoomen, wiel, slepen, reset,
lasso, cirkel, rechthoek, schaalbalk, overzicht en legenda. Standaard staat alles aan behalve de tekenvormen,
want die zijn alleen zinvol als de host op een gebied filtert. Een vorm is gereedschap: eenmaal gekozen
blijft hij in de hand, een nieuw gebied vervangt het vorige, en hij gaat pas neer met een klik op
de knop, Escape of de reset. Eén vorm is een knop die hem opneemt en neerlegt; bij twee of meer
is het een selectieknop met een hoekje rechtsonder, en opent een klik het menu van de vormen — de
laatst gebruikte aangevinkt en gefocust, zodat Enter meteen verder gaat. Met een vorm in de hand
toont de knop die vorm, primair gekleurd zoals een icoonknop die aanstaat. De selectieknop heet dan
"Stop met selecteren" en is een gewone knop, nooit tegelijk wisselknop en menuknop; één vorm is
een wisselknop die zijn naam houdt. De knoppen staan rechtsboven,
ook op een telefoon alle, op de aanraakmaat op een hogere kaart: knijpen is een gebaar met twee
vingers en uitzoomen moet ook met één. De schaalbalk staat rechtsonder, zonder kader, op een
ondergrond op het oppervlak boven de bronvermelding: een ronde afstand en daarnaast een beugel
zo lang als die afstand op de kaart, zoals op een wegenkaart. Hij meet over het midden van het
zicht. De bronvermelding van een ondergrond staat op het oppervlak in de eigen tekstkleuren, ook
in donker, één regel hoog. Het selectiepaneel staat linksonder, weg van de knoppen en
de schaal; onder 768 px is het een regel onder de kaart, niet op wat net gekozen is.

**Het overzicht zegt waar je bent, op de kaart en in het entiteitendiagram.** Staat niet alles
in beeld, dan staat rechtsonder, boven de schaalbalk, een klein vak met het hele gebied en een
kader voor wat in beeld is. De kaart tekent daarin alleen de omtrek van het land, als lijn, en geen
data, tegels of namen; het diagram een stip per knoop. Een klik gaat er meteen heen, het kader is
te slepen en volgt het zicht; zoomen doet het niet. Het is één stuk dat beide elementen delen, met
één regel voor de ruimte: het staat er alleen als het vrij van de knoppen en het selectiepaneel
past, en hangt af van de maat en de knoppen, nooit van wat gekozen is. Past het niet, dan is het
er niet; het schuift nergens heen. Op een telefoon past het op de kaart niet. Het is bediening: geen
Tab-stop, verborgen voor een schermlezer, niet op papier en niet in de PNG. Helemaal uitgezoomd is het er
niet, ook waar het gebied dan niet in het midden staat. Een teken dat de focus van het toetsenbord
krijgt, komt er niet onder te liggen. Standaard staat het aan; een host zet het uit met `overview` in `controls` op
de kaart en in de `data` van het diagram, en een kaart die niet zoomt of schuift, heeft het niet.

**Een gebied kiezen is een filter van de host.** Een lasso, cirkel of rechthoek kiest wat er
helemaal in ligt: een plaats met haar punt, een vlak of land met zijn hele omtrek, een stroom met
beide uiteinden en zijn boog. Wat de rand raakt, telt niet mee, en tijdens het tekenen licht op
wat erin zou vallen. De kaart stuurt het gebied en de ids — een rechthoek als lasso van vier
hoeken, want in Mercator is een rechthoek op het scherm er een in graden —, en de host bewaart
het gebied in de URL zoals elk filter. Het gebied blijft staan tot de lezer het wegklikt, ook
naast een gekozen mark. Begint de lezer een nieuw gebied, dan valt het oude met zijn paneel
meteen weg, zonder dat de host het hoort; Escape of een druk die de browser terugneemt, zet het
terug zoals het was, en de host hoort alleen het nieuwe gebied. Wie niet sleept, tekent met klikken. Met het toetsenbord zet Enter of spatie op de kaart een
punt in het midden van het zicht, onder een kruisje, en schuiven de pijltoetsen de kaart eronder:
een rechthoek is twee punten, een cirkel een midden en een rand, en een lasso sluit met Enter op
zijn eerste punt. Onderaan staat hoe, per vorm, zolang de vorm in de hand is, in de manier waarop
de lezer werkt: met de aanwijzer, of met de toetsen zolang de focus van het toetsenbord in de kaart
staat. Escape is eerst van het kleinste: het breekt een tekening af, en anders legt het de vorm
neer, met de focus op haar knop. Die Escape is van de kaart zolang de focus in de kaart of nergens
staat. De resetknop zet de kaart terug: het hele gebied, of de data, in beeld
en niets gekozen.

**Leaflet draagt de kaart, het design system tekent de data.** Projectie, verslepen, zoomen en
de tegels van een ondergrond zijn van Leaflet; land, vlakken, punten en stromen tekent het design
system zelf in Leaflets svg, met dezelfde klassen, toestanden en animaties als elke grafiek. Zo is
er één kaart, met of zonder ondergrond. Een ondergrond kan een donkere tegenhanger hebben, een
tweede WMS-kaart als andere laag of op een ander adres; de kaart kiest hem op de modus, in de
browser, en wisselt bij een omslag alleen de tegels. De projectie is Web Mercator, zoals elke
webkaart, ook voor Nederland: op tegelformaat is het verschil met de landsprojectie niet te zien.

**Een kaart is met de muis te verslepen en zoomt rond de aanwijzer: met een dubbelklik, en op
het wiel alleen met Ctrl of ⌘ ingedrukt.** Zonder die toets scrolt het wiel de pagina door en
toont de kaart kort hoe het wel kan; anders zit wie door een dashboard scrolt vast op de kaart.
Een knijpbeweging op een trackpad komt als wiel met Ctrl binnen en zoomt dus ook; een dubbelklik
met Shift zoomt uit. Uitzoomen stopt bij het hele gebied, inzoomen een paar verdubbelingen voorbij
waar de kaart opent. Op een telefoon versleept een vinger de pagina, niet de kaart: knijpen, dubbeltikken en
de knoppen zoomen. De knoppen en de laagkiezer op een kaart tekenen compact, zoals de knoppen van
een balk, en halen hun aanwijsdoel via het klikgebied in de richting waar ze ruimte hebben.

## Iconen

- **Nooit een met de hand getekend icoon, nooit een bewerkt bestand**, behalve een generiek
  bedieningselement dat RVO mist (de lasso, de punaise): dat tekent Lintje als eigen bestand in de
  stijl van zijn set. De regels staan in de [projectregels](../AGENTS.md) (regel 11), de set in
  [`assets/README.md`](../assets/README.md).
- **Een naam zonder bestand tekent niets en het bedieningselement toont zijn Nederlandse label.**
  Dat is een ondersteunde staat: een host mag een bestand weglaten of vervangen en het
  bedieningselement blijft zeggen wat het doet. Een icoon met een label houdt dat label als
  tekstalternatief, ook terwijl het bestand laadt en zonder bestand. Een gat in de set dat nog
  openstaat, is een issue op GitHub.
- **Een icoon in een knop heeft één maat**, ook waar de knop in een veld staat of zelf het veld
  is: de kalender- en klokknop, de periodekiezer, de datumstapper. Alleen het teken vóór de
  invoer, dat zelf niets doet — het vergrootglas van een zoekveld, van vinden en van app-zoeken —
  is een maat groter. In een balk met vaste gereedschappen zijn alle iconen even groot en een maat
  groter dan in een gewone knop: de bovenbalk, de balk van de spelers en die van de documentviewer,
  met de drie puntjes ertussen. Staat er een woord naast het icoon, zoals bij de afspeelsnelheid, dan
  houdt het de maat van een knop.
- **Een icoon op een kleurvlak zegt welk soort ding dit is.** Het vlak neemt een datakleur, op
  naam, één per soort; de pagina kiest welke. Zonder kleur is het vlak neutraal grijs. Het volle
  vlak is de standaard, met wit of bijna zwart erop naar wat de kleur draagt; de tint is de
  rustige variant, voor waar er veel bij elkaar staan. Op de tint heeft het icoon de kleur zelf, en
  in donker de tekstkleur, omdat de kleur daar op haar eigen tint wegvalt. Het vlak is recht in
  beide huisstijlen: het merkt, het is geen bedieningselement.
- **Het vlak draagt zelf de naam van zijn soort**: een schermlezer hoort hem en de muis toont hem
  als tooltip, dus de kleur is nooit de enige drager. Op een aanraakscherm en met het toetsenbord
  is er geen tooltip; daar zegt het icoon het zelf. Een icoon op een vlak zonder naam is een fout van de host.
- **Het is één tekening op vier maten**, van het icoon, de lijst, de kaart, de tegel en de kop van
  een pagina; elk element kiest zijn eigen vaste maat. Een toon — gelukt, let op, mislukt — is de
  badge of de status, nooit dit vlak: vijf datakleuren zijn dezelfde als een statuskleur.
- **Het vlak hoort op het gewone oppervlak.** Op een andere ondergrond verandert het niet: op de
  band van de paginakop in de primaire kleur verliest een vol vlak in een kleur die op de band
  lijkt zijn vierkant, en staat de tint als een licht blokje; in een gekozen rij is de tint iets
  lichter dan de rij. Het icoon blijft leesbaar en de naam blijft. Een rand of een tint die met
  de ondergrond mengt, lost het niet overal op: de rand maakt van het vlak een zegel, de gemengde
  tint verdwijnt op de band.

## Responsief gedrag

Vier breedtes zijn ontworpen en getest: desktop (vanaf 1440), 1024, 768 en 390 px. Daaronder
herschikt alles tot 320 px breed, en tot 320 × 256 (400 % zoom, een telefoon dwars), zonder iets
te verliezen en zonder zijwaarts te scrollen (1.4.10): een lange titel breekt af, een rij knoppen
of een telling loopt door naar een volgende regel, en een element dat zijn eigen plek meet (de
tabel, het zoekveld, de segmenten, de KPI-rij) neemt daar een smallere vorm.

**Onder 768 px wisselt een onderdeel van vorm; het stapelt niet alleen.** Dat geldt voor de
navigatie (een balk bovenaan, het menu als blad van onderen), de filters (een blad, dat de zin van
de filterbalk of de knop van de filterkolom opent), de KPI-rij, de tabel
(identiteit en één meetwaarde) en de heatmap. Tussen de breedtes lopen bedieningselementen door
naar een volgende regel; ze overlappen nooit.

**Wat op een telefoon minder telt, schuift achteraan of klapt in; weglaten is het laatste.** Een
host kiest per item `order-mobile` (alleen de tekening schuift, de lees- en focusvolgorde niet),
`collapsed-mobile` op een tegel (de kop met een knop, de inhoud één tik verder), of `hide-mobile`
en `hide-desktop`. Weglaten is er voor wat de pagina ook anders zegt: een desktop die tot 400 %
inzoomt, krijgt de telefoonweergave, en mag niets missen (1.4.10). Op papier telt de
desktopweergave. Een grafiek tekent zich pas in als hij een maat heeft en in beeld is, ook in een
tegel die openklapt.

**Een sheet die bij een telefoon hoort, sluit als het scherm 768 px of breder wordt** — het menu
van de shell, de lijst van de meldingen, het gebruikersmenu — en geeft de focus aan zijn knop als die blijft staan,
zoals de bel.

**Bij weinig hoogte plakt de actiebalk van een formulier niet**: onder een viewporthoogte van
30 rem — een telefoon dwars, 400 % zoom — staat hij na het laatste veld (1.4.10). Onder dezelfde
grens plakken de vragen en het vraagvak van een gesprek niet, en scrolt een klein venster als
geheel, met zijn kop en alle knoppen.

**Op een telefoon loopt de vastgeplakte actiebalk van rand tot rand**, zonder zijranden, met zijn
knoppen op één lijn met de velden; op zijn eigen plek na het laatste veld is hij de laatste rij van
het formulier.

**Een hoogte naar het venster is die van het zichtbare venster** (`dvh`): de schil, het zijmenu,
de opengeklapte filterzone en een blad. Op een telefoon met een meeschuivende adresbalk valt
anders de onderkant weg.

**Een element dat zijn vorm kiest naar zijn eigen breedte, meet een frame nadat die veranderde.**
Zo verandert zijn maat nooit in de ronde van zijn waarnemer, die de browser anders als fout van de
pagina meldt. Een rij die niet meer past, staat hooguit één frame te breed.

## Beweging

- **Twee curves**: wat binnenkomt, vertraagt; wat vertrekt, versnelt. Een vervaging die heen en
  terug gaat, is de uitzondering: die gaat recht.
- **Eén duur voor interfacebeweging** (`--dur-base`). Elk onderdeel heeft een eigen token dat
  ernaar wijst, zodat er één kan veranderen zonder een component aan te raken. Hoverfeedback is
  korter, en alles wat onder de aanwijzer van kleur, vulling of rand verandert, doet dat met die
  overgang; databeweging (een grafiek intekenen, een waarde optellen) is langer.
- **Een grafiek tekent zich één keer in, als hij in beeld komt**, per soort teken: een lijn van
  links naar rechts, een staaf vanaf de nullijn, een punt vanuit zijn midden, een taart en een
  donut met de klok mee vanaf twaalf uur, in de richting waarin hun punten lopen. Met minder
  beweging staat hij er meteen.
- **Een vak dat openklapt, knipt zijn inhoud af zolang het groeit en niet langer**: daarna hangt
  een popover of focusring eruit. Het wacht alleen op een hoogte die echt beweegt; staat die
  meteen, dan laat het meteen los.
- **Een lange lijst die opengaat, groeit op de plek waar rijen ontbreken**: elke rij die erbij komt,
  groeit en verschijnt op haar eigen plaats, en de keuzes ertussen schuiven mee. Dicht gaat het
  terug.
- **Een teller van ongelezen springt erin als hij verschijnt**, voorbij zijn maat en terug. Een
  nieuw getal in een teller die al getoond wordt, schuift omhoog naar binnen, zoals een KPI-tegel
  doet.
- **Data tekent één keer in**, als de grafiek in beeld komt; terugscrollen speelt het niet
  opnieuw af.
- **Punten groeien één voor één uit hun midden**, op de kaart en in een spreidingsdiagram, met de
  timing van de staven; een referentielijn komt daarna in, met haar label.
- **Wat je in de legenda aan- of uitzet, vervaagt in of uit**; een deel van een stapel of een
  staaf in een groep krimpt of groeit en de rest schuift mee, zodat het oog volgt wat er verschijnt
  of verdwijnt. Een vervaging gaat recht, zonder curve, zodat uit precies in is, achteruit: met
  een curve blijft bij het uitgaan een schim staan. Het tekent nooit opnieuw in.
- **Een keuze beweegt mee**: het vinkje van een checkbox groeit in bij aanvinken en krimpt weg bij
  uitvinken, op de duur van hoverfeedback.
- **De lijn onder een tab glijdt naar de gekozen tab.** Staan er alleen iconen, dan klapt de oude
  naam dicht en de nieuwe open, en schuiven de tabs ernaast mee. De inhoud staat er meteen. Kiest de
  lezer halverwege opnieuw, dan gaat de beweging verder vanaf waar ze is.
- **Een sorteerbare lijst toont zelf de nieuwe volgorde**, zonder lijn of zin erbij: bij slepen
  schuiven de andere rijen opzij zodra de gesleepte rij er de helft van bedekt, omhoog en omlaag
  gelijk, en bij het loslaten staat de volgorde er meteen. Met een tik of een pijltoets schuift de
  rij kort naar haar nieuwe plaats, zodat het oog volgt, en houdt ze haar opgetilde vorm tot ze
  ligt. Een schermlezer hoort wat er gebeurt uit een verborgen live-regio.
- **Een toast valt van boven in beeld en gaat versnellend weg**, vervagend en iets zakkend; pas
  daarna hoort de host dat hij dicht is. Hij komt bovenop de stapel en groeit daarbij iets, en
  verschijnt pas als hij op zijn plaats staat. Gaat er een weg, dan glijden de toasts erboven naar
  zijn plaats en komt de nieuwste opgevouwen toast uit de stapel. Opent de lezer de stapel, dan
  gaat de regel meteen weg en komen de opgevouwen toasts kort na elkaar; de voet verschijnt pas
  als ze liggen, zodat er nooit een toast over de woorden schuift.
- **De focusring is nooit geanimeerd.**
- **Verminderde beweging laat niets weg, alleen de beweging.** Alleen een vervaging blijft, kort;
  al het andere, ook de focusring en een kleur, staat meteen.

## Afdrukken

Een pagina op papier is een document: wat de lezer zag, zonder wat hij bediende. De lezer kiest
staand of liggend; Lintje zet geen paginaformaat.

- **Papier is altijd licht en wit.** De donkere modus geldt alleen op een scherm, en wat onder de
  inhoud ligt (de pagina, de titelband, de filterband) is wit.
- **Lintje drukt zijn eigen kleur af**, ook als de browser achtergronden uitzet: een vulling
  draagt betekenis (een legendavlak, een drempelcel, de huidige pagina). Daarom ligt er onder de
  inhoud geen groot vlak.
- **Papier kent geen telefoonvorm.** Een staand vel is smaller dan 768 px en neemt de vorm van
  768 tot 1024; een liggend vel die van 1024. Een host schrijft zijn eigen telefoonregels als
  `screen and (max-width: 767px)`.
- **Bediening verdwijnt; wat gekozen is, blijft.** Knoppen, menu's, het vraagvak, de actiebalk,
  zoomen, sorteren en bladeren drukken niet af; ook de knopjes in een veld niet (min en plus, de
  kalender- en klokknop, wissen, terugzetten, het kruisje op een chip, de pijlen
  bij een dag of een maand, de voorkeuzes van een periode), terwijl het veld met zijn
  waarde blijft staan; de "Je ziet"-zin, de gekozen tab, de filters van
  een tabelkolom en het aantal rijen wel. Wat dichtgeklapt is, staat open.
- **Niets beweegt.** Elk teken staat in zijn eindtoestand, ook wat nog niet in beeld kwam; een
  kerncijfer toont zijn waarde, nooit de nul waar het van optelt.
- **Een kaart toont op papier het gebied dat de lezer zag**, passend in haar smallere doos, met
  haar schaal daarvoor opnieuw berekend; na het afdrukken staat het schermbeeld er weer.
- **Een tegel blijft op één vel** waar hij past. Een tabel breekt tussen zijn rijen (`breakable`
  op de tegel) en zijn kop staat één keer.
- **Het vel zegt wat het is**: het embleem en de naam van de applicatie staan bovenaan, in plaats
  van de balken. Adres, datum en paginanummers zijn van de browser.
- **Het vel heeft een eigen marge**, ook als de browser er geen geeft: ruim genoeg voor de kop-
  en voetregel van de browser, smal genoeg dat een staand vel de vorm van 768 tot 1024 houdt.
  Balken en inhoud beginnen op die marge, op één lijn.
- **Een plaatje van een grafiek (PNG) volgt dezelfde regel als papier**: wat de grafiek op het
  scherm toont — legenda, astitels, tekening, gebeurtenissen, legendatabel — in de schikking van
  het scherm; tooltip, focus, hover en knoppen niet. Anders dan papier blijft het in de modus van
  de lezer.

## Toegankelijkheid

WCAG AA is de ondergrens, ook waar de huisstijl anders suggereert: houd de identiteit, maak de
kleinste correctie, en leg die hier vast.

- Eerst semantische HTML: `nav`, `main`, `table` met `th` en `scope`, `dl` voor definities.
- **Focus is de ring van de huisstijl**: een lijn van `--focus-width` in `--color-focus` op
  `--focus-offset` buiten de rand, met in die tussenruimte een lijn in de tegengestelde inkt
  (`--color-focus-inner`), zodat de ring op elke ondergrond leest; binnen (`focus-inset`) alleen
  waar buiten zou worden afgesneden, de lichte lijn dan aan de rand. In licht is de ring
  bijna-zwart met wit erin, in donker wit met bijna-zwart erin. Op de eigen vulling van het thema
  (het menu, de band van een hero) is het de inverse ring: wit met de donkere lijn erin. Een vlak
  dat een andere ring draagt, zet `--lintje-focus` en `--lintje-focus-inner`, die overerven in
  alles wat erop staat. Een vlak dat boven de pagina opengaat (menu, venster, paneel,
  toggletip), staat op de grond van de pagina: het zet de haken van een band terug en draagt de
  gewone ring, knoppen en inkt, ook als het uit een band opengaat. Een lijn in een graaf draagt
  dezelfde ring langs de lijn.
- **Wat in een graaf terugstapt, blijft leesbaar**: het icoon en de lijnen vervagen, maar de naam en
  de initialen van een persoon houden 4,5:1 in de secundaire tekstkleur.
- **Een veld is verplicht tenzij het anders zegt**: de optionele zijn gemarkeerd, "(niet
  verplicht)", binnen het label. Geen sterretje.
- **Eén `h1` per pagina**: de naam van de shell, ook onder 768 px. Een paginatitel is een `h2`,
  die van een tegel en het label van een kerncijfer een `h3` ([Een eerste pagina](guides/start.md)).
- **Geforceerde kleuren zijn het palet van de lezer, geen thema**: een component tekent alleen
  opnieuw wat een vulling of een schaduw droeg, in systeemkleuren: een knop die aan staat een
  rand in `Highlight`, of een vlak in `Highlight` met `HighlightText` als alleen de vulling hem van
  zijn buren onderscheidt; een icoon uit een bestand de tekstkleur van zijn ouder.
- **De foutrand van een veld neemt `--color-error-line`**, net als een ander foutteken: in de
  foutstaat is die rand de enige omtrek van het veld, en `--color-error` haalt in donker geen 3:1.
  Die rode vulling blijft voor wat er witte inhoud op zet, zoals een badge.
- Elke grafiek heeft een `<desc>`, elke tabel een `<caption>`.
- **Wat vaak verandert, wordt niet uit de lijst zelf voorgelezen.** Streamende tekst, een
  takenlijst en een waarde die optelt, worden uitgesproken vanuit een live-regio ernaast, in hele
  zinnen.
- **Nog niet geladen is iets anders dan leeg.** De eerste waarde die de host een lijst geeft, al
  is het `[]`, is het laden en wordt niet voorgelezen; elke wijziging erna wel, ook de eerste rij
  in een lijst die leeg laadde.
- Een waarde die animeert, houdt haar eindwaarde in de toegankelijkheidsboom.
- Tekst die met CSS `content` getekend wordt (een regelnummer, een placeholder), heeft een leeg
  alternatief, `content: … / ''`; wat een lezer ervan moet horen, staat in de markup
  (`aria-placeholder`).
- **Een lijst zonder opsommingsteken zegt `role="list"`**, tenzij ze in een `nav` staat:
  `base.css` haalt de tekens van elke lijst, en WebKit noemt haar dan geen lijst meer.
- **Tekst die met een beletselteken is afgekapt, staat nooit alleen in een tooltip**: waar geen
  aanwijzer hem toont — onder 768 px, zonder hover, onder de focus van het toetsenbord — loopt hij
  door op een volgende regel. Tekst die geen focus kan krijgen en geen tooltip heeft, kapt nooit
  af: hij loopt altijd door. De uitzondering is het label van een tab onderaan (`mobile-tabs`):
  één regel van 12 px, afgekapt, want een tweede regel past niet in de balk; het hele woord is de
  naam van de tab, en de ontwikkelbuild waarschuwt, zodat een host een label op één kort woord
  houdt.
- **De tekstafstand en de lettergrootte van de lezer krijgen ruimte** (1.4.12, 1.4.4): een rij
  waarin tekst afbreekt, wordt zo hoog als die tekst, met haar vinkje, icoon of greep op de eerste
  regel, en wat een element zelf meet — de assen en labels van een grafiek, of een rij stappen
  past — meet met de lettergrootte en de letter- en woordafstand van wat het tekent.
- **Een woord dat langer is dan zijn regel, breekt af.** Een samenstelling of een bestandsnaam
  schuift nooit onder een knop, en maakt nooit een venster, tegel of pagina breder dan zijn plek.
- **Wat verdwijnt terwijl de focus erop staat, geeft de focus eerst door**: een toast terug naar
  waar hij vandaan kwam (anders `<main>`), een gesloten mededeling naar de volgende stop op de
  pagina, "Alles gelezen" naar de eerste melding. Een rij in een boom die de host dichtvouwt of
  weghaalt, geeft de focus aan de dichtstbijzijnde tak die nog staat, anders aan de stop van de
  boom. Een element dat leeg raakt en zelf niets zichtbaars overhoudt, vraagt eerst de host met
  een event dat hij annuleert om de focus op zijn eigen doel te zetten; anders gaat de focus
  naar de statusregel die zegt dat het leeg is. Een venster waarvan de opener weg is, geeft de
  focus bij het sluiten aan `<main>` van de shell, zoals de skiplink (`focusContent()`). Zonder
  genoemde buur gaat de focus naar de volgende stop na wat verdwijnt, nooit naar `body`
  (`passFocus()`). Neemt de andere weergave bij 768 px de knop met de focus weg, dan landt de
  focus in hetzelfde element: op dezelfde knop in de nieuwe weergave, anders op zijn eerste stop
  (`landFocus()`, via `MediaController`).
  Haalt nieuwe `data` de rij of tab met de focus weg, dan gaat hij naar wat nu op die plek staat,
  anders naar de laatste; in een rij tabs naar de gekozen tab. Staat de lezer intussen in een ander
  veld, dan blijft de focus daar.
- **Een sessie die verloopt, waarschuwt minstens 20 seconden vooraf** en wordt met één knop
  verlengd (WCAG 2.2.1): in een `lintje-dialog alert persistent`, waarin Escape en de achtergrond
  niets doen omdat de sessie hoe dan ook afloopt.
- **Een sneltoets van één teken kan uit** (`/`, `?`) met `setCharacterKeys(false)`,
  onthouden per browser, met de schakelaar in het overzicht van de sneltoetsen. Een combinatie met
  Ctrl, Alt of Cmd werkt altijd.
- **Een klik of tik handelt bij het loslaten op hetzelfde doel** (2.5.2): bij het indrukken
  onthoudt een element alleen waar gedrukt is, en houdt het zo nodig de focus vast. Loslaten
  naast het doel of een `pointercancel` (een vinger die gaat scrollen) breekt af en laat alles
  staan zoals het was; een opgetilde verdeling of een rij in de hand blijft opgetild. Een sleep
  telt bij het loslaten.
- **De popup van een veld sluit als de focus het veld verlaat**, zodat hij nooit het volgende veld
  bedekt; gesloten met Escape of met zijn eigen actie, geeft hij de focus terug aan het veld.
- De optie waarop de toetsen van een lijst staan (`aria-activedescendant`), draagt de focusring
  binnen haar rij: haar vulling alleen haalt ongeveer 1.1:1. Ook een aanvulling in het vraagvak;
  een rij onder de aanwijzer houdt alleen de vulling.
- **Een scrollvak dat het toetsenbord moet bereiken, is een Tab-stop met een rol en een naam**
  (2.1.1): Safari geeft een scroller er zelf geen. Een codeblok heet "Codeblok", ook een `pre` in
  de html van `lintje-prose`; een tabel in lopende tekst heet "Tabel"; een tegel die zelf scrolt,
  draagt haar titel. De ring staat erbinnen. Een codeblok of tabel in `lintje-prose` is dat alleen
  zolang hij zijwaarts scrolt, en volgt de breedte van het scherm: een blok dat past, is geen stop
  en geen gebied. Twee die scrollen, heten verschillend ("Codeblok", "Codeblok 2").
- **Een breed blok in lopende tekst scrolt in zijn eigen vlak**, nooit de pagina: een codeblok
  zelf, een tabel in een omhulsel (`lintje-prose__table`), omdat een tabel niet tegelijk de kolom
  kan vullen en kan scrollen. Het element zet het omhulsel er zelf omheen; een pagina met
  `prose.css` schrijft het zelf.
- **Een verborgen label blijft binnen zijn element.** Een `.visually-hidden` staat buiten de flow
  en hangt aan het dichtstbijzijnde gepositioneerde blok. Dat blok ligt in het element dat hem
  tekent (zijn `:host` of het blok eromheen), en binnen elk blok van dat element dat afsnijdt of
  scrollt. Anders ontsnapt het label aan een tegel of venster dat scrollt, en wordt de pagina
  hoger. Geen algemene regel op `.visually-hidden` of op elke `:host`: een vaste plek of een hoek
  bovenaan zet het label ver van zijn tekst, waar een schermlezer op een aanraakscherm heen
  springt. En wat bewust aan een ouder hangt, zoals de teller van het tekstvak in de vertaler,
  zou verschuiven. De stijlgids controleert het voor elk specimen.
- **De focusring is aan alle vier de kanten heel**: een scrollvak houdt de ring van wat erin staat
  vrij, en een deel dat tegen zijn buur ligt (een segment, een helft van een gesplitste knop) ligt
  met de focus boven die buur. Bij twee handvatten op één balk staat de ring om het handvat met de
  focus, niet om de balk.
- **Een lijst losse tekstlinks heeft doelen van minstens 24 px** (2.5.8), in de linklijst, de voet
  en de foutsamenvatting: zo'n link staat niet in een zin.
- **Een dag die niet gekozen mag worden, kiest na een klik niets, maar wordt de Tab-stop**: de
  pijltoetsen rekenen vanaf de dag met de focus (2.4.3).
- **Een mark van een grafiek of kaart tekent na een klik geen kader.** Chromium geeft een
  SVG-element met `tabindex` zijn eigen outline, ook zonder `:focus-visible`; `:focus` zet die af,
  en de ring blijft die van het toetsenbord.
- **Een live-regio wordt leeg getekend en krijgt haar woorden een frame later** (tegel, laadring,
  toast): een regio die samen met haar tekst wordt ingevoegd, wordt niet voorgelezen. Zo gaat elke
  melding, ook dezelfde twee keer na elkaar: de regio staat er al, wordt leeg en krijgt de woorden
  een frame later.
- **Wat verandert waar de focus niet staat, zegt een live-regio**: de nieuwe waarde na − of +, de
  beschrijving van de gekozen optie, een verbinding die wisselt. Een bedieningselement zegt alleen
  wat de lezer zelf deed, niet een waarde die de host zet; de eerste keer tekenen zwijgt.
- **Iets wordt één keer gezegd**: wat de focus krijgt, is geen live-regio — de focus is de
  melding (de foutsamenvatting is een groep met haar kop als naam); een tweede kopie van een
  tegel begint met een lege regio; een naam bevat niet de waarde die het element ook als waarde
  zegt.
- **Wat niet geopend kan worden, zegt dat in woorden die je ziet**: een menurij zonder pagina
  zegt "niet beschikbaar" in kleine tekst onder het label, in het zijmenu, het telefoonmenu en een
  submenu; een rij zonder toegang heeft overal het slotje. Op het paginavlak staan zo'n item en
  zijn woorden in het gedempte grijs (`--color-text-muted`), dat als tekst 4,5:1 haalt. Alleen in
  de navigatiebalk en de tabbalk is een item zonder pagina enkel gedempt: woorden ernaast maakten
  de balk onrustig. In de tabbalk staat het slotje op de hoek van het icoon, waar anders de badge
  staat. Een schermlezer hoort het één keer; in de balk, de tabbalk en de ingeklapte rail is het
  verborgen tekst. `aria-disabled` op een gewoon element zegt niets.
- **De naam van een bedieningselement is wat je ziet, en het zegt zijn staat één keer** (2.5.3):
  zijn woord, of de naam in zijn logo, zonder `aria-label` dat het vervangt en zonder tooltip die
  het herhaalt. Alleen wat geen woord toont, een icoon of een logo zonder naam, krijgt een naam in
  eigen woorden; een tooltip mag zeggen wat het doet ("Naar de startpagina"). Een knop die zijn
  woord wisselt ("Menu", "Sluiten"), heeft geen `aria-expanded`; een knop met een vast woord
  ("Filters") wel.
- **Een knop die initialen toont, begint zijn naam met wat te zien is** (2.5.3): het
  gebruikersmenu in de balk heet "JV, menu van J. de Vries", het rijtje personen "AB SY MJ +3,
  Meelezers: A. Bakker, …". Zonder initialen is het alleen de naam.
- **Een venster, een dialoog en een lade hebben altijd een naam**: zonder titel noemen ze zich
  "Venster", "Dialoog" of "Zijpaneel", tekenen ze geen lege kop en waarschuwt de ontwikkelversie.
- **Een sluitknop zegt wat hij sluit**: "`<titel>` sluiten", zonder titel met de naam van het
  venster ("Dialoog sluiten", "Venster sluiten", "Zijpaneel sluiten"), zoals een blad, een toast
  en een mededeling.
- **Een paneel met gereedschap is een disclosure, geen menu** ("Weergave", "Delen"):
  `aria-expanded` zonder `aria-haspopup`, Tab loopt erdoorheen en sluit het bij het verlaten, en
  Escape of een afgerond item geeft de focus terug aan zijn knop.
- **Een knop die een pop-up opent, noemt hem**: naast `aria-haspopup` en `aria-expanded` wijst
  `aria-controls` naar de pop-up zolang die open is, bij een menu, een lijst, een kalender en een
  dialoog evengoed.
- **Een werkbalk is één Tab-stop**: de pijlen lopen rond langs zijn knoppen, ook langs een die
  niet kan, en Tab komt terug op de laatst gebruikte. Een rij knoppen met elk een eigen Tab-stop
  is een `group` met een naam, geen `toolbar`.
- **Een lijst onder een veld stopt aan haar randen**: pijl omlaag op de laatste optie en pijl
  omhoog op de eerste blijven staan, Home en End gaan naar de eerste en de laatste, zodat een
  schermlezer hoort dat de lijst ophoudt. Zo doen de combobox, de tags, het tijdveld, app-zoeken
  en de aanvullingen van het vraagvak. Een menu en een werkbalk lopen rond.
- **Een veld dat een lijst of kalender opent, opent ook met de pijltjes**: een veld dat zelf een
  knop is (de meerkeuze, de periodekiezer) met pijl omlaag of omhoog, met of zonder Alt, net als
  met Enter en spatie; een tekstveld met een kalender of tijden met Alt+pijl omlaag, zodat de
  pijlen in de tekst blijven werken. De focus gaat het paneel in. De select doet wat de browser
  doet.
- **Een ingedrukte knop (`aria-pressed`) toont dat hij aan staat** met de primaire vulling en haar
  rand, ook onder een aanwijzer; uit is hij plat. Een gekozen voorstel in de strook van het
  gesprek is de uitzondering: het staat in een zin van waarden en leest als een term, met de tint
  en de lijn van een term.
- **Escape geeft de focus alleen terug vanaf waar die was**: een paneel of submenu dat het sluit,
  zet de focus terug op zijn knop alleen als de focus erin of op die knop stond, nooit vanaf
  elders op de pagina.
- **Onder 768 px houdt de tabel elke kolom binnen bereik** (1.4.10): een rij toont haar identiteit
  en één meetwaarde, haar rijmenu, en een knop die de andere kolommen eronder opent als
  beschrijvingslijst; "Sorteren" sorteert op elke kolom. Een cel bewerken blijft voor de bredere
  tabel. De naam neemt wat de meetwaarde en de knoppen overlaten, maar nooit minder dan ongeveer
  tien tekens of zijn langste woord: een woord breekt niet af. Past de tabel dan niet in zijn
  tegel, dan scrolt hij daarin zijwaarts, zoals de brede tabel.
- **Een vastgeplakte balk bedekt nooit de focus** (2.4.11): wat aan een rand van de scroller plakt,
  houdt de ruimte die het bedekt vrij als `scroll-padding`, en de scroller houdt per rand de
  grootste vrij, nooit minder dan wat de host er zelf zette. Zo doen de balk van de shell met de
  tabrij van de paginakop en de filterbalk eronder, de tabs onderaan, de actiebalk van het
  formulier, de vastgeplakte vraag en het vraagvak van het gesprek, een toast die blijft staan,
  en een eigen balk van de host met
  `data-sticky`, die de shell meet. Wat onder de balk van de shell plakt (de zin van de
  filterbalk, de vraag van het gesprek), plakt onder de tabrij van een paginakop met tabs, en meet
  zijn ruimte opnieuw zodra die lijn verschuift. De selectiebalk van de tabel plakt daar ook, en
  onder de zin van de filterbalk als die er staat; in een venster plakt hij aan de bovenrand van
  de inhoud. De foutsamenvatting scrolt een veld naar het midden. Een element
  waar de focus toch onder belandt, scrollen de actiebalk, de toast en de selectiebalk van de tabel
  van zich vrij, met rand en al. Een toast staat boven wat verder onderaan plakt, nooit eroverheen;
  boven de tabs ook, behalve als een blad ze bedekt. Over een open venster ligt hij wel heen,
  maar nooit over zijn voet. Een paneel dat over de pagina ligt (de vastgezette, opengeklapte filterzone, de
  opties van het vraagvak) sluit zodra de focus het verlaat en laat de focus waar hij heen ging;
  Escape sluit het met de focus op zijn knop.
- **Een grafiek is ook met het toetsenbord te lezen.** Haar tekening neemt de focus en de
  pijltoetsen lopen langs de categorieën met de tooltip, die een live-regio uitspreekt; Escape
  verbergt een tooltip. De tekening is een afbeelding, of een groep met haar beschrijving als naam
  zodra een teken een knop is; in een groep zijn de getekende namen en getallen verborgen voor
  een schermlezer, want de knoppen zeggen ze al. Een teken met focus krijgt zijn ring buiten een opening van 1 px in
  het oppervlak, zodat een oranje teken zijn ring houdt; op een kaart, waar tekens elkaar raken,
  ligt het met die ring boven alle andere en toont het de tooltip van de aanwijzer, bij het teken. De nullijn, de arcering en de rand van
  een kaartgebied met een cijfer halen 3:1; aangrenzende tinten worden gescheiden door een lijn in
  het oppervlak; een donkergele lijn krijgt een rand in haar donkere goud; een label op een vulling
  neemt de tekstkleur van die vulling; een gedimd teken of een uitgeschakelde reeks vervaagt zijn
  kleur, nooit zijn woorden of de ring van de focus.
- **Een teken dat doorklikt, is een vol aanwijsdoel** (2.5.8), zonder dat de tekening verandert:
  een tik naast een smal teken kiest het dichtstbijzijnde binnen een halve `--h-target`, in het
  spreidingsdiagram en tussen de staven; een stroom op de kaart vangt de aanwijzer op een
  onzichtbare lijn van `--h-target-text`; de rij in de legendatabel van een taart opent wat haar
  punt opent. Een gekozen cel tekent haar keuze binnen de cel, zodat de focusring erover blijft.
- **In een heatmap is het rooster één Tab-stop**: links en rechts lopen door een rij, omhoog en
  omlaag door een kolom, Home en End gaan naar de eerste en de laatste cel, ook langs een lege
  cel ("geen meting"); Enter of spatie kiest de cel. Een cel die doorklikt, blijft een eigen
  Tab-stop, zoals een markering.
- **Een entiteitendiagram is één Tab-stop met zijn teller erna**: de gekozen knoop, anders het
  middelpunt. De pijlen gaan naar de buur die het meest in hun richting ligt, Home naar het
  middelpunt, Enter kiest en Escape maakt het ongedaan. Elke knoop is een knop met haar naam en
  haar soort; een knoop die met de focus verdwijnt, geeft die aan de knoop die hem inklapte, het
  eerste lid van de groep die openging, anders het middelpunt.
- **Een knoop buiten het licht vervaagt zijn icoon en zijn lijnen, nooit zijn naam**:
  die neemt de gedempte tekstkleur, die 4.5:1 houdt. Het ontwerp liet de hele kaart terugstappen;
  dat zou haar naam onder de ondergrens brengen.
- **Een label op een vulling neemt de inkt die op die sport van de ladder 4.5:1 haalt**, wit of
  bijna-zwart, uit één tabel per kleur en per sport. Een sport waar geen van beide dat haalt,
  draagt geen label: de tooltip en de CSV noemen het. Een gedimde sport heeft een tweede tabel,
  één inkt voor beide modi: de tekstkleur, anders bijna-zwart, anders geen label.
  Waar een label op een band ligt (de rechte strook na een middelste stap van een sankey), neemt
  het aandeel altijd de gewone tekstkleur: op de tint van een lichte band haalt gedempt geen
  4.5:1.
- **Een bewerking ter plekke houdt haar toetsen**: Enter en Escape tellen alleen in haar veld,
  niet op haar knoppen, en haar Escape beëindigt de bewerking en verder niets. Beëindigd, geeft
  ze de focus aan haar rij of cel.
- **De toevoeging van een alleen-lezen veld draagt haar tekst in de tekstkleur**, zoals het veld
  zelf: het gedempte grijs haalt op haar donkerdere vlak in donker geen 4.5:1.
- **Een element met een naam in eigen woorden houdt wat zijn label zegt**: een greep, knop of
  popup waarvan de naam als tekst wordt opgebouwd, draagt "(niet verplicht)" en het "afwijkend
  van standaard" van de stip zoals het label doet (`labelText` in
  `components/inputs/shared/input.ts`).
- **De terugzetknop van een veld noemt het veld na zijn eigen woorden**: "Terugzetten naar 2 tot
  12, Leeftijd", het label in verborgen tekst, zodat de naam begint met wat er staat (2.5.3).
- **Een natief veld in een formulier draagt zijn fout zelf**: naast `aria-invalid` de melding als
  `aria-description`, want `aria-describedby` reikt niet tot in de shadow root van het formulier.
  Is de fout weg, dan krijgt het veld de beschrijving van de host terug.
- **Een live-regio die zinnen uitspreekt, is `aria-atomic="false"`**: een nieuwe zin wordt los
  voorgelezen; vervangen tekst, niet voortgezet, wordt vanaf het begin uitgesproken.
- **Een zwevend paneel aan een knop sluit als de focus het verlaat** (een menu, de bel, de
  linkdialoog, Weergave en Delen, het kolomfilter en de kolomkiezer van een tabel): Tab voorbij
  zijn laatste stop sluit het en gaat verder vanaf zijn knop, een focus elders blijft daar, en een
  klik op wat erin geen focus neemt, houdt het open. Een druk naast een popover of naast de lijst
  of het paneel van een veld sluit dat en komt aan op wat de lezer aanwees, dat de focus krijgt:
  geen sluier vangt hem. Een veld dat uitgeschakeld wordt, sluit zijn lijst of paneel. Een popup-dialoog (het kolomfilter, de
  kolomkiezer) neemt bij het openen de focus naar zijn eerste veld, en Shift+Tab voorbij zijn
  eerste stop sluit hem ook. Escape in een popover is eerst van zijn element (een opgetilde greep
  zet zijn rij terug), dan van de popover.
- **Onder 768 px volgt de CSS van de shell, de tabel en de filterzone hun mediacontroller**
  (`is-phone`, op een host `:state(phone)`), niet een mediaquery: WebKit past een mediaquery in een
  shadow root na het verkleinen van het venster niet opnieuw toe, terwijl het sjabloon al op
  `MOBILE` wisselt.

**Correcties op de huisstijl.** De twee tinten van de primaire kleur in de donkere modus (zie
[Donker](#donker)); `--color-link-on-status`; de lijnkleur van een statusteken (`--color-*-line`),
de statuskleur bijgesteld naar 3:1 op haar eigen tint; de tekstkleur van een statuswoord
(`--color-error-text`, `--color-success-text`), bijgesteld naar 4.5:1 — lichter in donker, het
groen ook donkerder in licht; de donkere rand van een lichte datakleur als lijn of teken; tekst
op de sequentiële reeks vast op bijna-zwart of wit in beide modi; de tekst van het omgevingslabel
is bijna-zwart waar wit op het accent geen 4.5:1 haalt; geel is nooit een lijn of tekst: een los
teken in de toon "let op" neemt de lijnkleur van "aandacht", en een gele vulling staat alleen
naast een woord.

**Geaccepteerde tekortkomingen.** Geen ervan draagt op zichzelf betekenis; elk gaat samen met een
glyph, een getal of een woord.

- De datakleuren rood, violet, donkergroen, paars, robijnrood, donkerbruin en donkerblauw halen
  geen 3:1 op het donkere oppervlak, paars daar nagenoeg niet zichtbaar.
- In het thema `defensie` haalt de lijn onder een herkende term geen 3:1 in licht.
- De omlijning van een zwevende sheet in donker haalt geen 3:1.
- In het thema `defensie` haalt alles wat in `--primary` tekent geen AA: witte tekst op het
  oranje van het menu en de footer is 3.2:1, onder de 4.5:1 die WCAG voor gewone tekst vraagt, en
  de tweede regel van het menu (82 % wit) 2.6:1; wit op de oranje vulling van de primaire knop,
  de kopieerknop en de badge `busy` is 3.22:1 (de hover in
  donker 2.80:1); een link en accenttekst op wit zijn 3.22:1, en de gekozen optie van
  `lintje-segmented` 2.81:1. Het wacht op een donkerdere vulling voor dat thema.

## Hergebruik, variant of nieuw

- **Hergebruik** als de betekenis en de vorm bestaan. Verreweg het vaakst.
- **Voeg een variant toe** — een property op de bestaande component — als de betekenis dezelfde
  is en de situatie verschilt: compact, een telefoon, een extra staat. Nooit een kopie onder een
  andere naam.
- **Bouw een nieuwe component** alleen als de betekenis nieuw is en meer dan één pagina hem nodig
  heeft. Hij gaat in `src/components/`, met tokens in plaats van vaste waarden, en in de
  styleguide.

Een bouwsteen bestaat omdat meerdere tags hem nodig hebben, niet omwille van de abstractie.
