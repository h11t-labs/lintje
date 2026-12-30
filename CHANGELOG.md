# Changelog

Wat er veranderde, per versie, de nieuwste bovenaan. Elke pull request, ook een kleine, schrijft
zijn regel in een eigen bestand in [`changes/`](changes/), `<nummer>-<titel>.md`, met zijn nummer
erachter: `(#12)`; `npm run release` zet ze hier bij elkaar. De opzet volgt
[Keep a Changelog 1.1.0](https://keepachangelog.com/en/1.1.0/) en de versies
[Semantic Versioning](https://semver.org/lang/nl/): de kopjes zijn de zes soorten van Keep a
Changelog in het Nederlands (Toegevoegd, Gewijzigd, Verouderd, Verwijderd, Opgelost, Beveiliging).
`src/types.ts` en de attributen, properties en events van de tags zijn het contract: er één
hernoemen of verwijderen is een brekende wijziging en begint hier met **Brekend:**.

## [Unreleased]

## [0.30.3] - 2026-12-30

### Toegevoegd

- Voor wie aan Lintje zelf werkt: `npm run build:categories` genereert de categorie-ingangen uit de
  indeling en de tagdefinities. (#630)

### Gewijzigd

- De gegevenstabel berekent de kolommen, rijen en selectie één keer per render voor de tegel en het vergrote venster samen. (#635)
- De filterbalk en filterkolom delen de bediening van vijf filtersoorten. (#634)
- De filterkolom berekent de resterende selectie pas bij het verwijderen van een chip. (#632)
- Een uitvergrote tabel sorteert en groepeert de rijen één keer voor de tegel en het venster samen. (#631)
- De centrale bundel registreert de componenten via hun bestaande exports, zonder dubbele imports. (#629)

### Opgelost

- De filterbalk en filterkolom tonen de gekozen tekstuele stap van een schuifregelaar. De balk behoudt ook twee kort na elkaar gemaakte keuzes. (#633)

## [0.30.2] - 2026-12-30

### Gewijzigd

- De ontwikkelpakketten zijn bij, met Babel 8 in `npx lintje check`; voor wie Lintje gebruikt
  verandert er niets. (#627)
- `lintje-language-nav`: een taal openen in een nieuw tabblad stuurt geen `lintje-language-change`.
  (#625)
- `lintje-chat-composer`: `text` wordt leeg na verzenden, zodat de host dezelfde tekst opnieuw kan
  zetten. (#625)
- `lintje-announcement`: een gesloten mededeling zonder `announcementId` komt terug als de host `data`
  leegmaakt en daarna opnieuw zet. (#624)
- `lintje-log-viewer`: tekst selecteren in een regel telt niet als klik op die regel. (#624)

### Opgelost

- Grafieken met liggende balken (`horizontal-bar` en `target-progress`): namen, getallen en "geen
  gegevens" staan op het midden van de balk; ze stonden 1 px te laag. (#626)
- Grafieken: een radar zonder ruimte naast zijn namen toont rijen, de gekozen heatmapcel blijft
  gekozen als het rooster draait of groeit, en totalen, koppen en legenda kloppen. (#625)
- `lintje-data-table`: "Alles selecteren" laat een vastgezette keuze staan, en een hernoemde kolom
  heet ook in de kolomkiezer zo. (#625)
- Invoer: een getalveld weigert tekst die geen getal is, twee grepen op één stap zijn weer uit elkaar
  te slepen, en plakken in `lintje-tag-input` vervangt de geselecteerde tekst. (#625)
- `lintje-form-section` en `lintje-repeater`: een veld dat later in een uitgeschakelde groep komt,
  gaat ook uit en krijgt bij vertrek zijn toestand terug. (#625)
- `lintje-stepper` meet opnieuw als de stappen veranderen. (#625)
- Een icoon dat door een netwerk- of serverfout niet laadt, wordt later opnieuw gevraagd. (#625)
- Een speler meldt `lintje-pause` als `src` tijdens het spelen wisselt. (#625)
- `lintje-document-viewer`: een nieuwe pagina begint bovenaan, en `page` blijft staan tot de pagina's
  er zijn. (#625)
- `lintje-log-viewer`: "1 regel", ruimte voor lange regelnummers, en een niveaukeuze die op een smal
  scherm past. (#625)
- Een open venster of blad dat in de pagina wordt verplaatst, houdt focus, Escape en scrollslot; één
  Escape sluit één venster. (#625)
- Een blad dat halverwege omkeert, gaat verder van waar het staat. (#625)
- `lintje-tabs` laat pijltjes met Alt, Ctrl of Cmd aan de browser, en `lintje-app-search` kiest niets
  op de Enter die een samengesteld woord afsluit. (#625)
- Lange woorden en bestandsnamen breken af in plaats van uit hun vak te lopen, zodat in een dialoog
  op een telefoon de sluitknop in beeld blijft. (#624)
- `lintje-timeline`: de as springt niet opzij bij "Vandaag", en liggend vallen momenten, labels en
  groeiende inhoud niet over elkaar. (#624)
- Grafieken: een trendlijn, het getal naast een horizontale staaf en het laatste label van de as
  blijven binnen de grafiek. (#624)
- KPI, dumbbell, filterzin en chip tonen getallen in Nederlandse notatie, zonder "undefined". (#624)
- `lintje-data-table`: tekst selecteren opent de rij niet, een filter zonder wijziging houdt de pagina
  van de host vast, en een tabel die breder wordt is met het toetsenbord te scrollen. (#624)
- Sorteerlijst, diagram en kaart houden de goede rij, knoop en laag vast als de data verandert. (#624)
- Een keuze die de host weigert springt terug, en dezelfde invoer werkt opnieuw nadat de host het
  veld leegmaakte. (#624)
- De teksteditor plakt alinea's uit Google Docs als alinea's en meldt zonder bewerking geen
  wijziging. (#624)
- `lintje-form`: een concept weggooien wist ook velden buiten `values`, en een weggehaald veld
  verdwijnt uit de foutsamenvatting. (#624)
- Chat: aanvullen verdubbelt geen woorden en laat Shift+Tab, Shift+Enter en Ctrl+Enter met rust.
  (#624)
- Een speler houdt de positie die samen met `src` is gezet, en het logvenster telt oude regels niet
  als nieuw. (#624)
- Verdwijnt het element met de focus, dan gaat de focus naar wat er nu op die plaats staat, en focus
  wordt niet uit een ander veld getrokken. (#624)
- Een popover en een submenu gaan mee als hun inhoud breder wordt, en een element dat in de DOM
  wordt verplaatst houdt zijn toestand. (#624)
- Grafieken: assen en labels tonen de decimalen die de waarden nodig hebben, een deel van 100%
  tekent een volle taart of ring, een deel van 0 wordt niet getekend, en voortgang ver boven het
  doel blijft in de tegel. (#623)
- Kaart: waarden onder nul staan op de goede plaats in de schaal en in de legenda. (#623)
- `lintje-data-table`: Shift+klik selecteert een reeks, ook over groepen en in Firefox, een open cel houdt haar
  tekst en focus als de data ververst, en de selectiebalk plakt direct onder de balk erboven. (#623)
- `lintje-multiselect`, `lintje-date-range` en `lintje-range` versturen in een gewoon formulier de
  keuze die net is gemaakt, een leeggemaakte `lintje-combobox` blijft leeg, en `lintje-select`
  toont zijn waarde ook als de opties tegelijk veranderen. (#623)
- Een andere tab in de tabbalk opent in één tik als er al een paneel open staat. (#623)
- Enter in het zoekveld van de applicatie zoekt eerst de term die er staat, en een speler stopt als
  zijn `src` leeg wordt. (#623)
- Een formulier dat de host vanuit `lintje-change` verstuurt, bevat de nieuwe waarde van het veld.
  (#623)

## [0.30.1] - 2026-12-27

### Opgelost

- Voorbeeld Transcriptie: de zoekbalk en de kolom Sprekers beginnen op het kader van de tegel, in
  plaats van erboven. (#618)

## [0.30.0] - 2026-12-25

### Toegevoegd

- `lintje-radio-group` en `lintje-checkbox-group` tekenen het `icon` van een optie voor haar label,
  verborgen voor een schermlezer. De varianten `lines` en `cards` tonen het, `tags` niet. (#616)
- `lintje check --coverage` controleert pagina’s en toont welke datatoewijzingen het kan
  toetsen. Elke pull request toont de wijzigingen in het publieke contract. Chromium
  controleert de gegevens en events van de voorbeelden ook na interacties. (#615)
- `GroupedBarSeriesData`: een reeks van een grafiek met gegroepeerde staven kan `comparison` zijn,
  de grijze vergelijking zonder eigen kleur. (#615)
- Chromium controleert in CI of de gebouwde bundel alle tags registreert en of de categorie
  formulieren en de losse knop zelfstandig laden. (#610)

### Gewijzigd

- Tabellen hergebruiken de gesorteerde groepen, kolomtypen en selectie. De logweergave telt
  zoekresultaten één keer voor de tegel en het vergrote venster. Menu’s, zwevende uitleg,
  kopieerknoppen en staafgrafieken delen meer code. Knip controleert de broncode op ongebruikte
  bestanden, exports en afhankelijkheden. (#612)
- Chromium en WebKit starten de stijlgids als eerste. Firefox verdeelt de stijlgids en de
  interactietests over vier processen die om en om met de stijlgids beginnen.
  De controles op voorbeeldteksten, linkattributen, de inhoud van proza en de toestand van
  het uploadveld draaien eenmalig in happy-dom. (#610)

## [0.29.0] - 2026-12-21

### Toegevoegd

- Een tab boven de inhoud kan een icoon krijgen, als alle tabs in de rij er een hebben. Past de rij
  niet, dan blijven eerst alleen de iconen staan, met de naam in de tooltip; de gekozen tab houdt
  zijn naam. Gaf je al een `icon` mee aan zo'n rij, dan is het nu te zien. (#607)
- Kies je een andere tab, dan glijdt de lijn ernaartoe. Bij alleen iconen schuiven de andere tabs mee.
  Wie minder beweging wil, ziet de nieuwe stand meteen. (#607)

### Gewijzigd

- De ontwikkelafhankelijkheden zijn bij: TypeScript 7.1.2, Vite 8.4.5, Playwright 1.66.1, oxlint 1.99
  en oxfmt 0.84. De CI draait op Node 26 LTS en Ubuntu 26.04. Wie aan Lintje meebouwt, heeft Node
  22.12+, 24 of 26 nodig; voor wie Lintje gebruikt verandert er niets. (#611)
- Tabs die niet op één regel passen, gaan vanaf 768 px naar een menu "Meer" in plaats van naar een
  tweede regel. Kies je daar een tab, dan blijft de rij staan, krijgt "Meer" de lijn en staat de naam
  van die tab boven de inhoud. Op een telefoon veeg je de rij nog steeds opzij. Een pagina die de rij
  met eigen CSS op één regel dwong, haalt die CSS weg. (#607)
- Een link in een menu met `checked` is de huidige pagina, ook voor een schermlezer. (#607)
- Een rij in een menu met `radio` en een `icon` houdt haar icoon; de keuze staat dan als vinkje
  achteraan. (#607)
- De browsertest van de filterkolom laadt RijksSans voordat hij hoogtes vergelijkt, en faalt niet
  meer als het lettertype tussen twee metingen binnenkomt. (#606)

### Opgelost

- De tooltip met de naam van een knop zonder woord wordt niet meer dubbel aangeboden aan een
  schermlezer. (#607)
- Op een telefoon blijft de gekozen tab in beeld als het lettertype later binnenkomt dan de tabs.
  (#607)

## [0.28.0] - 2026-12-15

### Toegevoegd

- `type="tel"` op `lintje-text-input`: een telefoonnummer, waarvoor een telefoon het toetsenblok met
  cijfers opent. (#604)
- Drie skills voor een AI-assistent, te installeren met `npx skills add h11t-labs/lintje`, of met
  `npx lintje skills` in de versie van je pakket, zonder GitHub nodig te hebben. `lintje` bouwt een
  pagina en werkt je code bij na een nieuwe versie, `lintje-review` kijkt een pagina na zonder haar te
  wijzigen en `lintje-migrate` zet een bestaande applicatie over. (#603)
- Twee handleidingen: `pages.md` (welke soort pagina maak je, en hoe is die opgebouwd) en `skills.md`
  (werken met een AI-assistent). (#603)
- Voortgang tegen een doel (`target-progress`) kent `targetLabel`: de eigen naam van het doel bij de lijn, in de legenda, de tooltip en de CSV. (#601)
- De tooltip van een grafiek met twee assen en van een spreidingsdiagram noemt de norm, zolang de lijn aan staat. (#601)

### Gewijzigd

- De controle `check.mjs` van de skill meldt ook een tag, attribuut, waarde, slot, event of icoon dat
  niet bestaat, en een pagina die `lintje.js` naast losse bestanden laadt. Draai je hem in je CI, dan
  kan hij nieuwe fouten vinden. (#603)
- Het npm-pakket bevat ook `skills/` en `CHANGELOG.md`. (#603)
- In de nieuwe huisstijl hebben een platte `lintje-icon-button`, de toelichtingsknop en de pijlen bij een dag of een maand de kleur van de tertiaire knop. Op een band in de primaire kleur zijn ze wit. In de balk van een speler en in de bovenbalk naast een zijmenu houden ze de tekstkleur. (#601)
- De knoppen min en plus, de kalender- en klokknop, de pijlen bij een dag of een maand en het wiskruisje van een tekstveld tonen hun naam in de tooltip van Lintje, onder de aanwijzer en bij focus met het toetsenbord. (#601)
- Op een telefoon staan de knoppen van `lintje-modal` onder elkaar over de volle breedte, het antwoord bovenaan en een download onderaan, zoals in de dialoog en de lade. (#601)
- `lintje-card` toont bij een status met een toon zonder icoon (bezig, live, neutraal, rustig) een stip. (#601)
- De regels van `lintje-log-viewer` staan op het oppervlak, zodat de regel onder de aanwijzer en de gekozen regel opvallen. (#601)
- Een smal `lintje-log-viewer` zet de tijd in de kantlijn, zonder milliseconden, en het bericht ernaast. Alleen een regel die geen gewone info is toont zijn niveau, boven het bericht. Het pijltje voor de details staat aan het eind, in het midden van de regel. Dat geldt ook voor een smalle tegel op een breed scherm. (#601)
- Zoeken in een smal `lintje-log-viewer` opent met een knop naast het niveau. (#601)
- De balk onder een gekozen regel in een smal `lintje-log-viewer` telt twee regels in plaats van drie: het kruisje staat naast de tekst, de acties eronder. (#601)
- Velden in een `lintje-drawer` staan 20 px uit elkaar, zoals in een formulier en een dialoog. (#601)
- Een chip in `lintje-multiselect` is dezelfde chip als in `lintje-tag-input`, en ook het kruisje van `lintje-attachment` is zo groot. Een bestand met een kruisje is nu even hoog als een bestand zonder. (#601)
- Het wiskruisje van `lintje-find` ziet eruit als dat van het zoekveld en heet "Wissen" in plaats van "Zoektekst wissen". (#601)
- Een histogram toont `thresholdLabel` en `medianLabel` in de legenda zoals je ze schrijft, zonder er een hoofdletter van te maken. (#601)
- De titel van `lintje-explainer` staat even hoog als die van een tegel of een uitklapkaart ernaast. (#601)

### Opgelost

- In een staande `lintje-stepper` staat het teken van een stap weer naast de eerste regel van een lange naam. (#601)
- De tooltip van horizontale staven gebruikt je eigen `thresholdLabel`, en een norm of doel heeft er het streepje van de legenda in plaats van een gevuld blokje. (#601)
- Een grafiektegel met een titel over twee regels houdt op de telefoon zijn hoogte als de cijfers opnieuw laden. (#601)
- In de kaartlegenda blijft geen losse streep meer staan als de reeksen naar een volgende regel gaan, en "Nog n lagen" is even makkelijk te raken als de andere schakelaars. (#601)
- Een gekozen bron in een sankey op de telefoon blijft zichtbaar gekozen als de toetsenbordfocus erop staat. (#601)
- Een brede `lintje-announcement` houdt haar ruime marge, ook in een venster smaller dan 768 px. (#601)
- Een dichte uitklapper met een ondertitel en het pijltje vooraan heeft boven en onder evenveel ruimte. (#601)
- De taalkeuze in het menu op de telefoon staat op de lijn van de titel, met boven en onder evenveel ruimte. (#601)
- Zonder icoonbestand laat de vastzetknop van het menu zien of het menu vaststaat. (#601)
- In `lintje-chat-questions` blijft "Versturen" in de eerdere huisstijl op de hoogte van het veld als daar een fout bij staat. (#601)
- De pijlen bij een dag of een maand, "Naar vandaag", de voorkeuzes van een periode en het kruisje op een chip in `lintje-multiselect` komen niet meer op papier. (#601)
- Het potlood bij de titel van `lintje-page-header` is leesbaar als de kop een band in de primaire kleur is. (#601)

## [0.27.0] - 2026-12-15

### Toegevoegd

- `npx lintje styleguide` en `npx lintje examples`: de stijlgids en de voorbeelden zitten in het
  npm-pakket en draaien op je eigen computer, in de versie die je gebruikt. Hun broncode staat in
  `node_modules/lintje/examples/`. De download groeit daarmee van 2,5 naar 3,0 MB. (#595)
- Een voorbeeld van een publieke website, `examples/afspraak/`: een afspraak maken aan het loket, met een hero, de taalkeuze, veelgestelde vragen in een accordeon, vier stappen met de tijdkiezer en een controlestap met "Wijzigen" per antwoord, de fouten samengevat boven het formulier bij meer dan één, een toggletip, een bevestiging met een agendabestand, een QR-code om je aan te melden en een tijdlijn van wat er nu gebeurt, de afspraak verzetten of annuleren, en een 404-pagina. (#553)
- `hide-status` op `lintje-form` en `lintje-form-actions`: een formulier dat één keer verstuurt en niets bewaart, zoals een aanvraag of een afspraak, toont in de actiebalk niets over opslaan; de knoppen volgen de stand nog. (#553)
- `caption` op `lintje-qr-code`: een kort nummer groot onder de code, op één regel, om voor te lezen of over te typen als er geen camera is. (#553)

### Gewijzigd

- De CI draait na elke merge ook op `main`, en een pull request hoeft niet meer bij te zijn met `main` om te mergen. `CONTRIBUTING.md` zegt wanneer bijwerken nog nodig is. Aan wat een host ziet verandert hierdoor niets. (#599)
- `lintje-combobox` toont het `icon` van de gekozen optie ook in het veld, voor de tekst. Tijdens het
  typen en in een leeg veld staat er geen icoon. (#597)
- `lintje-multiselect` toont zoveel chips als er heel in het veld passen, in plaats van hoogstens twee.
  Er staat altijd minstens één chip; alleen die ene kort af als hij te breed is. De tooltip van "+n"
  noemt de andere waarden als je hem aanwijst, en onder het veld bij focus met het toetsenbord. (#596)
- De toetsen van een open menu staan op één plek voor `lintje-menu-button`, `lintje-user-menu`,
  `lintje-language-nav` en het vormmenu van de kaart. Tab gaat nu in elk van de vier naar het
  volgende bedieningselement, ook in Safari, dat knoppen bij Tab standaard overslaat; dat deed
  alleen `lintje-menu-button` al. (#594)
- `value` van een KPI en van een cijfer in `items` mag ook `null` zijn. (#593)
- De handleiding over modus en thema zegt wat `data-mode` op een deel van de pagina doet. (#593)
- De ontwikkelafhankelijkheden zijn bij: Vite 8.4.3, Playwright 1.66.0 (het CI-image gaat mee), oxlint 1.98, oxfmt 0.83 en dagre 3.1.5. Dependabot opent voortaan elke week een pull request met de updates van npm en de GitHub Actions. Aan wat een host ziet verandert hierdoor niets. (#591)
- De iconen in de balk van `lintje-document-viewer` en de drie puntjes van `lintje-video-player` zijn
  even groot als de iconen ernaast, en de puntjes hebben dezelfde kleur. (#586)
- Een bijschrift dat in `lintje-cells` onder zijn waarde valt, staat er dichter bij. (#586)
- `lintje-slot-picker` toont onder 768 px één dag tegelijk: een rij met de dagen, elk met het aantal vrije tijden, kiest welke. Hij opent op de dag van de gekozen tijd, anders op de eerste met een vrije tijd. (#553)
- `lintje-form` toont bij één fout geen foutsamenvatting meer: de melding staat onder het veld en de focus gaat erheen. De samenvatting komt er vanaf twee fouten, bij een fout van het formulier, of als geen veld in beeld de fout toont. (#553)
- `lintje-error-summary` zet geen dubbele punt na een label dat op een vraagteken of punt eindigt ("Waarvoor kom je? Kies er een"). (#553)

### Opgelost

- `lintje-number-input` zonder stapknoppen zet zijn waarde links, zoals een tekstveld, ook zonder
  prefix of eenheid. Met stapknoppen blijft de waarde gecentreerd. (#598)
- `lintje-combobox` houdt het label van de waarde als de opties vervangen worden, bijvoorbeeld door een
  zoekopdracht, ook als de applicatie die waarde zelf had gezet. Bij een onbekende waarde toont het veld
  niet meer het label van de vorige keuze. (#597)
- Een open tooltip verdwijnt in Firefox ook als zijn element in de pagina verplaatst of eruit gaat. (#596)
- De focus slaat een `<summary>` en een speler met bediening niet meer over als een menu, een venster
  of een ander element hem doorgeeft. (#594)
- Een KPI zonder waarde toont een streep zonder eenheid in plaats van alleen de eenheid, en een
  schermlezer leest "geen gegevens". (#593)
- De open filtersheet van `lintje-filter-bar` en `lintje-filter-column` loopt mee als de pagina haar
  filters verandert, zoals bij Terug. Een keuze die de lezer nog niet heeft toegepast, blijft staan. (#593)
- Een lange lijst in `lintje-filter-column` toont weer alle opties zodra je de zoektekst wist met het
  kruisje of met Escape. `lintje-text-input` stuurt bij wissen nu ook een `input`-event, net als bij
  typen; `lintje-change` verandert niet. (#592)
- Shift+Tab in het open menu van `lintje-user-menu` en `lintje-language-nav` zet de focus altijd terug op de eigen knop. In Firefox kon hij op een andere knop terechtkomen, omdat het menu al sloot voordat de browser de focus verplaatste. (#591)
- Een tabel met duizenden rijen tekent in één frame in plaats van een halve seconde, ook bij elke
  volgende wijziging van zijn `data`: `formatNumber` bouwde per cijfer een nieuwe
  `Intl.NumberFormat` en houdt er nu één per aantal decimalen vast. Een tabel van 5.000 rijen ging
  van 289 ms naar 16,6 ms, een van 20.000 van 1,1 s naar 28 ms. De cijfers zelf zijn ongewijzigd.
  (#590)
- De grafiek met twee assen, het spreidingsdiagram en het gestapelde vlak tekenen waarden onder nul:
  twee assen delen één nullijn, het spreidingsdiagram krijgt er zo nodig een staande bij en een
  vlak stapelt per richting van nul af. (#587)
- "Naar nieuwste" in `lintje-chat` scrolt helemaal naar het laatste antwoord in plaats van een klein
  stukje. Na een klik of tik gaat de focus naar dat antwoord, niet naar het tikveld, zodat op een
  telefoon geen toetsenbord opent; met het toetsenbord gaat hij naar het tikveld. (#586)
- De vraag van `lintje-chat` plakt op een pagina zonder `lintje-shell` tegen de bovenrand; het antwoord
  schuift er niet meer boven langs. (#586)
- De zin van `lintje-filter-bar` en de tabs van `lintje-page-header` plakken op een pagina zonder
  `lintje-shell` ook tegen de bovenrand, op elke breedte. Heeft de pagina een eigen vaste balk, zet dan
  `--lintje-shell-top` op zijn hoogte; dat geldt ook voor `lintje-chat`. (#586)
- Een formulier verstuurt geen volle tijd van `lintje-slot-picker` en geen uitgeschakelde optie van
  `lintje-checkbox-group` meer, ook als die pas na het kiezen dichtging, en een verplicht veld ziet
  zo'n waarde als leeg. Het vinkje van een uitgeschakelde optie staat uit; een vaste keuze die altijd
  meegaat, voegt de host zelf toe. (#585)
- Een `lintje-attachment` met `download` geeft het bestand zijn eigen naam mee, ook vanaf een `blob:`-adres. (#553)
- In het mobiele menu begint de taalkeuze in het slot `end` waar de woorden van de rijen beginnen, niet tegen de rand; een tweede element in `end` staat er direct naast. (#553)

## [0.26.0] - 2026-12-14

### Toegevoegd

- Een lange lijst in `lintje-filter-column` zegt hoeveel opties er nog zijn: "Nog 7 tonen" opent ze op hun plek, "Minder tonen" klapt ze weer in, allebei met beweging. Elke keuze blijft in beeld, met puntjes waar opties zijn overgeslagen. (#584)
- In een filter van de soort `tree` geldt hetzelfde voor de hoofdopties en per ouder voor de kinderen, vanaf acht. (#584)
- `max-items` op `lintje-filter-column` en `lintje-checkbox-group`: het aantal rijen dat elke lijst vinkjes toont, hoofdopties en kinderen. (#584)
- `fold` op `lintje-checkbox-group`: toont een lange lijst in delen, vijf rijen vanaf acht opties. (#584)
- `<lintje-chart>` meldt het als namen onder de as wegvallen omdat ze niet passen: het element draagt dan `data-labels-thinned` en `thinnedLabels` geeft de staven zonder naam. Zo kan een host of een controle het melden waar niemand kan aanwijzen, zoals op een dia of in een pdf. (#574)
- `keys` op een menurij: een sneltoets als getekende toets. (#572)
- `color` op voortgang naar een doel. (#572)
- Een regel onder de stapper op een telefoon die naar de eerste stap met fouten linkt. (#572)
- `small` op de taartgrafiek en de heatmap, zoals op de andere grafieken. (#571)
- `inverted` op een `change`-kolom van `lintje-data-table`, waar stijgen slecht is. (#571)
- `lintje-chat-composer` stuurt `lintje-answer-stop` als iemand op Stoppen drukt. (#571)
- `lintje-copy-button` neemt `variant` en `size` zoals de menuknop. (#571)
- `reason` op `lintje-copy-button`, `lintje-icon-button` en `lintje-menu-button`: waarom de knop uitstaat. (#570)
- `level`, het kopniveau, op `lintje-chart`, `lintje-explainer`, `lintje-note`, `lintje-map` en `lintje-data-table`. (#570)

### Gewijzigd

- Een lange lijst in `lintje-filter-column` houdt haar volgorde: een gekozen optie gaat niet meer naar boven. (#584)
- `lintje-kpi-row` kiest zijn kolommen naar zijn eigen breedte in plaats van die van het venster: onder 832 px hooguit drie, onder 624 px hooguit twee. In een smalle kolom op een breed scherm loopt geen cijfer meer over de rand. (#582)
- In donker is het vlak in de primaire kleur (`lintje-hero tone="primary"`, de paginakop bij een
  licht menu) lichter dan de waas van een gewone hero en voller van kleur, in elk thema en beide
  huisstijlen. Ze waren even licht en verschilden alleen in tint (#577).
- In donker is het grijs van een vergelijking stiller dan de datakleur ernaast; het haalt 3:1 op de tegel, de pagina en de kaart. (#575)
- **Brekend:** `lintje-toggle` stuurt geen waarde meer naar een formulier en `required` doet niets meer; de ontwikkelversie waarschuwt. Gebruik `lintje-checkbox` voor een waarde die op een knop wacht. (#572)
- Voortgang naar een doel kleurt niet meer naar de uitkomst: elke staaf heeft één kleur en het doel is de lijn. (#572)
- Een norm, doel of trend staat in de legenda; een norm, doel of mediaan krijgt een eigen kolom in de CSV-download. (#572)
- Een grafiek houdt zijn hoogte bij laden, leeg en fout. (#572)
- Een knop met alleen een icoon toont zijn naam in de tooltip van Lintje. (#572)
- Een filterlabel is een gewoon veldlabel, en een afwijkende waarde is niet meer vet; `bold` op `lintje-segmented`, `lintje-select` en `lintje-date-range` tekent niets meer. (#572)
- Elk veld dat een lijst opent heeft hetzelfde pijlvak, behalve de bronkeuze in het vraagvak, en opent met pijl omlaag en omhoog. (#572)
- In de nieuwe huisstijl staan de knoppen van `lintje-drawer` links, het antwoord eerst. (#572)
- Inhoud die niet laadt, is in de audiospeler, documentviewer en videospeler een fout, geen storing. (#572)
- In `lintje-log-viewer` kies je een regel door op de hele rij te klikken. (#572)
- Eén naam per begrip: onder meer `value` voor de waarde van elk veld, `level` voor een kopniveau, `plain` voor zonder kader, `busy` voor lopend werk en `row`/`column` voor `layout`. De oude namen werken tot 1.0.0 en staan in de referentie als verouderd. (#571)
- `lintje-date-range` neemt `value`, `min` en `max` in ISO; `range` en `maxDate` werken tot 1.0.0. (#571)
- Booleans staan standaard uit: `no-dividers`, `no-stepper`, `no-words` en `show-label` vervangen de namen die je op `false` zette, die werken tot 1.0.0. (#571)
- `iconColor` van een knoop in `lintje-tree-view` is een kleurnaam, zoals bij kaart, lijst en tegel; een `var(...)`-waarde werkt nog tot 1.0.0. (#571)
- Een kopieerknop met alleen een icoon is een vierkante knop van 48 of 40 px. (#571)

### Verouderd

- `legendBelow` in de data van een tegel en `legend-below` op `lintje-tile` zijn verouderd: de legenda staat boven de grafiek. Ze vervallen in 1.0.0. (#563)

### Opgelost

- Staven, gegroepeerde, horizontale en gestapelde staven en lijnen tekenen waarden onder nul: de as
  loopt door, de staven beginnen bij de nullijn en de namen blijven aan de rand. Eerst verdween een
  negatieve staaf en liep een lijn de tegel uit. (#583)
- Eén Escape sluit een venster ook als de focus op een zoomknop, de vormknop van een kaart of "Kolommen kiezen" staat, en wist meteen een half getekende vorm; de naam van de knop vraagt geen Escape meer voor zichzelf. (#582)
- De vier Firefox-shards van de CI hebben elk een eigen Vite-cache. Ze deelden er één en hernoemden
  daar soms tegelijk dezelfde map, waarna de job uitviel terwijl de code goed was. (#578)
- De waardekolommen van een heatmap zijn even breed, ook als de getallen of de labels in lengte
  verschillen. Een lang kolomlabel breekt af in zijn kolom, en op een telefoon staan de rijlabels
  niet meer letter voor letter onder elkaar. (#576)
- Spreidingsgrafiek: de naam van een punt net onder de norm staat onder het punt, zodat de normlijn er niet meer doorheen loopt. Een naam dekt ook het woord bij de normlijn niet meer af. (#573)
- Vinkjes, kruisjes en streepjes zijn overal iconen, een icoon in een knop is overal 16 px, en een pijl vooraan wijst › dicht en ⌄ open. (#570)
- Uitgeschakeld en mislukt zien er in elk element hetzelfde uit; een fout draagt het rondje met kruis. (#570)
- Op een telefoon blijven de rijnamen van de heatmap, de uren op de as en de knoppen van het zijpaneel leesbaar, en toont het menu dezelfde tellers als de tabbalk. (#570)
- Een norm in een grafiek is overal dezelfde streeplijn en noemt zijn eenheid. (#570)
- Een losse `lintje-data-table` die niet laadt, toont dat en blijft niet leeg. (#570)
- De focus valt niet meer naar `body` als een menuknop bezig of uitgeschakeld wordt, als de host een datum-, tijd- of meerkeuzeveld met open paneel uitzet (ook via een `<fieldset disabled>`), of als de host een rij uit een boom weghaalt; Spatie kiest een taal met een link. Menu's en vensters uit een primaire band dragen de gewone ring en knoppen. Gegroepeerde, gestapelde en horizontale staaf, doelvoortgang en taart tonen een ontbrekende waarde als "geen gegevens" in plaats van te crashen, en alleen nullen geven geen `NaN` meer. De CSV-download zet geen formules in het bestand, de tabel sorteert "Loket 2" vóór "Loket 10", en "Je ziet" zegt niet meer "alle" bij een waarde die de host niet meer aanbiedt. De tag-referentie geeft de juiste inhoud van events. (#563)

## [0.25.1] - 2026-12-09

### Gewijzigd

- De browsertests wachten op frames met één gedeelde helper, `frames(n)` uit `src/core/test-frames.ts`, in plaats van een eigen kopie per bestand. De test van het submenu van de menuknop meet nu pas als het paneel is ingeschoven. (#558)

### Opgelost

- De bovenbalk springt in de nieuwe huisstijl even ver in als de inhoud: op desktop één lint, zoals de huisstijl de pagina indeelt. Op een telefoon staan de inhoud en de mobiele header op de 20 px van de huisstijl. (#560)
- Een paginakop of hero wordt alleen nog de band in de primaire kleur als hij direct in een slot van de shell staat. Voorbeelden in de stijlgids nemen het lichte menu van de stijlgids niet meer over en krijgen geen dubbele marge meer. (#559)
- Een live log en een chat met een antwoord dat groeit, blijven staan als je omhoog scrolt, ook als er in hetzelfde frame iets bijkomt of het element net zelf naar zijn einde sprong. In het log verschijnt dan de knop "Naar nieuwste". (#557)
- De paginakop tekent geen eigen vlak meer, behalve als hij met tabs plakt of de band in de primaire kleur is: op een oppervlak, zoals een voorbeeld in de stijlgids, stond de tekst strak tegen een blok in de paginakleur. (#556)
- Een grafiek of kaart die in beeld staat terwijl zijn box nog 0 px breed is, tekent in zodra de box zijn breedte krijgt, bijvoorbeeld in een tab die later tekent. (#555)
- De referentie in de stijlgids toont geen events meer die een element niet stuurt, en een eigenschap krijgt haar eigen type, standaard en uitleg, ook als het element een privéveld met dezelfde naam heeft. Elke eigenschap heeft nu een beschrijving, en de gids over events noemt de tien events die ontbraken. (#552)

## [0.25.0] - 2026-12-08

### Toegevoegd

- `<lintje-filter-column>`: de filters van een lijst in een kolom ernaast, voor een pagina die dingen opsomt; de filterbalk blijft voor pagina's met cijfers. Elke optie toont haar aantal, een keuze geldt meteen, en boven de lijst staat één regel met een chip per keuze, "+n" voor wat niet past, "Filters wissen" en het aantal. Boven de kolom staat het woord "Filters", zodat de eerste groep op de hoogte van het eerste resultaat begint; `heading: false` laat het weg. De naam van elke groep opent en sluit haar; een filter met `collapsed` begint dicht, en een dichte groep noemt hoeveel van haar keuzes gelden. Onder 768 px opent één knop "Filters" het filterblad met "Toepassen". Nieuw in het contract: de soorten `tree` (een indeling, één laag diep) en `tags` (trefwoorden als knoppen), `children` op een optie, `presets` (vaste perioden) en `distribution` (de verdeling boven een schaal) en `collapsed` op een filter, en `FilterColumnData`. De filterbalk tekent `tree` en `tags` als multiselect. (#548)
- Een aantal (`count`) aan het eind van een rij met een vinkje, een radio of een schakelaar; `lintje-checkbox-group` met één laag nesting (`children`) en als trefwoorden (`variant="tags"`); `truncate` op `lintje-checkbox` en `lintje-checkbox-group`, voor labels op één regel; `lintje-range` met de verdeling als staafjes boven de schaal (`distribution`); `hint` en `reset-label` op `lintje-filter-sheet`. (#548)
- `framed` op `lintje-empty-state`: het volle lege blok in een kader. `lintje-card-list` met `empty-heading` (en `empty-icon`) tekent het zo, voor een lijst die filters leeg maakten; zonder blijft leeg één regel. De catalogus gebruikt het, met "Alle filters wissen" als knop. (#548)
- Een rij van de sorteerbare lijst kan openen: greep, pijl en titel in de kop, met onderregel, status en eigen actie, en de inhoud van de host eronder. Een opgetilde rij klapt dicht tot haar kop en opent weer waar ze landt. (#546)
- De contracten voor contrast, geforceerde kleuren en print toetsen het icoon op een kleurvlak: in de paginakop als band, met een rand in de tekstkleur waar de vulling wegvalt, en met zijn kleur op papier. (#544)
- `<lintje-date-stepper>`, de dagkiezer: een dag terug, de datum als knop die de kalender opent, een dag verder. De host houdt `value` vast en hoort `lintje-date-change`; bij `min` of `max` doet de pijl niets, onder 768 px is de datum afgekort. (#534)

### Gewijzigd

- Een liggende kaart (`layout="horizontal"` op `lintje-card-list`) is minstens 448 px breed in plaats van 480 (`--w-card-wide`), zodat er op 1280 px twee naast een filterkolom passen. (#549)
- De beelden van de oude en de nieuwe huisstijl in de README en de handleiding over thema's tonen de catalogus met de filters in een kolom naast de kaarten. (#549)
- Het pijltje vóór de titel van een uitklapper en van een rij in `lintje-sortable-list` wijst dicht naar de titel en open omlaag (› ⌄); een pijltje aan het eind van de rij blijft ⌄ ⌃. (#548)
- `lintje-checkbox-group` volgt `disabled` per optie. (#548)
- De chip van een gekozen filter staat op één plek, voor de werkbalk van `lintje-data-table` en de regel van de filterkolom; hij tekent zoals hij deed. (#548)
- Het ontwerpsysteem legt vast dat een icoon op een kleurvlak op het gewone oppervlak hoort: op de band in de primaire kleur en in een gekozen rij verandert het niet. (#547)

### Opgelost

- Een icoon op een kleurvlak zonder bestand houdt de naam van de soort als verborgen tekst, in de lijst, de kaart, de tegel en de paginakop; een lijstrij of tegelkop zonder bestand houdt geen lege kolom voor het icoon. (#545)

## [0.24.0] - 2026-12-07

### Toegevoegd

- Een icoon kan op een vierkant kleurvlak staan dat de soort van een ding aangeeft: `lintje-icon` met `color` (een datakleur op naam, of `neutral`) en `variant="tint"` voor de rustige vorm, op vier maten (24, 32, 40 en 48). `label` noemt de soort, voor een schermlezer en als tooltip. De rij van `lintje-list`, `lintje-card` en `lintje-page-header` nemen het vlak met `iconColor`, `iconVariant` en `iconLabel` naast `icon`, `lintje-tile` met `icon-color`, `icon-variant` en `icon-label`; de kaart en de kop van een pagina tekenen daarmee ook een los icoon voor de soort. De kleurnamen staan als `DATA_COLORS` in de host-API. (#536)
- Lijst, wachtrij en tabel: een bestandsnaam kapt af in het midden met `truncate: 'middle'` op een rij, een job of een kolom, zodat het einde van de naam en de extensie blijven staan (#531)
- `lintje-segmented` tekent het icoon van een optie (`icon`) voor haar label. Heeft elke optie een icoon, dan laat een rij die niet past eerst haar woorden weg, met het label als tooltip, en pas daarna staat ze als kolom; `icon-only` toont op elke breedte alleen de iconen. Een optie met `sub` toont een tweede regel onder haar label, met `tone` een statusstip ervoor; het kader is dan een regel hoger. De filterbalk tekent die regel niet (`single-line`). (#529)

### Gewijzigd

- Tekst: een codeblok of tabel in `lintje-prose` is alleen een Tab-stop en een gebied zolang hij zijwaarts scrolt; twee scrollende blokken heten verschillend ("Codeblok", "Codeblok 2") (#527)
- Een toast die sluit, vervaagt eerst en stuurt `lintje-close` daarna, 200 ms later dan voorheen; de toasts erboven glijden naar zijn plaats. Een toast valt van boven in beeld en heeft een vaste breedte (400–440 px) en een optionele titel (`heading`); met een titel staat de actie onder de tekst. Vanaf vier blijvende toasts staan de nieuwste drie open en liggen de oudere als echte meldingen onder de onderste; de voorste draagt de regel "Nog n meldingen" met een telling per soort en opent ze. Onder de open stapel staan "Inklappen" (ook met Escape) en "Alles sluiten", en een open stapel die niet in het venster past, scrolt daarbinnen. (#517)

### Opgelost

- Een tijdveld, meerkeuze of schuif krimpt in een rij niet meer onder zijn eigen breedte; past de rij niet, dan breekt ze af. (#533)
- Bijlage, lijst en tabel: de knip van een in het midden afgekapte bestandsnaam valt nooit midden in een teken, zodat een emoji of een letter met een los accent heel blijft (#532)
- Bijlage: een spatie die op de knip van een in het midden afgekapte naam valt, blijft staan (#531)
- `lintje-shell` zet de naam, het slot `end`, de logobalk en de skiplink in een gebied: boven en op een telefoon in één `<header>`, in de indeling opzij met de skiplink vooraan in het menu. Het beeld blijft gelijk. (#526)
- Tekst (`lintje-prose`): een woord of adres dat langer is dan de kolom, breekt af op de rand in plaats van de pagina zijwaarts te laten scrollen; een codeblok en een tabel scrollen nog in hun eigen vlak (#524)
- Een veld met een eigen breedte (tijd, keuzelijst, meerkeuze, schuif) houdt in de nieuwe huisstijl de ruimte voor de foutbalk ook in rust vrij: een fout maakt het tijdveld niet meer te smal voor "19:30" en verschuift niets ernaast. (#511)
- Filterbalk: in de open zone krijgt de hint een eigen regel onder de koprij als de ruimte krap wordt, bij grotere tekst of tekstafstand; hij steekt niet meer boven de rij uit en wordt geen smalle kolom meer (#502)

## [0.23.0] - 2026-12-07

### Toegevoegd

- Menuknop: een rij met `items` opent een submenu ernaast; op een telefoon komt het op de plaats van het menu, met een rij Terug. (#518)
- Dialoog: het slot `header` zet iets kleins in de kop, zoals een toelichting, een status of een knop. Het staat tussen de titel en de sluitknop en ook in die Tab-volgorde. Op een telefoon staat het onder de titel. (#515)
- Kaart en entiteitendiagram: met het attribuut `plain` staan ze zonder tegel op een applicatiepagina, zoals de tabel; het entiteitendiagram verbergt zijn legenda met `legend: false`. (#514)
- Keuzerondjes: een optie kan apart uit staan met `disabled`, ook als kaart. Een waarde die haar noemt, telt als geen waarde (#513)

### Gewijzigd

- README: de eerste afbeelding is een website met de menubalk bovenaan, het voorbeeld meldingen in licht; het dashboard staat eronder. (#519)

### Verwijderd

- **Brekend:** `lintje-grid` heeft geen `variant="kpi-row"` meer; een rij kerncijfers is `lintje-kpi-row`, die ook omloopt als de lezer de tekst groter zet. (#512)

### Opgelost

- Twee of meer blijvende toasts (`error`, `warning` of met een actie) laten de pagina niet meer vastlopen: ze staan op elkaar in de volgorde waarin ze kwamen, de eerste onderaan. (#520)
- Markering: een gemarkeerd woord neemt het lettertype en de grootte over van de tekst eromheen, zoals `<mark>`, en volgt de tekstzoom; in de log-viewer staat een zoektreffer in de letter van de regel. (#516)
- Keuzerondjes: de omschrijving van een optie die uit staat, krijgt nu ook de kleur voor uitgeschakeld (#513)
- Kerncijfer: een getal dat niet in de halve boog past, door zijn lengte of door de tekstgrootte of tekstafstand van de lezer, staat boven de boog in plaats van eroverheen. (#510)
- Tabel, split-pane en filterbalk: wordt het venster smaller dan 768 px terwijl de focus op een knop staat die de telefoonweergave niet heeft, dan landt de focus op dezelfde knop in de nieuwe weergave of op de eerste knop van het element, niet meer op `body`. Dat geldt voor elk element dat bij het breekpunt van weergave wisselt. (#509)
- Codeblok: het taallabel staat op een eigen rij boven de code en bedekt geen tekens van een lange eerste regel meer, ook met `wrap`, een groter lettertype of eigen tekstafstand. (#508)
- Kaart: dubbeltikken zoomt weer in Safari op iOS. Eén vinger scrolt nog steeds de pagina. (#507)
- Kerncijferrij: de tegels lopen om naar een volgende rij als de lezer de tekst groter zet, in plaats van een label of getal af te kappen. Bij gewone tekst verandert niets. (#506)
- Shell: in geforceerde kleuren is de gekozen knop in het paneel "Weergave" een vlak in `Highlight`, zodat je ziet welke keuze aan staat (#505)
- Stijlgids: de link Broncode en de links op het tabblad Referentie hebben met Tab de focusring van de huisstijl in plaats van die van de browser. (#504)
- Rijtje personen: past het aantal verborgen personen niet in het rondje, dan groeit "+n" uit tot een pil, in plaats van afgekapt te worden. (#503)
- Stijlgids: in Safari 18.4 zijn alle categorieën er weer, en `?element=` opent het gevraagde element in plaats van de eerste pagina. (#501)
- De stijlgids knipt de focusring van het codeblok "Wat de host hoorde" onder een specimen niet meer af (#500)

## [0.22.0] - 2026-12-05

### Toegevoegd

- Een knoop van `lintje-tree-view` krijgt met `icon` een icoon tussen de pijl en het label, als bestandsnaam uit `dist-icons/` zoals bij `lintje-list` en `lintje-tile`, in de kleur van `iconColor` (een token) of anders gedempt. Met `status` (`{ label, tone }`, zoals bij `lintje-list` en `lintje-card`) eindigt de rij op de aandachtsstip of, bij `success`, `warning`, `error` en `info`, op het teken van die toon, met de woorden voor een schermlezer en in de tooltip. Een knoop zonder deze velden blijft zoals hij was (#486)
- Een ingezoomde kaart toont rechtsonder, boven de schaalbalk, een overzicht: de omtrek van het gebied en een kader voor wat in beeld is, om erheen te klikken of het kader te slepen. Het is één gedeeld stuk met het overzicht van het entiteitendiagram, staat er alleen als het vrij van de knoppen en het selectiepaneel past, en gaat uit met `controls.overview: false` op de kaart en `overview: false` op het diagram (#477)
- `required-message` op elk invoerelement: een eigen tekst voor een leeg verplicht veld, in plaats van die van Lintje; en `missingMessage`, die melding zolang het veld leeg en verplicht is (#475)
- Opgemaakte HTML tussen `<lintje-prose>` en `</lintje-prose>` krijgt dezelfde opmaak als via `html`, zodra de pagina `prose.css` laadt; een codeblok en een tabel erin krijgen een Tab-stop (#467)

### Gewijzigd

- De browsertests van `required` halen de focus weg vóór ze de pagina opruimen, zodat de validatiemelding van Firefox de druk van de volgende test niet opvangt; de rijen die in Firefox oversloegen, draaien weer (#476)
- Een leeg veld met `required` houdt `lintje-form` tegen, met Enter, de verzendknop en `submit()`, in elke soort veld: geen `lintje-submit`, de melding onder het veld en in de foutsamenvatting, de focus op het eerste lege veld. **Brekend:** een host die zelf op leeg controleert bij een veld met `required`, krijgt `lintje-submit` niet meer; een regel in `errors.fields` voor dat veld gaat nog steeds voor. (#475)
- De melding van een leeg verplicht veld is die van Lintje, ook in een gewoon `<form>`: "Vul dit veld in.", "Kies een optie." bij een keuze en "Vink dit aan." bij een vinkje, in plaats van de tekst van de browser. (#475)

### Opgelost

- Datatabel: op een telefoon hoort de cel op een eigen regel bij de naam van de rij. Dat zijn het eigen element als maat en de opengeklapte gegevens. Een schermlezer noemt nu de rij en de kolom erbij. (#485)
- Datatabel: op een telefoon staat een veld van de host als meetwaarde op een eigen regel onder de naam, en een tekst-, getal- of tagveld krimpt in een smalle cel; de tabel past op 320 px in haar tegel (#483)
- De stijlgids scrolt op 320 px alleen nog verticaal: het voorbeeld "Keuzes als chips" van de multiselect, de lijst met velden van een grafieksoort en het bronpad op de tab Referentie blijven binnen het scherm (#482)
- Een `lintje-multiselect` zonder eigen breedte is weer zo breed als zijn inhoud: de bronnenkeuze in de chat toont "Bronnen: 2 van 4" in plaats van een leeg vakje van 18 px. (#481)

## [0.21.0] - 2026-12-04

### Toegevoegd

- Een optie van een keuzelijst kan een icoon voor haar label krijgen, `FilterOption.icon`: `lintje-combobox` en `lintje-multiselect` tekenen het, verborgen voor een schermlezer; `lintje-select` laat het weg. `lintje-checkbox` krijgt daarvoor een `icon` (#469)
- `lintje/graph` en `lintje/tag/graph` exporteren de typen van `lintje-graph` (`GraphData`, `GraphNode`, `GraphEdge`, `GraphNodeType` en verwante), met een type voor de inhoud van elk van zijn vijf events, zoals `GraphNodeSelectDetail` (#468)

### Opgelost

- Een verborgen label maakt in een scrollende tegel of dialoog de pagina niet meer hoger: elk element houdt zijn `.visually-hidden`-labels binnen zijn eigen blok, en de stijlgids controleert dat voor elk specimen (#472)
- `lintje-multiselect` toont in een smal veld (onder 18rem) één chip en telt de rest in het getal, in plaats van twee chips die tot één letter worden afgekapt (#471)
- Een `lintje-list` met rijen met een slot maakt in een scrollende tegel of dialoog de pagina niet meer hoger: de rij houdt haar verborgen titel binnen het blok dat scrollt (#470)
- In de stijlgids staan de knoppen onder de kaart in het route-voorbeeld van `lintje-map` niet meer tegen de kaart aan (#466)

## [0.20.0] - 2026-12-03

### Toegevoegd

- `lintje-map` tekent een route (`variant: 'route'`): punten in de volgorde van de host met een lijn ertussen en een pijlpunt in de richting (weg te laten met `arrows: false`), een aangenomen stuk gestippeld met `estimateLabel` in de legenda. Met `fit: 'data'` opent de kaart op de punten, tot op straatniveau, en een punt dat de host met `selectedId` kiest, schuift naar het midden als het niet vrij in beeld staat (#464)

## [0.19.0] - 2026-12-02

### Toegevoegd

- `lintje-icon-button` heeft een `href`: dan is hij een link met dezelfde vorm, naam en tooltip, voor een icoonknop die naar een pagina gaat (#461)

### Gewijzigd

- De README zet het logo in het midden, toont het voorbeelddashboard als beeld, linkt naar elke voorbeeldapplicatie en noemt Lintje Slides en Lintje voor Zensical. (#460)
- Een platte icoonknop aan het eind van de menubalk (slot `end`) is een tool van de balk, zoals zoeken ernaast: dezelfde inkt, hover, maat en glyph; in het mobiele menu hovert hij zoals het menu. (#457)

### Opgelost

- Een citaat en een codeblok in proza krijgen de ruimte tussen blokken; ze stonden tegen het blok erboven aan (#456)

## [0.18.1] - 2026-12-01

### Opgelost

- Een brede tabel in `lintje-prose` en `prose.css` scrolt in haar eigen vlak (`lintje-prose__table`, een Tab-stop "Tabel") in plaats van de pagina breder te maken dan het scherm; een smalle tabel vult de kolom zoals eerst (#458)

## [0.18.0] - 2026-11-30

### Toegevoegd

- Een resultaat in `lintje-app-search` kan een `description` hebben: een fragment van ten hoogste twee regels onder het label, met de gezochte term vet (#453)

## [0.17.0] - 2026-11-30

### Toegevoegd

- `prose.css` (`lintje/prose.css`): de opmaak van `lintje-prose` voor html die de server in de pagina zelf zet, op een blok met `class="lintje-prose"`. Ankers, zoeken en eigen scripts vinden de tekst dan in `document`. Het bestand komt uit dezelfde regels als het element. (#452)

### Gewijzigd

- De menuknop: `variant` zegt in elke vorm hoe hij eruitziet (primair gevuld, secundair omlijnd, tertiair zonder lijn), ook bij de drie puntjes. `icon-only` laat op elke menuknop de tekst weg, met het label als naam. Nieuw is `size`, `regular` of `compact`. Een tertiaire knop heeft ook in de klassieke huisstijl geen lijn meer. (#450)
- `lintje-tile` met `flush` en zonder kop, intro of melding laat de lijn van de eerste rij op het kader vallen, zoals die van de laatste zonder voetnoot: geen lege strook en geen losse streep boven een lijst (#443)

### Verouderd

- Op de menuknop: `icon` (gebruik `icon-only`), `variant="flat"` (gebruik `variant="tertiary"` met `size="compact"`) en de vorm zonder `label` met `accessible-name` als naam. Ze werken tot 1.0.0; `icon variant="flat"` tekent nu de tertiaire knop in plaats van de omlijnde. (#450)

### Opgelost

- Het submenu onder 768 px is opengeklapt één blok met zijn knop: de lijst springt in als de knop, zonder lege strook boven en onder, op één achtergrond met de knop, waarop de huidige pagina ook in donker te zien is, en de knop sluit zijn onderhoeken. In de nieuwe huisstijl loopt de vulling van een regel tot de randen. Op elke breedte begint de vulling van een regel in de tweede laag bij de lijn waar die laag aan hangt. (#451)

## [0.16.0] - 2026-11-30

### Toegevoegd

- `lintje-button` met `attached="start"`: de kant tegen het veld waar hij bij hoort is recht; voor de eigen knop van een veld (#436)
- `refusal` op elk invoerelement: de melding over getypte tekst die het veld niet kan vastleggen, leeg als er niets geweigerd is (#433)
- `lintje-date-input` en `lintje-time-input` kennen `readonly`, zoals het tekstveld: te lezen en te focussen, niet te wijzigen, en de kalender of de lijst gaat niet open (#401)
- `lintje-find` tekent een hint, een foutregel, de stip van `modified` en de knop terug naar de standaard, zoals elk veld; met `.hideLabel=${false}` staat zijn label erboven (#401)
- `lintje-date-range` kent `bold`, zoals de keuzelijst (#401)
- Tegel (`lintje-tile`): `level` (2 tot 6, standaard 3) bepaalt het kopniveau van de titel; het uiterlijk verandert niet. (#398)
- Een aantal dat nog laadt (`count: null`) houdt in een segment en in een tab een lege tellerbadge op zijn plek, zodat herladen niets laat verspringen (#360).
- `lintje-cells`: de feiten van één ding naast elkaar, elk een vlak met een label boven zijn waarde en een smalle voeg ertussen, zonder lijn, als raster of vrije rij, op een waas in de kleur van het oppervlak; een toon vult zijn vlak; een vak draagt ook toetsen, een persoon in zijn slot en een verborgen woord bij het teken van een toon, en een vak met `live` zegt een wisseling van zijn waarde (#138)
- `lintje-level-meter` tekent met `steps` elke maat in stappen, in de lijnkleur van zijn toon, met de naam en het woord van de host (#138)

### Gewijzigd

- `lintje-menu-button` heet zijn toegankelijke naam `accessible-name` en `lintje-repeater` zijn kop `heading`, zoals de andere elementen. De oude namen `accessible-label` en `legend` werken tot 1.0.0 en staan als verouderd in de referentie. (#448)
- Een ingang met `action` in het zijmenu, de navigatiebalk, het mobiele menu en de tabbalk licht met `active` op als huidige pagina, met `aria-current="page"`, zoals een link. Welke ingangen actief zijn, bepaalt de host. (#446)
- **Brekend:** het `detail` van elk `lintje-*`-event is een object met benoemde velden, nooit een kale waarde; een event zonder inhoud heeft geen detail. Wie `event.detail` als de waarde las, leest nu een veld: `lintje-change` `{ value }`, `lintje-action` `{ value }`, `lintje-toggle` `{ open }`, `lintje-close` `{ reason }` (ook bij `lintje-modal` en `lintje-toast`), `lintje-checked-change` `{ ids }`, `lintje-files-add` `{ files }`, `lintje-tab-change` `{ value }`, `lintje-search` `{ query }`, `lintje-seek` en `lintje-time-change` `{ time }`, `lintje-dirty-change` `{ dirty }`, `lintje-filters-open-change` `{ open }`. Een luisteraar die een boolean las (`if (event.detail)`) is op een object altijd waar: lees het veld. De vorm per event staat in de stijlgids onder elk element; `docs/guides/events.md` zegt de regel (#445)
- Waarden die alleen in de nieuwe huisstijl verschillen, staan als componenttoken in `tokens.css`; ronde hoeken en 4 px komen uit hun token, en `block` op `lintje-button` is een gedeclareerde eigenschap. Een open popover staat standaard 4 px van zijn anker in plaats van 6, en in de nieuwe huisstijl is de kop in een uitgeschakelde `lintje-text-editor` grijs zoals de rest in plaats van in de accentkleur. De compacte voet van `lintje-footer` is ook in de nieuwe huisstijl klein en op één rij: zijn regel is niet meer de grote slogan van de volledige voet (#444)
- **Brekend:** de `lintje-close` van `lintje-popover` bubbelt niet meer en gaat niet door een shadow root: wie hem hoger in de pagina opving, luistert op de popover zelf. Een venster eromheen hoort zo het sluiten van een popover erin niet meer. `docs/guides/events.md` zegt hoe je een event uit de inhoud van een omhullend element herkent (#439)
- De baan van `lintje-range`, de positiebalk van de spelers en de volumebalk zijn grijs in de nieuwe token `--color-slider-track`, 3:1 op het oppervlak, los van de vulling in de lijntint (#434)
- Een icoon in een knop van gewone hoogte is overal 16 px, links en rechts, ook in `lintje-menu-button` en zijn gesplitste vorm; eerder 18 en 20 px (#434)
- Een getal-, datum- of tijdveld met getypte tekst die het weigert, houdt het formulier tegen, ook bij een druk op de verzendknop of Enter meteen na het typen: een gewoon `<form>` via de geldigheid van het element, `lintje-form` door de focus op het veld te zetten en het in de foutsamenvatting te noemen. Voorheen verstuurde de verzendknop de vorige waarde. De melding verschijnt of verdwijnt na het loslaten van een druk, zodat de knop onder de aanwijzer niet verschuift. (#433)
- `lintje-tree-view`, `lintje-sortable-list`, `lintje-timeline` en `lintje-notifications` tonen zonder data de compacte lege toestand, met `emptyText` (`empty-text`) en een eigen Nederlandse standaardzin; `empty` op `lintje-timeline` werkt tot 1.0.0 als verouderde naam (#416)
- Accordeon (`lintje-accordion`): een specimen met een toelichting in een rij; voor een host verandert er niets. (#414)
- In de eerdere huisstijl staat een `lintje-page-header` met tabs boven wat in het slot `full` van `lintje-shell` staat, zoals in de nieuwe huisstijl, nog in de kolom van de inhoud (#413)
- Een `state` die de host op `lintje-progress-bar` zet, wint ook bij 100%; zonder `state` wordt de balk bij 100% vanzelf klaar, zoals voorheen (#409)
- `lintje-date-range` staat niet meer vanzelf vet zodra er een periode is gekozen, alleen met `bold`; de filterbalk zet `bold` als de periode van de standaard afwijkt en geeft de datumreeks een verborgen `label` in plaats van `accessible-name` (#401)
- De CI draait op Node 22, zodat een mislukte test zijn bewering in de log toont; onder Node 20 crashte het foutoverzicht van Vitest. (#361)
- In de nieuwe huisstijl heeft `lintje-segmented` een rustig grijs kader met een lijn tussen de opties, en alleen de gekozen optie draagt de accentlijn. Segmenten, tabs, paginanummers en het submenu blijven bij elke keuze even breed (#360).
- `lintje-description-list` kent geen `layout="grid"`, `surface` en `columns` meer, en op een item geen `icon`, `span` en `large`: een rij vakken is `lintje-cells` (#138)
- De opengeklapte rij van `lintje-data-table` toont haar velden als vakken (#138)

### Verwijderd

- `lintje-recording-status`: een host stelt de opnamestatus samen uit `lintje-cells` (#138)

### Opgelost

- Escape sluit één laag per keer in elk element dat op Escape iets sluit of ongedaan maakt: een open tooltip neemt de eerste Escape, en van twee open zwevende lagen sluit de laatst geopende eerst. Een Escape die zo'n element beantwoordt, is daarna `defaultPrevented`: de eigen Escape-luisteraar van een host die daarop let, en een venster eromheen, doen bij die toets niets meer (#438)
- Een grafiek in een geschaalde container (`transform: scale` of `zoom` op een voorouder, of `zoom` op het element zelf) tekent op de breedte van zijn opmaak en zet zijn tooltip bij het teken; onder `zoom` wordt de hele grafiek groter, ook de as- en datalabels, waar de tekening eerst platter werd en de labels hun maat op het scherm hielden. Het toetsenbord schuift een teken op de kaart in zo'n container ook goed in beeld (#437)
- In de nieuwe huisstijl zijn een tekstveld en de knop aan zijn eind (Tonen of een actie) één kader: recht waar ze elkaar raken, zonder de inkeping in de boven- en onderlijn. (#436)
- De vastgeplakte vraag van `lintje-chat` plakt onder de tabrij van een paginakop met tabs, niet eroverheen, en houdt de focus vrij als de tabrij later verschijnt (#435)
- Elementen die hetzelfde doen, zijn gelijk getekend: een klikbare legendarij is minstens 24 px hoog, de geluidsspeler tekent de afspeelkop van de spelers (ook in forced colors), de stip "wijkt af van de standaard" is overal 6 px in de lijntint van aandacht, de "…"-knop en "Herstel standaard" reageren op de aanwijzer, een hoogte naar het venster rekent met `dvh`, toast en mededeling hebben de sluitknop van de dialogen, en `lintje-drawer` kiest zijn eerste focus zoals de dialoog (#434)
- `lintje-map` op een ondergrond zet op een telefoon de hint boven de schaalbalk en de selectie onder de kaart, vrij van een bronvermelding van twee regels (#432)
- Het specimen van een afwijkend segmentenfilter toont de stip van "wijkt af van de standaard" bij zijn label, en de filterbalk zet `modified` naast `bold` op een afwijkend segmentenfilter (#431)
- Een dialoog of groot venster ligt boven het open meldingenblad op een telefoon, sluier en kader; het blad en het zoekpaneel staan in de volgorde van de lagen (#430)
- Drie toestandsklassen die geen regel en geen test hadden, verdwijnen uit de templates van chat-invoer, logvenster en personengroep; er verandert niets zichtbaars (#429).
- In de nieuwe huisstijl hebben de knoppen en velden die hem misten de kleine hoek, ronden knoppen in een groep alleen hun buitenhoeken af en volgt een gevuld deel tegen een afgerond kader diens hoek; de teller op een knoop van de graaf heeft de kleine hoek (#415)
- Een `lintje-filter-bar` onder een `lintje-page-header` met tabs plakt direct onder de tabrij in plaats van eroverheen, en de schil houdt de tabrij en de balk samen vrij boven de focus (#413)
- Eén Escape sluit één zwevende laag, de bovenste eerst: een tooltip boven een open `lintje-popover` of `lintje-toggletip` sluit eerst, en de popover, uitleg, meerkeuzelijst en datumreeks laten een Escape liggen die een laag erboven al beantwoordde (#412)
- De balk van `lintje-toast` heeft in de nieuwe huisstijl bij elke soort de lijnkleur van zijn status, de sluitknop reageert op de aanwijzer en een schermlezer hoort bij een waarschuwing "Waarschuwing" (#411)
- Een gekozen rij ziet er overal hetzelfde uit: `lintje-log-viewer` tekent het gekozen vlak en de rand links met de foutlijn ernaast, de gekozen miniatuur van `lintje-gallery` draagt de gekozen rand, het kleurstaal van `lintje-list` staat naast de rand en `lintje-tree-view` houdt de breedte van zijn vette label vrij (#410)
- `lintje-progress-bar` tekent onderbroken in de toon van let op, zoals de badge van die staat, en toont het teken van klaar, fout en onderbroken ook zonder label, vóór de balk en zonder dat de balk hoger wordt (#409)
- De balk van `lintje-stepper` op een telefoon is op de laatste stap vol maar nog niet klaar, zolang die stap open is (#409)
- Segmenten (`lintje-segmented`): `bold` werkt, en de filterbalk geeft het door aan een segmentenfilter dat afwijkt van zijn standaard; vijf toestandsklassen zonder regel zijn weg, en een test bewaakt dat elke getekende toestandsklasse een regel heeft. (#407)
- `lintje-range single` zonder waarde verstuurt in een formulier de stap waar de greep op staat, en meldt die stap zodra de lezer de greep aanraakt, ook als hij hem laat staan (#406)
- Uitgeschakeld ziet er bij elk veld hetzelfde uit, ook over een fout: `lintje-select` op volle dekking, `lintje-file-upload` zonder foutrand, de link terug naar de standaard als gedempte tekst; `lintje-segmented` in fout krijgt de fouttint, en na een antwoord blijft de gekozen chip van `lintje-chat-questions` leesbaar en worden de andere grijs (#405)
- `lintje-multiselect` toont zonder opties geen aangevinkte "Alles selecteren" meer, een chip toont een waarde buiten de opties als zichzelf en "Alles selecteren" laat zo'n waarde staan, een rij licht op onder de aanwijzer, het zoekveld heeft de hoek van een veld en een klik naast de open lijst gaat door naar wat eronder ligt; `lintje-multiselect` en `lintje-date-range` sluiten hun lijst of paneel als ze uitgeschakeld worden (#404)
- `lintje-tag-input`: Tab voegt de aangewezen suggestie toe, zoals Enter, in plaats van de getypte tekst; Home en End wijzen in de open lijst de eerste en laatste suggestie aan (#403)
- Een dialoog of groot venster ligt helemaal boven een open lade, en een toast ligt boven elk venster, boven de knoppen in zijn voet, en blijft met aanwijzer en Tab bereikbaar (#402)
- `lintje-number-input` weigert een getypt getal buiten `min` of `max` met een foutregel op de plek van de hint, en stuurt het niet door; een reset of de host die de waarde opnieuw zet, haalt de weigering weg, ook in het datum- en het tijdveld (#401)
- `lintje-checkbox` verbergt met `hide-label` zijn label, zoals de schakelaar; de naam blijft voor een schermlezer (#401)
- Een uitgeschakelde `lintje-repeater` schakelt ook de velden in zijn rijen uit, zoals `lintje-form-section`, en geeft ze terug zoals ze waren (#401)
- `lintje-date-range` is een veld als de andere: de foutbalk van de nieuwe huisstijl en `layout="row"` werken (#401)
- Enter in een datum- of tijdveld verstuurt een gewoon `<form>`, zoals in een tekstveld; een veld dat weigert wat er getypt is, verstuurt niets (#401)
- De focusring heeft overal zijn binnenlijn, ook waar een blok om het bedieningselement hem tekent: keuzevak, radio, schakelaar, zoeken in tekst, taginvoer, teksteditor, tijdkiezer, bijlage en kaart; de ring in grafieken neemt de dikte van de huisstijl (#400)
- `lintje-map`: op een telefoon staat de schaalbalk boven een bronvermelding van twee regels, niet meer over de zoomknoppen; een test bewaakt dat elke `var(--…)` onder `src/` een gedeclareerd token noemt of een terugvalwaarde heeft (#399)
- Tegel (`lintje-tile`): zonder `message` toont en zegt een tegel in fout "Laden mislukt." en een lege tegel "Geen gegevens.". (#398)
- Dialoog (`lintje-dialog`): de sluitknop blijft grijs onder de aanwijzer terwijl de dialoog bezig is, net als in de modal en het zijpaneel; de titel leest hetzelfde token als die van de modal. (#397)
- Een klikbare rij van de tabel licht weer op onder de aanwijzer, op een breed scherm en op een telefoon; een gekozen rij houdt daarbij haar eigen vlak en rand, en een aangevinkte rij haar eigen vlak (#396)
- Icoonknop (`lintje-icon-button`): uitgeschakeld wint van actief en live, zonder vulling en met stilstaande golfjes; hover en indrukken volgen de secundaire en de tertiaire knop. (#395)
- Submenu (`lintje-sub-nav`): een ingang zonder pagina krijgt onder de aanwijzer geen onderstreping meer in de eerdere huisstijl; een ingang die niet te kiezen is, verandert niet onder de aanwijzer. (#394)
- `lintje-tabs` en `lintje-filter-zone` werken weer na een verplaatsing in de pagina: de randschaduw volgt de breedte, de zone plakt weer en gaat open weer dicht als de pagina verder scrolt (#393)
- Modal en dialoog (`lintje-modal`, `lintje-dialog`): een klik op de inhoud bereikt de host en `document` weer; alleen een klik die op de sluier begint en eindigt sluit, een sleep vanuit het kader of het kader in niet. (#392)
- Menu (`lintje-shell`): de knop om het menu vast te zetten blijft zichtbaar bij hover in de nieuwe huisstijl; het icoon viel weg in de hoverkleur. (#359)

## [0.15.0] - 2026-11-26

### Toegevoegd

- `lintje-graph`: de lezer kiest een lijn met een `id` (`GraphEdge.id`), met muis, vinger of Tab
  vanaf haar knoop. Het woord van een kiesbare lijn staat in een kader; een gekozen lijn wordt
  dikker in de rand van een gekozen knoop met haar woord vet. De dichtstbijzijnde lijn binnen
  12 px wint de aanwijzer, op een knoop wint de knoop. De host houdt de keuze in
  `GraphData.selectedEdge` en hoort `lintje-edge-select` en `lintje-edge-open`. (#356)
- Een kolom van de tabel krijgt een toelichting (`hint`): een i achter de kop opent hem, een schermlezer hoort hem als beschrijving van de kop, en "Kolommen kiezen" toont hem onder de naam. (#353)
- Een tabelkolom en een veld in het detail van een rij kunnen `format: 'date'` of
  `format: 'datetime'` krijgen. De host geeft ISO 8601; de tabel toont `05-01-2026` of
  `05-01-2026 14:30` in de tijdzone van de lezer, in een `<time>`, en sorteert op de dag of het
  moment. Een ontbrekende of ongeldige waarde sorteert het laagst, en de CSV houdt de ISO-waarde.
  (#352)
- Tabel (`lintje-data-table`): met `paging: 'host'` sorteert en pagineert de host. De tabel toont zijn pagina in zijn volgorde (`page`, `rowCount`), stuurt `lintje-page-change` en `lintje-sort-change`, wacht met `aria-busy` op de nieuwe rijen en laat downloaden over aan de host. De pager krijgt `quiet`. (#351)
- Fotowand (`lintje-photo-wall`): twee tot zes foto's van een plek of werkveld tegelijk, bijgesneden tot hun vak, elk met een kort label linksonder op de foto; op een telefoon onder elkaar. (#346)
- De hero kan een foto achter de tekst hebben (slot `backdrop`): de foto vult de band en de tekst
  staat in een blok linksonder erop, wit of in de primaire kleur. Op een telefoon staat de foto
  boven het blok. (#345)

### Gewijzigd

- De Firefox-job van de CI draait zijn testbestanden in vier shards naast elkaar, elk in een eigen
  browser, en een nieuwe push op een pull request stopt de run die hij opvolgt: de traagste job was
  Firefox met ruim 6 minuten, omdat Firefox zijn bestanden niet naast elkaar kan draaien. Hij doet
  er nu 3:08 over en de hele check zakt van ongeveer 6:40 naar 3:13. (#342)

### Opgelost

- `lintje-graph`: de initialen van een persoon in een knoop die terugstapt, vervagen niet meer tot
  onder 4,5:1 contrast; ze houden de secundaire tekstkleur, zoals de naam. (#356)
- De stijlgidstest keurt een specimen niet meer in zijn hover-stand: vóór elke controle gaat de
  aanwijzer buiten de pagina, zodat een knop onder de muis niet als contrastfout geldt. Wit op
  `inverse-secondary` over de band is 4,39:1 onder de muis en 6:1 in rust; een aanwijzer die de
  browser op een specimen liet staan, maakte dat zo nu en dan een rode run. (#344)

## [0.14.0] - 2026-11-25

### Toegevoegd

- De split pane zet twee panelen ook boven elkaar (`orientation="vertical"`), in de hoogte van `height`; de pijlen omhoog en omlaag verschuiven de verdeling, en op een telefoon blijft het een verdeling. (#340)
- Een tabel, lijst en sorteerbare lijst nemen eigen inhoud van de host in een slot dat de data noemt: in de sorteerbare lijst op de plaats van het label (bijvoorbeeld een afbeelding), in de lijst op de plaats van titel, regel en feiten, en in de tabel per cel met een kolom met `slot: true` (`<kolom>-<rij>`), met de waarde als terugval. Een klik in die inhoud klikt nooit op de rij. (#339)
- Een histogram tekent een tweede set waarden over dezelfde klassen over de eerste: zonder kleur als vergelijking (grijs), met een kleur als tweede variabele. Per set kiest de host de vulling (`fill`: gevuld, doorzichtig of geen) en de lijn langs de bovenkant (`line`: doorgetrokken, gestreept of geen); standaard zijn het gevulde staven met de tweede set als trap erover, en een doorzichtige vulling heeft altijd een lijn. Elke set heeft een eigen knop in de legenda, beide aantallen staan in de tooltip en elke set krijgt een kolom in de CSV (`comparison` op het histogram). (#335)

### Gewijzigd

- De ontwikkelafhankelijkheden zijn bij: Vitest en `@vitest/browser-playwright` 5.1.2 (zet het aantal workers per groep, dus de unittests en de browsertests draaien na elkaar), oxfmt 0.80, oxlint 1.95, Vite 8.3.8, Playwright 1.65.1 (het CI-image gaat mee), dagre 3.1.4 en axe-core 4.14.1, plus d3-force 3.0.1 met de patch van d3-dispatch, d3-quadtree en d3-timer. Aan wat een host ziet verandert niets. (#338)

### Opgelost

- Een rij met een afbrekend label in `lintje-sortable-list` staat gelijk met de andere rijen: de eerste regel houdt dezelfde lucht boven zich. (#341)

## [0.13.2] - 2026-11-12

### Toegevoegd

- `autocomplete` op `lintje-textarea`, `lintje-number-input` en `lintje-date-input`;
  `description` op `lintje-copy-button`; `level` op `lintje-kpi` en `lintje-kpi-row`;
  `source-lang` op `lintje-translator`; `lang` op een rij van `lintje-list` en een resultaat van
  `lintje-app-search`. (#288)

### Opgelost

- De nadruk in een grafiek volgt de muis weer meteen: de staaf of klasse onder de muis komt direct naar boven, ook terwijl de muis beweegt, en springt van staaf naar staaf zonder animatie, terwijl de tooltip kort meeglijdt naar zijn nieuwe plek. Alleen de tooltip wacht nog even als de muis in zijn richting beweegt, zodat je hem over een buur kunt bereiken; daar aangekomen gaat de nadruk terug naar zijn staaf. (#336)
- Een balk die blijft staan of een paneel dat over de pagina ligt, bedekt de focus niet meer: een toast staat boven de actiebalk en houdt, als hij blijft staan, zijn hoogte vrij; de vastgezette, opengeklapte filterzone en de opties van het vraagvak sluiten zodra de focus ze verlaat; een eigen balk van de host telt in de shell mee met `data-sticky="top"` of `"bottom"`; en op een telefoon loopt de vastgeplakte actiebalk van rand tot rand. (#289)
- Een schermlezer hoort de soort van een toast, wat een herkend woord in een verstuurde vraag is,
  dat de knoppen van een modal downloaden, het label van een kerncijfer als kop, bij welke kolom
  een filtergroep hoort, elke lijst als lijst, de staat van een vinkje in het gebruikersmenu, dat
  Link een venstertje opent, en de taal van een brontekst, een lijstrij en een zoekresultaat. Bij
  "Anders, namelijk" blijft de focus op de keuze en zegt het veld dat het ingevuld moet worden;
  een datum is ook als "03102026" te typen. (#288)
- In de stijlgids staat elk voorbeeld van de schil in een eigen kader, zodat de pagina één `main`
  en één `h1` heeft. Het kader tekent op de breedte van het venster, de voet van het zijmenu op
  1440 px, en verkleint tot de kolom. (#288)
- Tekst blijft heel bij een grotere regel-, letter- of woordafstand en een grotere standaardletter: een rij van `lintje-sortable-list` groeit mee, een vinkje, keuzerondje of schakelaar staat op de eerste regel van een label dat afbreekt, even hoog als voorheen, de groepskop in het open zijmenu, de bron van een logregel, de tekenaanwijzing van de kaart, een stap in `lintje-chat-steps`, de naam van een bijlage en een naam in het halterdiagram op een telefoon lopen door, het bijschrift in het vraagvak staat heel met de cursor in zijn woord, de assen, de sankey en de treemap meten met de afstand en de letter van de lezer, `lintje-stepper` meet opnieuw als zijn labels breder worden, en `lintje-time-input` is in rem. (#285)
- In het gesprek nemen nieuwe vragen de focus niet meer uit een vraagvak waarin je typt, en op een telefoon blijft dat vraagvak dan open; de fout en de hint van een vraag staan boven de keuzes en klinken met de focus (`description` op de keuzegroepen en `lintje-textarea`), een keuze die met het toetsenbord de focus krijgt, scrolt helemaal in beeld in een lijst die scrolt, en de focusring in de keuzelijst en bij een bronlink in een stap is heel; een stap zegt in woorden of hij bezig, mislukt of gestopt is; het kruisje van een bijlage die niet klaar is zegt hoe ze ervoor staat, een bijlage die uploadt zegt haar voortgang één keer en het klikvlak van het kruisje ligt niet meer over "Opnieuw"; bij een vraag met bijlagen klinkt "Jij:" vóór de bestanden. (#284)

## [0.13.1] - 2026-11-03

### Gewijzigd

- Een stapel met meer dan vijf delen in één kleur vouwt de kleinste tot één "Overig" bovenop, zoals de taart; de tooltip noemt de gevouwen delen ingesprongen eronder, de CSV elk deel. (#290)
- "Overig" van een taart, een stapel en de staaf van een sankey op een telefoon is de laatste, lichtste sport van de ladder van de variabele in plaats van grijs; heeft elk deel een eigen kleur, dan blijft het grijs. (#290)
- `--color-chart-dark-yellow-text` heet `--color-chart-dark-yellow-edge`, zoals de andere randen; geel is nooit tekst. Een host die het oude token noemt, noemt het nieuwe. (#286)

### Opgelost

- Wat een handeling oplevert, klinkt ook zonder dat de focus verschuift: het eerste aantal van het zoekveld, de telling van een tabel na laden, "Pagina 3 van 7" van de paginering, een getekend gebied op de kaart, laden en fouten van een kerncijfer (één keer per rij), een document dat niet laadt, het leegmaken van het logvenster, de nieuwe zin van de filterbalk, een keuze in de treemap en een tweede mislukte bijlage in het gesprek. (#296)
- Wat onder de muis verschijnt, blijft staan en gaat met Escape weg: de tooltip van een grafiek staat bij zijn teken en vangt de aanwijzer; een Escape die een tooltip, een uitleg of het tijdlabel van de speler wegdoet, sluit geen venster eromheen; de heatmap, het uitgeklapte zijmenu en een fragment in het transcript houden Escape bij het kleinste. (#294)
- Kleur is nooit de enige drager, en tekst haalt 4,5:1: een kerncijfer zegt "Gunstig" of "Ongunstig" naast de pijl, een menu-item zonder pagina zegt zichtbaar "niet beschikbaar", een dubbel trefwoord staat in de voet van het veld, een zoekresultaat heeft een lijn eronder, een stapel en de sankey op een telefoon geven nooit twee delen dezelfde tint, en de regelnummers van een codeblok, een vervangen antwoord, de getallen van een uitgezette kaartlaag, het aandeel naast een sankeyknoop en een gedimd vlak van een treemap zijn leesbaar. (#290)
- Randen, tekens en focusringen halen 3:1, ook in donker en in geforceerde kleuren: de foutrand van een veld, de ring van de bel, de gekozen logregel, de volumeschuif, de greep van een split pane, de schuifbalk van een tabel, het bolletje van een schakelaar, de stip van een afwijkend filter, vandaag in het maandraster, het lege vinkje, stromen en punten op de kaart, de raming, het halterdiagram, de stappen in het gesprek en drie RVO-iconen in donker. (#286)
- Kaart, grafieken, tabel en logvenster werken met het toetsenbord, met de juiste rol en een klikdoel van 24 px: het logvenster is een raster met hetzelfde toetsenmodel in de vergroting; de naam van een klikbare tabelrij is haar Tab-stop; een kaartteken met focus toont zijn tooltip, met een vorm aan zet Enter een punt, zegt de aanwijzing hoe je tekent met de aanwijzer of met de toetsen, breekt Escape eerst een tekening af en legt daarna de vorm neer, en een nieuw gebied laat het oude meteen wegvallen (Escape zet het terug); een grafiekteken dat naar zijn pagina gaat, is een link; een smalle staaf, een dunne stroom, een taartpunt, een knoop van de sankey en een smal deel van de treemap zijn een vol doel; een gekozen cel of rij houdt de focusring. (#279)

## [0.13.0] - 2026-11-02

### Toegevoegd

- De kaart heeft de twaalf provincies als ingebouwde geometrie (`geo: 'provinces'`), elk met haar ISO 3166-2-code als id (`NL-UT`) en haar Nederlandse naam, uit CBS/PDOK *Gebiedsindelingen*; een choropleet per provincie heeft geen eigen vlakken van de host meer nodig. De bundel groeit met 33 kB (5,5 kB gzip). (#283)
- `lintje-shell` heeft `focusContent()`: een host die zelf routeert, zet daarmee na de wissel de focus op de inhoud, zoals de skiplink. De handleidingen zeggen wat een host na een wissel doet (paginatitel, focus, een buur vóór het verbergen), hun sjablonen hebben een `<title>` en de viewport-regel, en de voorbeelden en de stijlgids doen het. (#277)

### Opgelost

- Focus, toetsenbord en klikdoel op zeven plekken: een codeblok in `lintje-prose` en een tegel met `content-scroll` zijn Tab-stops met een rol en een naam, de gekozen aanvulling in het vraagvak en het handvat van `lintje-range` met de focus dragen de focusring, de ring blijft heel in het scrollvak van `lintje-dialog` en op een gesplitste knop, de links van `lintje-error-summary` zijn 24 px hoog, en een klik op een dag die niet gekozen mag worden, maakt die dag de Tab-stop van het maandraster. (#295)
- Transcriptie opent een geüpload bestand niet meer vanzelf: het verschijnt bovenaan in "Recente opnames" en de focus blijft waar hij was. Een opname verwijderen en een live opname annuleren vragen eerst bevestiging. (#293)
- Wat verdwijnt terwijl het de focus heeft, geeft de focus eerst door: "Weergave" blijft open bij een keuze en een andere indeling, de punaise houdt het menu als uitgeklapte rail, een venster waarvan de opener weg is geeft de focus aan de inhoud, en de meldingen, het log, het formulier, het foutenoverzicht, de upload, de bijlagen, de filterbalk, de kaart, "Meer", de sankey en de treemap laten de focus niet meer naar `body` vallen. De focusval springt alleen bij de echte eerste en laatste stop, en de kaartknoppen en het zoekveld van het smalle log staan in de Tab-volgorde waar je ze ziet. (#292)
- Elk element herschikt op 320 px en bij 320 × 256 zonder iets te verliezen: een klein venster en de vragen van een gesprek scrollen mee bij weinig hoogte, het telefoonmenu eindigt aan de onderkant van het scherm, de uitleg onder een grote tab blijft staan, en titels, tellingen, knoppenrijen, het zoekveld en een geweigerde bijlage breken af in plaats van de pagina breder te maken. (#291)
- De telefoonvorm van `lintje-data-table` steekt niet meer buiten haar tegel: de naam houdt minstens ongeveer tien tekens en hele woorden, en past de tabel dan niet, dan scrolt hij zijwaarts in de tegel. (#287)
- De rand van een vlak op de kaart onder de aanwijzer of gekozen loopt aan elke kant heel door: een buurvlak dat later getekend is, bedekt hem niet meer half, ook op de wereldkaart en in donker. (#283)
- Sankey, raming, treemap en halterdiagram: een schermlezer hoort de namen in een sankey met links één keer en elke overgang op een telefoon als groep, een geraamde grafiek noemt waar het meten ophoudt en zegt "raming" bij de geraamde waarde, het woord "Raming" valt niet meer over "Gemeten", een onderpost van de treemap op een telefoon noemt zijn aandeel in het geheel en een klikbare halterrij begint haar naam met wat ze toont; met nieuwe specimens voor elke toestand. (#282)

## [0.12.1] - 2026-11-01

### Toegevoegd

- Specimens voor de open lijst van het rijtje personen, een accordeon met alle rijen open, een accordeonrij met acties en de voet van het zijmenu met een lange naam, en rijen in het afdruk- en het afkapcontract voor de accordeon en de voet. (#278)

### Gewijzigd

- De ontwikkelafhankelijkheden zijn bij: happy-dom 21 (laadt standaard geen CSS-bestanden en iframes meer), oxfmt 0.75, oxlint 1.90, Vitest 5.0.5, Vite 8.3.5, Playwright 1.64.1 (het CI-image gaat mee) en dagre 3.1.3. Vervangt #322. (#327)
- `lintje-sortable-list`: een rij die met een tik op een andere greep of met een pijltoets verhuist, schuift kort naar haar nieuwe plaats en blijft opgetild tot ze ligt; onder verminderde beweging staat ze er meteen. Escape tijdens het slepen zet alle rijen terug en meldt niets. (#281)

### Opgelost

- Een druk op de balk van `lintje-range`, de druk die een opgetilde verdeling van `lintje-split-pane` neerzet, een tik op een greep van `lintje-sortable-list` terwijl een rij in de hand is en een aanvulling in `lintje-chat-composer` handelen pas bij het loslaten op hetzelfde doel; loslaten ernaast of een `pointercancel` laat alles staan zoals het was. (#281)
- Een accordeon waarvan alle rijen bij het laden openstaan, tekent zich één keer in plaats van twee, en de link zegt meteen "Alles sluiten". (#278)
- Een tabel waarvan `data` nog geen `columns` heeft, tekent zijn laad-, lege of foutstaat en gooit geen `TypeError` meer; ook de CSV-download zonder `columns` gooit niet. (#276)

## [0.12.0] - 2026-10-31

### Toegevoegd

- Tabs onderaan op een telefoon: met `mobile-tabs` op `lintje-shell` staan onder 768 px de losse pagina's als tabs onder de duim, ten hoogste vijf, met Menu als laatste en het paneel van Menu als blad erboven, met alle pagina's. Met `tab-parts` kiest de host welke delen van de shell (Zoeken, Meldingen, Jij, Menu) een tab zijn; elk deel staat op één plek. Een ingang met `action` opent iets van de host in plaats van een pagina en stuurt `lintje-action` met die naam, ook in de rail en de navigatiebalk. Wat onderaan plakt, leest de hoogte van de tabs uit `--lintje-shell-bottom`, zoals het vraagvak van het gesprek. Wat uit een tab komt (Menu, Meldingen, Jij), laat de tabs zichtbaar en stopt erop; een tik op een andere tab sluit het. Een toast staat boven de tabs en zakt naar de onderrand zolang een blad van elders ze bedekt (`--lintje-toast-bottom`). Op een tab is de teller 16 px. (#325)

### Gewijzigd

- De balk op een telefoon is in beide indelingen dezelfde: de logobalk scrolt weg en een balk van 56 px blijft plakken, met de naam (en zodra de paginakop uit beeld is de titel van de pagina), zoeken, de bel, de avatar en Menu. De header van 72 px in de indeling met het menu naast de pagina vervalt. Een pagina dieper draagt Terug voor de titel (`back` in de data van de shell). Jouw menu opent op een telefoon als blad van onderen; het paneel van Menu draagt geen gebruiker meer en loopt van kort naar lang: de omgeving, Weergave, Delen en het `end`-slot, de pagina's, dan feedback en de versie. (#325)
- Elk blad op een telefoon is hetzelfde blad: Menu, Meldingen, Jij, Weergave, Delen, Zoeken en Filters komen van onderen, zo hoog als hun inhoud en ten hoogste `--h-sheet` (88vh), met een sluier erboven, hun naam en een sluitknop bovenin, en ze zakken weer weg bij sluiten. Het paneel van Menu is ook zonder tabs zo'n blad; de knop Menu in de balk blijft Menu en de balk ligt onder de sluier. De bel in de balk opende schermvullend en opent nu ook als blad. (#325)

### Verwijderd

- **Brekend:** `mobile-bar` op `lintje-shell`, met `top` en `bottom`. De balk bovenaan is er op een telefoon altijd; wie Menu onder de duim wil, zet `mobile-tabs`. (#325)

## [0.11.0] - 2026-10-27

### Toegevoegd

- Een tijdlijn: momenten langs een rail, staand of liggend, aan één kant, om en om of per kant, met vandaag op de rail en eerst de momenten het dichtst bij nu. Een moment heeft drie regels: de datum en een label boven de kop, de kop, en eronder een zin, een link en een eigen slot. Een moment kan zeggen wie het deed: een persoon met zijn rondje, of wat geen persoon is ("Systeem") met een icoon in het rondje. (#316)
- Een kaart krijgt naast `basemap` optioneel `basemapDark`: een tweede WMS-ondergrond, van hetzelfde type, voor donker. De kaart kiest op de modus van het element en vervangt bij een wissel alleen de tegellaag; zonder `basemapDark` tekent donker `basemap`. (#280)

### Gewijzigd

- De stijlgidstest draait in vier delen naast elkaar, zodat de browsertests lokaal in ongeveer 37 s klaar zijn in plaats van 1:46. (#320)

### Verwijderd

- **Brekend:** `lintje-activity-log` vervalt; een logboek is nu een `lintje-timeline`. Geef `entries` als `moments`, elk `{ who, title: what, when, at }`, het nieuwste eerst zoals voorheen en `limit="10" step="10"` voor tien per keer. De tijd staat boven de regel, of aan één kant in een kolom vóór de rail. Een naam als tekst is nu geen persoon meer en krijgt het rondje met tandwielen: geef een persoon als `Person`. Het type `ActivityEntry` vervalt met het element. (#316)

### Opgelost

- De browsertests in CI draaien in het image van Playwright, zodat de WebKit-job niet meer op een trage Ubuntu-mirror wacht en binnen zijn limiet blijft. (#321)
- De browsertest van de focusring van `lintje-segmented` slaagt ook in WebKit: hij tabt nu zoals de andere browsertests, vanuit een veld ervoor. (#308)

## [0.10.0] - 2026-10-25

### Toegevoegd

- In beide huisstijlen: `assets/logo/favicon-lint.svg`: de favicon van de huisstijl, alleen het lint op wit; de handleiding zegt hoe een host hem linkt. (#317)
- In beide huisstijlen: `lintje-footer` met `variant="compact"`: de regel en de vaste links op één rij op het lichte vlak, voor een formulier of een taakpagina. (#317)
- In beide huisstijlen: `lintje-hero` met `tone="primary"`: de paginakop als band in de primaire kleur, met het kruimelpad in het slot `breadcrumbs`, de titel en de inleiding in wit (bijna-zwart waar wit op een lichte primaire kleur geen 4,5:1 haalt, zoals bij Defensie); de voorbeeldvragen van een gesprek (`lintje-chat-suggestions`) nemen op de band zijn inkt. (#317)
- `style` in de `view` van `lintje-shell`: met een waarde biedt "Weergave" de keuze tussen de eerdere huisstijl (het menu gevuld in de themakleur, rechte hoeken) en de nieuwe (het lichte menu, de ronde hoeken), en stuurt een keuze als `lintje-view-change` `{ style }`; `corner` biedt zo de keuze tussen de ronde hoek van de band en een rechte. De host tekent hem met `data-style-version` en `data-style-new-corner` op de pagina; de voorbeelden openen in de nieuwe en tonen de eerdere op `?style=classic`. (#317)
- Eén schakelaar voor de huisstijl: `data-style-version="new"` op `<html>` tekent de nieuwe huisstijl, en elk element spiegelt de waarde op zijn host, zoals `data-mode`. Wat onder "Gewijzigd" van #317 alleen in de nieuwe huisstijl geldt (het lichte menu en de band als paginakop, de kleine en de grote hoek, de focusring, de foutmelding boven het veld, de balk en de gekleurde iconen op een statusblok, de kaderloze tertiaire knop, de accordeonrij, de koppen en het citaat, het pijlvak, de voet, de paginering, de dialoogknoppen, het submenu, de schaal, de marges, het gespiegelde donker) staat daaronder; zonder het attribuut tekent de bibliotheek de eerdere huisstijl, die tot 1.0.0 de standaard blijft, zodat een host die bijwerkt alleen de correcties ziet die onder "Gewijzigd" voor beide huisstijlen staan. `data-style-new-corner="square"` laat in de nieuwe huisstijl de grote hoek weg. (#317)
- In beide huisstijlen: de knopvarianten `inverse` (wit met het woord in de primaire kleur) en `inverse-secondary` (wit omlijnd) voor op een themavulling, zoals de band van een hero als paginakop. (#317)
- In beide huisstijlen: een geopende `lintje-menu-button` volgt op een gevulde band de hover van die band, zoals elke knop daar; de pijl van een gesplitste knop werd er blauw op blauw. (#317)
- `lintje-drawer` met `side="left"` schuift van links in; een lade draagt in de nieuwe huisstijl de ene hoek (`--radius-corner`) bovenaan aan de kant van de pagina. (#317)
- Het lichte menu van `lintje-shell`: de navigatiebalk en de rail op het oppervlak, zoals de huisstijl de navigatiebalk en de side navigation tekent, met de tekst in de primaire kleur, een rij onder de aanwijzer gevuld in de primaire kleur en de pagina van de lezer in de waas. Het is het menu van de nieuwe huisstijl; gevuld blijft dat van de eerdere, en `nav-tone` op de shell kiest het zelf. In het ingeklapte rail staan het logo, de iconen en hun badges in het midden; dat stond 2 px links van het midden, wat op een wit rail opviel. (#317)
- In beide huisstijlen: `mobile-bar="bottom"` op `lintje-shell`: onder 768 px plakt de header met de Menu-knop aan de onderrand van het scherm, de variant van de huisstijl onder de duim; het menu opent erboven. (#317)
- Bij een licht menu (`nav-tone="light"`) zijn `lintje-page-header` en `lintje-hero` (zonder `tone`) in de shell vanzelf de band in de primaire kleur, van rand tot rand; elke knop op een themavulling (deze band, de hero) tekent zichzelf omgekeerd via de `--lintje-button-*`-hooks. De kop neemt in `meta` een regel feiten en in `tabs` een rij `lintje-tabs` op zijn onderrand, op de band in zijn inkt (`--lintje-tabs-ink`); met tabbladen plakt de kop onder de balk met alleen die rij in beeld. In de nieuwe huisstijl staat de kop in de shell boven wat van rand tot rand loopt (`full`): een filterbalk staat onder de kop en plakt vandaar onder de balk. (#317)
- Het token `--radius-corner` voor de ene afgeronde hoek van de huisstijl op paginaniveau: een lint groot in de nieuwe huisstijl, weg met `data-style-new-corner="square"` op de pagina, 0 in de eerdere; een lade en een band met `narrow` lezen hem; de band zonder `narrow` en de voet lopen van rand tot rand en zijn recht. `DESIGN_SYSTEM.md` legt vast dat de marge, de inhoudsbreedte en de kolommen op een telefoon bewust van de huisstijl afwijken. (#317)
- `narrow` op `lintje-hero` en `lintje-page-header`: de band staat binnen de marges van de pagina, in de kolom van de inhoud, en draagt in de nieuwe huisstijl de ene afgeronde hoek rechtsboven (`--radius-corner`, op een telefoon een halve lint). Zonder `narrow` loopt de band van rand tot rand en is hij recht. (#317)
- `span-mobile` op elk item van `lintje-grid` (een tegel, een veld, `lintje-grid-item`): het aantal van de vier kolommen dat het op een telefoon neemt in de nieuwe huisstijl, zodat bijvoorbeeld een postcode en een huisnummer daar naast elkaar staan. Zonder het attribuut neemt een item alle vier; in de oude huisstijl stapelt een telefoon zoals eerst. (#317)
- In beide huisstijlen: `avatar` op een rij van `lintje-list`: de rij is een persoon, met de cirkel van `lintje-person` voor de titel, de initialen of de foto van de host en anders het persoonsicoon; met `swatch` krijgt de cirkel die sprekerkleur in plaats van de balk langs de rij. De sprekers in het transcriptievoorbeeld en de stijlgids gebruiken het. (#317)
- In beide huisstijlen: `lintje-language-nav`: de taalkeuze van de huisstijl, een knop met de huidige taal en de talen in een lijst eronder, de taal van de pagina gevuld in de primaire kleur; een keuze stuurt `lintje-language-change`. In `lintje-shell` staat hij in het nieuwe slot `end`, aan het eind van de balk. (#317)
- In beide huisstijlen: een taart en een donut tekenen zich in zoals de andere grafieken: met de klok mee vanaf twaalf uur, in de duur van de andere grafieken en pas als ze in beeld komen; met minder beweging staan ze er meteen. Het stond in de beschrijving van de intekenbeweging, maar was nooit gebouwd. (#317)
- Op een telefoon kiest een host per item van `lintje-grid` zijn plaats met `order-mobile`, laat een tegel inklappen tot zijn kop en een knop Tonen met `collapsed-mobile` op `lintje-tile` (of `collapsedMobile` in de `data` van een grafiek, kaart, tabel, graaf of logboek; event `lintje-toggle`), of laat een item weg met `hide-mobile`, of juist alleen daar zien met `hide-desktop`. In beide huisstijlen. (#317)

### Gewijzigd

- In de nieuwe huisstijl (`data-style-version="new"`) dragen een melding, een toast en de foutsamenvatting de balk links van de huisstijl, in de lijnkleur van hun status, naast de tint. (#317)
- In beide huisstijlen: een pagina met cijfers is breder dan een leespagina: het dashboardvoorbeeld en de dashboardgids zetten de inhoud op 1600 px (`--lintje-content-width`), en `DESIGN_SYSTEM.md` legt het vast. (#317)
- In de nieuwe huisstijl (`data-style-version="new"`) volgen de dialoog en het venster de huisstijl: de titel in de primaire kleur, de knoppen links met het antwoord eerst, en het grote venster zonder lijnen tussen kop, inhoud en voet. (#317)
- In de nieuwe huisstijl (`data-style-version="new"`) is donker het spiegelbeeld van licht: het oppervlak (een tegel, de logobalk, een licht menu) is er het donkerst (#1D1D1D), de pagina ligt een stap erboven (#282828) en de subtiele vulling weer een stap hoger; het gevulde menu staat een stap onder het oppervlak, en de band in de primaire kleur is gedempt tot een diepe, stille tint met wit erop. De statustinten, de verzonken vulling en de lijnen van de statustekens zijn daarop opnieuw doorgerekend. (#317)
- In de nieuwe huisstijl in donker staat elk veld een stap boven de pagina (`--color-bg-field`), zoals de huisstijl een donker veld tekent. (#317)
- In de nieuwe huisstijl (`data-style-version="new"`) is de focusring die van de huisstijl: een donkere lijn van 2 px met een witte lijn erin (in donker andersom), en op een themavulling de inverse ring; het oranje is er weg. De eerdere huisstijl houdt de oranje ring. (#317)
- In de nieuwe huisstijl (`data-style-version="new"`) volgt de voet de huisstijl: de regel cursief in het gewone gewicht, de kolomkoppen vet zonder kleine kapitalen en elke link met een chevron ervoor. (#317)
- In de nieuwe huisstijl is de regel van de voet groter (32 px) en zijn de kolomkoppen 20 px, een stap onder de maten van de huisstijl; de compacte voet staat op de waas van de primaire kleur. (#317)
- In de nieuwe huisstijl (`data-style-version="new"`) staan de toelichting en de foutmelding van een veld boven het bedieningselement, onder het label, zoals de huisstijl het veld opbouwt; een veld in fout krijgt een balk links in de foutkleur en het invoervak naast zijn rode rand de fouttint als vulling. Bij een los vinkje of een schakelaar blijven ze onder het label. In een rij staan de vakken van de velden op één lijn, ook als één veld een toelichting heeft; een keuzelijst vult haar kolom tot `--w-field`. (#317)
- In beide huisstijlen: het gebruikersmenu op de voet van de rail opent als paneel vlak op die voet, zo breed als de rail, en op de vulling onder de aanwijzer nemen naam en rol de tekstkleur van die vulling; zonder rijen staat er geen lijn onder de naam. `lintje-popover` kent daarvoor `gap`, de ruimte tussen anker en paneel. (#317)
- In de nieuwe huisstijl (`data-style-version="new"`) dragen een melding, een toast en de foutsamenvatting het gekleurde statusteken van de huisstijl: de vorm in de statuskleur met het teken erin wit (`TONE_ICON_COLOURED`). (#317)
- **Brekend**, in beide huisstijlen: `options-open` op `lintje-chat-composer` vervalt: de opties bij versturen staan in het paneel van zijn gesplitste verzendknop, die zelf bijhoudt of het open is. (#317)
- In beide huisstijlen: `lintje-menu-button` met `split` is de enige gesplitste knop: zonder `items` opent het pijltje de eigen inhoud als paneel, `action-disabled` zet alleen de eigen helft uit en `icon-only` toont die als alleen haar icoon. Tussen de helften staat een lijn in de inkt van het pijltje in plaats van een kier. `lintje-chat-composer` gebruikt hem voor zijn verzendknop. (#317)
- In de nieuwe huisstijl (`data-style-version="new"`) zijn de band aan de kop van de pagina (de hero als paginakop en de paginakop bij een licht menu) en de voet recht: ze lopen van rand tot rand, en de huisstijl rondt nooit een vlak dat van de pagina afloopt. De grote hoek (`--radius-corner`) staat op een lade en op een band met `narrow`. (#317)
- In de nieuwe huisstijl (`data-style-version="new"`) hebben het vinkje en de radio een rand van 1 px in de accentkleur; staan het label van een veld en het kruimelpad op de bodygrootte; is de sluier onder een dialoog, een venster en een lade het koelgrijs van de huisstijl op 80 % en in donker zwart op 60 %; en staan "Weergave" en "Delen" in de bovenbalk even dicht bij elkaar als aan het eind van de navigatiebalk. (#317)
- In beide huisstijlen blijven de logobalk en de mobiele header onder de statusbalk van een telefoon; tekent een balk in `full` onder de balk van de shell geen eigen bovenlijn meer, die er een dubbele van maakte; en komen de tooltip van een grafiek en de rij van een cirkeldiagram in op de hoverduur, en verandert alles wat onder de aanwijzer van kleur, vulling of rand verandert, dat met de hoverovergang. (#317)
- In de nieuwe huisstijl (`data-style-version="new"`) is de knop `tertiary` het derde gewicht van de huisstijl: alleen het woord in de primaire kleur, zonder rand of vulling; een pagina die daar een omlijnde knop bedoelt, kiest `secondary`. De secundaire knop kleurt er onder de aanwijzer in de waas van de primaire kleur, en elke knop is ingedrukt een stap donkerder dan onder de aanwijzer. In de eerdere huisstijl blijven de knoppen zoals ze waren. (#317)
- In de nieuwe huisstijl is een ingedrukte primaire of gevaarlijke knop de schaduwtint 2 van de huisstijl (55 % zwart in de vulling), zoals hover schaduwtint 4 is. (#317)
- In de nieuwe huisstijl (`data-style-version="new"`) toont `lintje-breadcrumbs` alleen de niveaus boven de pagina, elk een link, zoals de huisstijl het kruimelpad tekent: het laatste item zonder `href` is de pagina zelf en blijft weg. Een host geeft hetzelfde pad door als in de eerdere huisstijl. (#317)
- In de nieuwe huisstijl (`data-style-version="new"`) is lintblauw (#154273) de standaard primaire kleur, zonder thema en bij `data-theme="rijksoverheid"`: het menu is daar wit en het lint verdwijnt niet meer. De eerdere huisstijl houdt donkerblauw. (#317)
- In de nieuwe huisstijl (`data-style-version="new"`) volgt de pagina de maten van de huisstijl: een buitenmarge van één lint op een desktop en een halve lint op een tablet, een inhoud van hoogstens 1280 px (was 1360), en op een telefoon een marge van 20 px met vier kolommen en een goot van 12 px. (#317)
- In beide huisstijlen heeft `lintje-page-header` geen eigen zijpadding meer: de titel staat in lijn met de inhoudskolom eronder. Een host die die padding compenseerde, bijvoorbeeld met een negatieve marge op de paginakop, haalt dat weg. (#317)
- In beide huisstijlen tekent `lintje-tabs` onder een rij links geen leeg paneel meer: alleen wat de host eronder zet, krijgt er een. De tabrij eindigt daardoor ±17 px lager dan een host die het lege paneel compenseerde verwacht; zo'n host haalt de negatieve marge onder de rij weg, anders zakt de rij uit zijn band. (#317)
- In de nieuwe huisstijl (`data-style-version="new"`) is in de paginering de huidige pagina het licht getinte vierkant van de huisstijl met het cijfer donker en vet, in plaats van gevuld in de primaire kleur. (#317)
- In de nieuwe huisstijl (`data-style-version="new"`) staan in `lintje-prose` de koppen in de primaire kleur, en is een citaat het kader van de huisstijl: twee lijnen in de accentkleur, boven en links, met een afgeronde hoek linksboven en de bron (`<cite>` of `<footer>`) eronder achter een streepje. (#317)
- In de nieuwe huisstijl (`data-style-version="new"`) hebben knoppen (ook de icoonknop, de segmenten, de schakelgroep en de filterknop), invoervakken, het vinkje en de chips de vier kleine afgeronde hoeken van de huisstijl (`--radius-control`, 4 px); een gesplitste knop rondt alleen zijn buitenhoeken, en een voorbeeldvraag van een gesprek heeft als knop de kleine hoek. Een omkaderd blok, van kaart tot dialoog en melding, blijft recht (`--radius` 0), zoals de huisstijl het tekent. In de eerdere huisstijl staan beide tokens op 0. (#317)
- In de nieuwe huisstijl (`data-style-version="new"`) rondt ook de gesplitste `lintje-menu-button` (`split`) alleen zijn buitenhoeken: de twee helften lezen als één knop. (#317)
- In de nieuwe huisstijl (`data-style-version="new"`) heeft `lintje-select` rechts het pijlvak van de huisstijl: een vak in de primaire kleur met het witte teken, binnen de rand van het veld; ook in de filterbalk. (#317)
- In de nieuwe huisstijl (`data-style-version="new"`) is het submenu (`lintje-sub-nav`) de side navigation van de huisstijl: de pagina van de lezer vet op de lichte tint, een rij onder de aanwijzer gevuld in de primaire kleur met witte tekst. (#317)
- In de nieuwe huisstijl (`data-style-version="new"`) is de tekstschaal die van de huisstijl: `--text-h1` is er 32 px (was 28), en in `lintje-prose` lopen de zes kopniveaus af over de schaal (40, 32, 24, 20, 16, 16) in plaats van h1–h3 even groot. In beide huisstijlen komen `--text-section` (24), `--text-display` (48) en `--text-display-large` (64) erbij. (#317)
- In de nieuwe huisstijl (`data-style-version="new"`) is `lintje-expander` standaard de accordeonrij van de huisstijl: een lijn erboven en eronder, de pijl vooraan, de kop in de primaire kleur en de inhoud in lijn met de titel; de omrande kaart van voorheen is daar de variant `card`, en `leading` verandert er niets meer. In de eerdere huisstijl blijft de kaart de standaard en doet `leading` wat het deed. (#317)
- In de nieuwe huisstijl (`data-style-version="new"`) heeft een veld met een fout een rode rand van 1 px en een balk van 2 px langs het hele veld, zoals de huisstijl het tekent (`--field-error-border`, `--field-error-bar`); de eerdere huisstijl houdt de rand van 2 px zonder balk. (#317)
- In de nieuwe huisstijl (`data-style-version="new"`) heeft elk invoervak, de select en de segmenten een rand van 1 px in de accentlijn (`--color-border-field`), zoals de huisstijl een veld in lintblauw tekent; in donker de teksttint, die ook op de filterband 3:1 haalt. De uit-stand van een schakelaar houdt het grijs (`--color-choice-off`). (#317)
- In de nieuwe huisstijl (`data-style-version="new"`) heeft een waarschuwing (`lintje-announcement`, `lintje-toast`) de balk in donkergeel en het vlak in donkergeel 15 %, zoals de huisstijl een waarschuwing tekent (`--color-alert-warning-*`). (#317)
- In de nieuwe huisstijl (`data-style-version="new"`) staan de kapitalen van de naam naast het lint op 0,55 van de linthoogte, zoals de logospecificatie ze zet: op een desktop 3,5 px hoger dan op rijksoverheid.nl. (#317)

### Opgelost

- In beide huisstijlen: een grafiek zonder maat, zoals in een tegel die is ingeklapt, telde als in beeld en tekende zich onzichtbaar in; nu wacht de intro tot hij een maat heeft. (#317)

## [0.9.3] - 2026-10-21

### Gewijzigd

- De onderstreping van een gedane stap in de stepper is dun en staat los van de lijn ernaast, zodat de naam niet meer op die lijn geregen lijkt; onder de aanwijzer wordt ze dikker. (#314)

### Opgelost

- De iconen in het zijmenu staan op het midden van de tekstregel in plaats van 2 px eronder; het oogje in de filterzin op een telefoon ook. (#311)

## [0.9.2] - 2026-10-21

### Opgelost

- De pagina verspringt niet meer opzij als de zoekbox of een ander venster opent: de ruimte van de scrollbalk blijft vrij. (#310)

## [0.9.1] - 2026-10-20

### Gewijzigd

- Tijdens het slepen in `lintje-sortable-list` schuiven de andere rijen opzij naar hun nieuwe plek, omhoog en omlaag op hetzelfde moment; de lijn en de zichtbare statusregel vervallen (een schermlezer hoort de melding nog). Na het loslaten krijgt de greep alleen focus als hij die al had. (#307)
- "Afmelden" staat in het gebruikersmenu als icoon naast de naam, in de balk, in de zijbalk en op een telefoon; met de pijltjes komt het na de rijen. Op een telefoon staan de rijen van het gebruikersmenu verticaal gecentreerd, en in de indeling Boven vallen "Afmelden" en de versie niet meer onder de rand van het scherm. (#306)

## [0.9.0] - 2026-10-20

### Toegevoegd

- De voorbeelden en de stijlgids hebben een favicon: het beeldmerk van Lintje in wit op lintblauw. (#301)

### Gewijzigd

- De README begint met wat je met Lintje maakt, legt de naam en de verhouding tot de Rijksoverheid uit in een eigen kader, toont welke groepen elementen er zijn, en zegt daarna in gewoon Nederlands hoe je Lintje gebruikt en hoe je bijdraagt; de buildscripts, het uitbrengen en de bestanden van de build staan in `assets/README.md`, `CONTRIBUTING.md` en de handleiding *Laden*. De handleidingen gebruiken dezelfde woorden: stijlgids, eigenschap, pakket, venster en paneel in plaats van styleguide, property, package, modal en drawer. (#304)
- Onder 768 px opent de "Je ziet"-zin onder de header de filtersheet, met het aantal aangepaste filters en een pijl; de knop "Filters" in de header vervalt. Een losse filterbalk (`standalone`) opent voortaan ook zijn eigen sheet. (#303)
- De naam naast het lint staat zoals op rijksoverheid.nl: gewicht 625, 15 px naast een lint van 48 px en 12 px naast een lint van 40 px, met dezelfde tussenruimte, hoogte en breedte, in lintblauw (in donker in de tekstkleur); de tweede regel is rechtop. (#302)

## [0.8.3] - 2026-10-19

### Gewijzigd

- De filterbalk is in licht echt grijs in plaats van blauwgrijs, in elk thema; het zoekveld in de shell volgt hem. Donker blijft gelijk. (#299)

## [0.8.2] - 2026-10-18

### Opgelost

- De tekst en het icoon van het AI-label staan in het midden van de badge; voorheen stond de tekst te hoog. (#297)

## [0.8.1] - 2026-10-17

### Opgelost

- Een groot venster of zijpaneel zonder subtitel zet zijn titel op één lijn met het kruisje; voorheen stond de titel hoger. (#274)

## [0.8.0] - 2026-10-17

### Toegevoegd

- Entiteitendiagram `lintje-graph` in een eigen categorie, Netwerk: een host stuurt knopen, hun soorten en hun relaties, en het element deelt ze in (gelaagd, door kracht of radiaal), tekent ze als kaarten of uitgezoomd als merktekens, groepeert meer dan vijf bladeren van één soort, klapt takken in en uit met een teller in de kaart, haalt op aanvraag buren op, zoomt zoals de kaart, met een overzicht, en geeft de tekening als PNG. Boven honderd knopen wordt de indeling in een worker berekend (`dist-elements/workers/`). (#247)
- Een treemap (`kind: 'treemap'`) toont de delen van een groot geheel en hun onderdelen in één vlak; de inkt van een label op een vulling staat per kleur en per sport in één tabel. (#220)
- `<lintje-person>` toont één persoon met foto, initialen of icoon en de naam ernaast, en
  `<lintje-person-group>` een rijtje overlappende rondjes dat een lijst van iedereen opent.
  Een persoon staat ook in de tabel (`format: 'person'`), op een rij van de lijst, als feit op
  een kaart en in de geschiedenis. (#219)
- `lintje-accordion`: uitklappers gestapeld als één lijst, met de lijnen van de lijst en de pijl
  vooraan, met `exclusive` en `toggle-all`; `lintje-expander` krijgt `level` voor het kopniveau.
  (#218)
- Een lijn- en een staafgrafiek tonen na het gemeten deel een raming (`forecastFrom`) met
  optioneel haar marge (`forecast: { low, high }`): gestippeld of als open staaf, achter één grens
  met "Gemeten" en "Raming", met een open hoverpunt, "raming" in de tooltip en de grenzen en de
  soort in de tabel en de CSV. (#217)
- `lintje-chart` tekent een halterdiagram (`kind: 'dumbbell'`, "Voor en na"): één maat per rij op
  twee momenten, een grijze ring en een stip in de kleur van de variabele, met het verschil met
  teken ernaast. De host mag de as inkorten; een waarde erbuiten staat op de rand met een
  afkapteken en heet in de legenda "Buiten de as". (#216)
- `lintje-chart` tekent een sankey (`kind: 'sankey'`): hoe één aantal over twee tot vier stappen van een proces stroomt. Hij heeft één kleur en één schaal, een gearceerde stomp voor een ontbrekende stroom, toetsenbord en tooltip, een tabel per stroom en onder 768 px een staaf per bron. De vraag `parts` luidt nu "Uit welke delen bestaat het geheel, en waar komen ze terecht?". (#215)
- `lintje-chat-questions`: de vragen van de assistent in een box boven het tikveld, in de korte
  vorm (knopjes, één tik verstuurt) of in stappen met Vorige, Volgende en Versturen, met "Iets
  anders…" in elke keuzevraag en het event `lintje-questions-answer`. `lintje-chat` tekent de box
  bij `questions` op het laatste antwoord en klapt het tikveld op de telefoon in tot één regel, met
  het aantal bijlagen. (#212)
- `lintje-chart` waarschuwt in de ontwikkelbuild als een lijn, gegroepeerde staaf, dubbele as, spreiding of spinnendiagram meer dan één variabele heeft en een reeks daarvan geen kleur noemt; een vergelijking telt niet mee en het beeld verandert niet. (#208)
- De skill voor een host zoekt ook de tokens op (`reference.mjs` op `tokens.json`, per groep en te
  filteren) en controleert de eigen CSS en HTML van een applicatie met `check.mjs`: een literal
  kleur, een primitief, een token dat niet bestaat, ruimte buiten de 4 px-schaal, en als hint een
  element waar een tag voor is. `tokens.json` draagt daarvoor de groep van elk token. (#202)
- `<lintje-chat-steps>` toont wat de assistent deed voor een antwoord als een reeks stappen aan de
  rail die inklapt tot één regel: de stap die loopt, een mislukte, of het aantal en de duur.
  `lintje-chat-answer` tekent hem uit `steps`, in plaats van zijn eigen laadring, en `lintje-chat`
  tekent met `divider` een scheidslijn boven een beurt: "Gisteren", "Nieuw onderwerp" of "Gesprek
  ingekort". (#184)
- Het overzicht van de sneltoetsen heeft in zijn voet de schakelaar "Sneltoetsen van één teken":
  uit werken alleen de toetsen met Ctrl, Alt of Cmd, en de keuze blijft bewaard in de browser.
  (#183)
- `<lintje-key>` tekent een toets zoals Lintje dat binnen zijn elementen doet, en
  `lintje-description-list` toont met `keys` een waarde als toetsen; het overzicht van de
  sneltoetsen toont daarmee toetsen in plaats van labels. (#176)
- `lintje-video-player` heeft een knop "Ondertiteling" rechts in de bedieningsbalk, naast "Meer opties" en volledig scherm; zolang de ondertitels aanstaan is hij ingedrukt en onderstreept zoals een actief tabblad, met een eigen icoon `functioneel-ondertiteling`. De toets C blijft; de rij in "Meer opties" staat er alleen nog op een balk die te smal is voor de knop. (#175)
- `<lintje-attachment>` toont een bestand als stille chip van één regel: het icoon of een
  miniatuur, de naam en de maat, bezig of met een fout. Het vraagvak van de chat krijgt een
  paperclip, slepen en plakken; een bericht en een antwoord tonen hun bijlagen. (#173)

### Gewijzigd

- Alle ruimte in de invoervelden en formulieren ligt op de 4 px-schaal: de zijruimte van een veld is 16 px (was 14), de ruimte tussen een keuzevakje en zijn label 12 px (was 10), en de andere maten schuiven hooguit 2 px; de vaste hoogtes blijven. (#263)
- Ook in tabellen, lijsten, grafieken, tegels, de filterbalk, het gesprek, de kaart en de gedeelde onderdelen ligt alle ruimte op de schaal van 4 px: rijen en tegels worden 2 tot 6 px hoger, een knop in een balk 4 px breder, en een cel die wordt bewerkt maakt haar rij niet meer hoger. Een unittest faalt nu op elke ruimte buiten de schaal in de CSS onder `src/`. (#262)
- `renderStatusDot()` tekent de statusstip ook in een root zonder het element, zoals `renderBadge()`; de legenda van een grafiek kan per item een icoon en een aantal tonen; `place()` kent `bottom-center`; het plaatje van `chartImage()` tekent ronde vakken, snijdt af wat het scherm afsnijdt, en laat een element eigen bedieningselementen weglaten en eigen knoppen tekenen. (#247)
- De invoeren delen hun hostregels in `inputs/shared/input.css`, met één telefoonregel, en tekstveld, datum en tijd delen daar hun box en datum en tijd hun knop rechts in het veld. Er verandert niets zichtbaars. (#246)
- Alle ruimte in het paginakader ligt op de schaal van 4 px: de kop van een groep in het zijmenu en het telefoonmenu, de paginakop, de panelen "Weergave" en "Delen", de meldingen en het submenu schuiven 1 tot 4 px, en in de rail staat een icoon onder het midden van het logo. (#245)
- De markering van een zoekterm, het aantal resultaten, de plek van een zwevend paneel, een uniek id en een kop op het gevraagde niveau komen elk uit één functie; wat een lezer ziet en hoort, blijft gelijk. De referentie van `lintje-form-actions` zegt bij `state` wat elke waarde toont. (#243)
- Het venster van een vergrote tegel (`lintje-modal`) is zo hoog als zijn inhoud, ten hoogste het venster: een grafiek die de ruimte vult, maakt het vol, een halterdiagram of een korte tabel een lager venster. (#240)
- Het gebruikersmenu en het zijmenu tekenen de avatar met dezelfde tekening als een persoon,
  en kunnen een foto tonen; `initials` is optioneel. `who` in de geschiedenis kan een persoon
  zijn, en `value` op een feit van een kaart is optioneel. (#219)
- De knoppen Opsomming en Link van `lintje-text-editor` zijn een icoon in plaats van een woord,
  even breed als B, I en H; Link neemt het nieuwe eigen icoon `functioneel-link`. Elke knop van de
  opmaakbalk toont zijn naam als tooltip. (#214)
- De slot van `lintje-prose` is voor gewone tekst; opgemaakte inhoud gaat via `html`. Het
  specimen en de voorbeelden zetten geen koppen of lijsten meer in de slot. (#201)
- De meldingen-app leest het teruggezette concept uit `restoredDraft` en `restoredAt` van `lintje-form` in plaats van uit `localStorage`, en de handleiding over events noemt beide. Transcriptie, vertalen en catalogus wisselen van modus en thema zonder de pagina te herladen; hun links nemen de nieuwe instellingen mee. (#188)
- `lintje-date-input` en `lintje-date-range` delen één maandraster. De kalender van de datumreeks ziet er nu uit als die van de datuminvoer: zoveel rijen als de maand nodig heeft, 1 px tussen de cellen (met de tint van een periode doorlopend binnen een week), een gekozen dag met een lichtere rand ook in licht, vandaag als ring in de accentlijn in plaats van statusblauw, en de dagen buiten de maand leeg. De rijen voorkeuzes staan dichter op elkaar, als een dichte rij keuzes op `--h-option`. De dagen in de kalender heten nu `lintje-month-grid__day`. (#180)
- Wat in `lintje-audio-player` nog moet spelen, heeft een vaste, lichtere kleur van zijn spreker in plaats van die kleur op 40 % dekking: de sprekerkleur gemengd met het oppervlak (`--tint-speaker-ahead`), in licht de trede `-tint-4` van haar tintladder. De ondergrond schemert niet meer door. (#178)
- `<lintje-file-upload>` toont zijn bestanden als bijlagen in plaats van rijen, met Opnieuw als de
  host `retry` zet; een fout van de host heet voor een schermlezer "mislukt". (#173)
- "Opnieuw proberen" in `lintje-audio-player` en `lintje-video-player` laadt de opname opnieuw en stuurt nu ook `lintje-retry`, zodat een host een nieuwe `src` kan zetten of de fout kan melden. (#166)
- In de kalender van `lintje-date-range` krijgen de dagen tussen begin en eind een lichte tint van de primaire kleur, het nieuwe token `--color-range-bg`, in plaats van het bijna onzichtbare grijs. De vulling loopt in een rij zonder naad door en blijft staan onder de muis. (#164)
- Het beeld van `lintje-video-player` neemt een eigen token, `--color-media-bg`, inktzwart in licht en donker, in plaats van de kleur van tekst op een lichte vulling. Er verandert niets zichtbaars. (#162)

### Verwijderd

- **Brekend:** het veld `tableSwitch` is weg uit `ChartData`, dus een host die het nog meegeeft, krijgt een typefout. Een grafiektegel wisselt niet meer tussen grafiek en tabel: `lintje-chart` tekent geen "Grafiek" / "Tabel" meer in zijn kop. De cijfers staan in de tooltip en de CSV; een tabel die de lezer nodig heeft, staat apart. (#244)
- **Brekend:** `ChatAnswerData.choices` en de property `choices` van `lintje-chat-answer`, `kind`
  en `hint` van `lintje-chat-suggestions` en `kind` in `lintje-suggestion-select`. Een host die
  `choices` zette, zet op hetzelfde antwoord `questions` met één vraag van het soort `one` en zijn
  eigen vraagtekst, en luistert naar `lintje-questions-answer`. (#212)

### Opgelost

- Een tweede klik op de gebruiker in de voet van het zijmenu sluit het gebruikersmenu, in plaats van het opnieuw te openen. `lintje-popover` kent daarvoor `opener`: de knop die het paneel opent, als dat niet het anker is. (#238)
- Mintgroen, lichtblauw, roze, geel en oranje halen als lijn of teken in licht 3:1: ze krijgen een
  rand in hun eigen donkere kleur (`--color-chart-<kleur>-edge`), onder de lijn, om een punt van
  een spreiding of de kaart en om hun vorm in de legenda, zoals donkergeel die al had. In donker
  smelt de rand weg in de kleur. (#210)
- Een aanraking die afbreekt of buiten het element wordt losgelaten, laat niets meer achter: in `lintje-split-pane` werkt de volgende klik weer, en in `lintje-tabs` tekent een focus met het toetsenbord weer zijn ring. (#207)
- De strook van `lintje-split-pane` heeft op een aanraakscherm een onzichtbaar raakvlak van 24 px, zodat een vinger hem kan verslepen of optillen; met een muis en in beeld blijft hij 9 px. (#203)
- Het plaatje van een grafiek ("Downloaden als PNG") ziet eruit als de tegel: de titel en
  ondertitel boven, de bron onder, met de marge en de rand van de tegel, en daarbinnen de
  legenda, de astitels, de gebeurtenissen en de legendatabel van een taart, waar ze op het
  scherm staan. Een uitgezette
  reeks staat doorgestreept in de legenda en ontbreekt in de tekening. (#195)
- Een dag in de kalender van `lintje-date-input` en `lintje-date-range` is een cel van het raster
  die zelf de focus neemt, geen knop met de rol van een cel; Enter en spatie kiezen de dag met de
  focus, zoals een klik. (#193)
- In `lintje-transcript` als gegroepeerd gesprek gaat de focus van een sprekerknop die verdwijnt naar de naam van zijn beurt, niet naar de pagina. In de lijst ligt het raakvlak van de tijdcode niet meer over de sprekerknop erboven: een klik op de naam opent altijd het sprekermenu. (#174)
- Het paneel van `lintje-date-range` staat vast aan zijn veld en wordt niet meer afgesneden door een tegel of filterzone die scrolt; het klapt boven het veld als daar meer ruimte is en volgt een scroll. `lintje-multiselect` plaatst zijn paneel met dezelfde rekensom en loopt op een laag scherm niet meer buiten beeld. (#168)

## [0.7.0] - 2026-10-17

### Toegevoegd

- Een trendpijltje (`change-compact`) draagt zijn woorden in een tooltip: de hele verandering, of
  per rij een sjabloon met het nieuwe kolomveld `tooltip` (`{sleutel}` uit de rij). Een
  schermlezer hoort dezelfde woorden, en onder de focus van het toetsenbord en zonder hover staan
  ze voluit op de plaats van het pijltje. Ook een rij zonder bediening is met Tab bereikbaar om
  de uitleg te lezen. (#228)
- `lintje-text-input` krijgt `prefix` en `suffix`, een vaste tekst vóór of achter de invoer in een
  eigen vak, en `action`, een knop aan het eind die eerst vastlegt en dan `lintje-action` stuurt;
  `lintje-number-input` krijgt `prefix`, en zijn eenheid staat in hetzelfde vak. (#213)
- `lintje-radio-group` en `lintje-checkbox-group` hebben `other`: de laatste optie "Anders,
  namelijk" met een tekstveld eronder zolang ze gekozen is. De tekst is `otherText`, gemeld als
  `lintje-other-change` en meegestuurd als `<name>-other` in de post, in `lintje-values-change` en
  in het concept en de submit van `lintje-form`; een fout van de host onder `<name>-other` staat
  onder het veld (`other-error`), met een ingang in de foutsamenvatting. `OTHER_MISSING_TEXT` is
  de standaardtekst. (#199)
- Een omschrijving van een optie staat in `lintje-radio-group` ook in de gewone rijen, onder het
  label en gekoppeld aan haar radio. (#199)
- Een groepskop in een gegroepeerde, kiesbare `lintje-data-table` heeft een vinkje voor de kiesbare rijen van haar groep: aan, half of uit, ook ingeklapt en op een telefoon, en het stuurt `lintje-checked-change` zoals een rijvinkje. (#171)
- `lintje-form-actions` werpt een schaduw naar boven zolang het formulier erachter scrolt, met het nieuwe token `--shadow-sticky-up`; op zijn eigen plek onder het formulier heeft hij geen schaduw. (#160)

### Gewijzigd

- De teller van `lintje-textarea` staat rechts op de regel van de toelichting of de foutmelding,
  in plaats van op een eigen regel; past het niet naast elkaar, dan valt hij eronder, rechts. (#190)
- Een actieve `lintje-icon-button` heeft een echte rand, ook in donker en in geforceerde kleuren,
  en houdt zijn vulling onder de muis. (#189)
- De voet van het zijmenu opent het gebruikersmenu, boven de voet, met de rijen van de host,
  "Afmelden" en de versie, zoals de avatar in de bovenindeling; de losse knop "Afmelden" in de
  voet verdwijnt. `lintje-user-menu` krijgt daarvoor `variant="side"` en `folded`, en stuurt
  `lintje-toggle` als het menu opent of sluit. (#187)
- `lintje-form-actions` plakt niet bij een viewport lager dan 30 rem (een telefoon dwars, 400 % zoom): hij staat dan na het laatste veld en houdt geen ruimte vrij onderaan de scroller. (#170)
- Een open sheet van `lintje-notifications` sluit als het scherm 768 px of breder wordt, net als het menu van de shell, en de focus gaat naar de bel. Daarvoor werd hij een popover. (#169)
- **Brekend:** `lintje-row-action` van `lintje-list` stuurt `action` in plaats van `value`, zoals de tabel; beide sturen `{ id, label, action }`, en `RowActionDetail` en `RowClickDetail` staan als gedeelde types in het pakket. (#163)
- `lintje-app-search`, de sheet van `lintje-notifications` onder 768 px en `lintje-filter-sheet` houden zich vast met `DialogHold`, net als de dialoog, de modal en de drawer: de pagina erachter scrolt niet, de focus blijft erin en Escape sluit alleen het bovenste venster, met één stuk code voor alle zes. Voor een gebruiker verandert er niets. (#161)

### Verwijderd

- **Brekend:** `size` op `lintje-icon-button` is weg; het deed niets, de knop is altijd
  `--h-icon-button`. Een host in TypeScript die `.size` zet, haalt die regel weg. (#200)

### Opgelost

- Het getal in een badge staat midden in zijn vlak, in elke browser: de waarde is afgesneden op hoofdletterhoogte en basislijn, en het tellertje tilt het niet meer een pixel op. (#232)
- Een live `lintje-log-viewer` opent bij de nieuwste regel in plaats van de oudste, en blijft daar zolang je volgt, ook als een regel openklapt. Het logvenster en `lintje-chat` bepalen "onderaan" met één gedeelde regel. Tab uit een `lintje-menu-button` gaat ook in Firefox naar de volgende stop, en Shift+Tab terug naar de knop. (#211)
- Onder 768 px blijft de filterzin van `lintje-filter-bar` bij het scrollen direct onder de balk
  van de shell staan, in de zij- en in de bovenindeling, en de shell houdt de gemeten hoogte van
  de zin vrij boven de focus. (#209)
- De toelichting en de foutmelding onder `lintje-checkbox` en `lintje-toggle` beginnen onder de
  labeltekst, niet onder het vakje of de schakelaar; daarmee springt ook de toelichting bij een
  optie van `lintje-checkbox-group` en `lintje-multiselect` in. (#206)
- Elementen die na het tekenen meten (popover, tooltip, toggletip, segmentkeuze, paginering, tabs, schuifbereik, chatinvoer, filterzone, schil en paginakop) tekenen zich niet meer een tweede keer, en `/` staat één keer in het register, hoeveel `lintje-app-search` de pagina ook heeft. Een browsertest faalt voortaan op beide waarschuwingen. (#205)
- `lintje-page-header` toont zijn beschrijving ook onder 768 px buiten de shell, zodat wat de host onder de titel zet op een telefoon te lezen blijft; de afstand tot de titel is op elke breedte `--space-2`. (#204)
- `lintje-job-list` leest ook de eerste taak in een lijst die leeg laadde voor: `jobs` is
  `undefined` tot de host hem zet, en alleen die eerste waarde geldt als laden. Gaat de laatste
  taak met de focus erin, dan stuurt de lijst `lintje-jobs-empty`; annuleert de host het, dan zet
  hij de focus zelf op een zichtbaar doel, anders gaat ze naar de statusregel. (#198)
- Het lint in de logobalk groeit mee met de tekstgrootte van de lezer, net als de balk: in de logobalk en op papier neemt `lintje-logo` zijn breedte uit `--w-ribbon`. (#197)
- De foutsamenvatting, de uitgeklapte tabel en een enkele `lintje-range` worden niet meer dubbel
  voorgelezen: de samenvatting is een groep met haar kop als naam en de focus is de melding, de
  tabel wist haar laatste bericht bij uitklappen en sluiten, en een enkele schuif heet naar zijn
  label zonder de waarde, die hij één keer zegt uit `aria-valuetext`. (#194)
- `lintje-map` is een groep met de beschrijving van de kaart als naam; een stroom met focus krijgt
  de ring van elk ander teken, 3 px buiten een opening van 1 px; en het teken met focus ligt met
  zijn ring boven alle andere tekens, ook langs een rand die het met een later vlak deelt. (#192)
- De werkbalk van `lintje-document-viewer` is één Tab-stop: de pijlen lopen rond langs de knoppen,
  Home en End blijven de eerste en de laatste pagina. "Passend" staat gevuld zolang hij aan staat,
  en zijn percentage volgt de breedte van de weergave. (#189)
- De selectiebalk van `lintje-data-table` is een groep, geen werkbalk: elke knop blijft een eigen
  Tab-stop. (#189)
- Een bezig `lintje-form` zet ook elke `lintje-repeater` uit: tijdens het opslaan komt er geen rij
  bij of af, ook niet bij een rij of repeater die dan pas verschijnt. (#186)
- Een invoer in een `<fieldset disabled>` gaat weer aan zodra de fieldset aan gaat: hij is weer te bedienen, post zijn waarde en houdt een leeg verplicht veld weer tegen. `disabled` blijft van de host; de fieldset schrijft er niet meer in. (#185)
- Afgekapte tekst loopt door onder de focus van het toetsenbord, zonder hover en onder 768 px in het zijmenu van `lintje-shell`, de resultaten van `lintje-app-search`, de menurijen, `lintje-tree-view`, de rijlabels van een heatmap en de chips van `lintje-multiselect`, en staat met een aanwijzer heel in de tooltip; de stapnaam van `lintje-stepper` op een telefoon, de sprekersnaam in een `readonly` `lintje-transcript` en de naam in `lintje-document-viewer` kappen nooit meer af; een afgekapte filterzin in de dichtgeklapte filterbalk staat heel in de tooltip. (#181)
- De shell heet naar wat je ziet: de thuislink naar de organisatie in het logo, met "Naar de
  startpagina" als tooltip, en de knoppen in "Weergave" naar hun woord. `lintje-logo` zegt ook
  de ondertitel waar die getekend is, het icoon van de feedbacklink zit in de bundel (zonder
  bestand toont de link zijn woord), en een `<lintje-icon label>` houdt zijn label tijdens het
  laden en zonder bestand. (#177)
- Het label van een knop loopt door op een volgende regel onder de focus van het toetsenbord, zonder hover en onder 768 px, en een afgekapt label staat heel in de tooltip; een filterchip van `lintje-data-table` loopt altijd door en blijft binnen de tabel. (#167)
- `lintje-form-actions` scrolt een element met focus dat deels onder de vastgeplakte balk valt, helemaal van zich vrij, met rand en padding; in WebKit bleef de onderkant van een tekstveld bedekt. (#165)
- De menuknop en de knop Filters zeggen hun staat één keer: de menuknop van `lintje-shell` op een telefoon en de knop "Menu" van een ingeklapte navigatiebalk heten "Menu" of "Sluiten", naar hun woord, zonder `aria-expanded`, en de knop van `lintje-filter-zone` heet in beide standen "Filters", met `aria-expanded`. (#159)
- Een knop en de datumreeks zeggen hun hele staat aan een schermlezer: een uitgeschakelde `lintje-button` met een reden leest ook zijn beschrijving, de telefoonknop "Filters" van `lintje-data-table` zegt dat hij een venster opent en of het open is, beide helften van een gesplitste `lintje-menu-button` zijn `aria-disabled` terwijl hij bezig is, en het raster van `lintje-date-range` is meervoudig te kiezen. (#157)
- Een afgedrukte `lintje-data-table` houdt geen lege cellen over in een groepskop, een subtotaalrij en de totaalrij: die rijen hebben per vinkjes-, detail- en actiekolom een eigen cel die op papier met de kolom verdwijnt, zodat ze niet meer opschuiven ten opzichte van de rijen eronder. (#156)

## [0.6.0] - 2026-10-16

### Toegevoegd

- De kaart neemt `size`, op de kaart en per laag: `min`/`max` zetten het pixelbereik van een
  punt (standaard 3–18), `by: 'none'` tekent elke punt op `min` zonder groottesleutel in de
  legenda, en `zoom: true` laat de straal met de zoom meegaan, tussen 2 en 28 px. Nieuw specimen
  *Kaart · puntgrootte met de zoom*. (#225)
- Een kaartreeks krijgt met `seriesStyles` een eigen stijl — een datakleur of `neutral` (het
  vergelijkingsgrijs), en/of een van de zeventien vormen — los van haar naam; punten, legenda en
  selectiepaneel tekenen dezelfde stijl. Een reeks zonder stijl is wat ze was. Nieuw specimen
  *Kaart · reeksen in één kleur*. (#224)
- Een stap van `lintje-stepper` kan eigen inhoud dragen: een stap met een `value` heeft een slot
  met die naam. In de kolom staat de inhoud van elke stap onder zijn kop; in de rij en op een
  telefoon alleen die van de huidige stap, onder de rij of de balk. De referentie noemt een slot
  met een gebonden naam, zoals dat van `lintje-tabs`, als één slot per item. (#143)

### Gewijzigd

- De build minificeert de modules en de ingesloten CSS: `lintje.js` gaat van 1,9 naar 1,5 MB (gzip van 468 naar 389 kB), `tag/map.js` van 624 naar 438 kB. De CSS wordt niet omlaag vertaald: `color-mix()` en `oklch()` blijven zoals ze geschreven zijn. (#221)
- De unittests delen één happy-dom-venster per worker en `npm run test:unit` draait daardoor bijna drie keer zo snel; `src/bundle/unit-setup.ts` zet vóór elk bestand de pagina terug, en een test die een lege registry nodig heeft of een module mockt, draait in het project `unit-window`. (#221)
- Een klikbare rij van `lintje-data-table`, een teken in `lintje-chart` en een markering op
  `lintje-map` met een `href` gaan erheen na hun event, en een selectie ongedaan maken gaat naar
  `clearHref`. Een klik met een modifier of de middelste knop opent de `href` in een nieuw tabblad.
  Een host die zelf navigeert of `selectedId` zet, annuleert het event. (#149)
- Geen hover neemt nog `--color-bg-selected`; een herkende term met toelichting toont onder de
  muis een dikkere lijn. (#139)

### Opgelost

- Een brede tabel krijgt geen verticale scrollbalk meer naast zijn smalle horizontale: het vak
  scrolt alleen opzij. (#226)
- De legendatabel onder een taart houdt haar kolommen ook in Edge: de rijkop is weer een
  tabelcel, zodat aantal en % onder hun eigen kop staan; een lang etiket springt in onder zijn
  eerste regel, met het kleurblokje op die regel. (#222)
- Een schermlezer hoort de nieuwe waarde na − of + in `lintje-number-input`, de beschrijving van
  een gekozen optie in `lintje-segmented` en een wisselende verbinding in
  `lintje-recording-status`; een cel met een toon in `lintje-description-list` draagt het woord
  van haar teken verborgen vóór de waarde. (#196)
- De focusring van een optie van `lintje-segmented` naast de gekozen optie is aan alle kanten heel,
  en de knop van `lintje-file-upload` houdt zijn focus tijdens en na een sleep over de pagina.
  (#191)
- Een groep in de navigatiebalk die een tik opende, sluit niet meer meteen weer als er een muis
  op de pagina staat: het verlaten van de balk sluit alleen een groep die onder de muis openging.
  (#182)
- `lintje-expander`, `lintje-explainer` en `lintje-filter-zone` laten hun inhoud los zodra hun
  hoogte staat; ze wachten alleen op een overgang van de hoogte die echt loopt. (#179)
- Na wissen leest `lintje-find` geen melding meer voor die nog onderweg was. `lintje-notifications`,
  `lintje-log-viewer`, `lintje-find`, `lintje-card` en `lintje-card-list` spreken via de gedeelde
  live-regio, dus ook dezelfde melding twee keer na elkaar klinkt twee keer. (#158)
- Een element dat zijn vorm kiest naar zijn eigen breedte, meet een frame later, zodat de browser
  geen `ResizeObserver`-lus meer als fout van de pagina meldt; een lusfout laat de browsertest
  falen. Onder verminderde beweging loopt alleen opacity nog, en staan de focusring en een
  kleurwissel meteen. (#152)
- `lintje-segmented` blijft een rij als hij hoogstens één pixel te breed meet: bij zoom in Safari wisselde hij eindeloos tussen rij en kolom tot de pagina werd afgeschoten. In de transcriptie-app delen "Soort gesprek" en "Opnemen met" de breedte niet meer 50/50, zodat de soorten naast de recente opnames op één rij blijven. (#151)
- Na nieuwe data sluit de tooltip van het toetsenbord en wordt de statusregio leeg; de volgende
  pijltoets begint binnen de nieuwe data. Een taart neemt altijd de focus en loopt met de pijltjes
  door haar delen, en zonder legendatabel staat de gewone legenda boven de taart. (#150)
- Op een aanraakscherm sluit een tweede tik op een geopende groep in de navigatiebalk hem weer. Muis,
  toetsenbord en "Menu" werken zoals ze deden. (#148)
- Een bestand dat naast de dropzone van `lintje-file-upload` valt, opent niet meer in de browser:
  zolang de upload bestanden aanneemt, doet zo'n bestand niets en zegt de aanwijzer buiten de zone
  dat loslaten niet kan. De zone wijst zichzelf aan zolang je sleept en vult zich pas als het bestand erboven hangt. (#147)
- Een melding klinkt ook als ze er meteen staat, of voor de tweede keer. Het woord van het wachtvak
  van `lintje-streaming-text` wordt voorgelezen, en dezelfde melding twee keer na elkaar klinkt
  twee keer in `lintje-tag-input`, `lintje-file-upload`, `lintje-repeater` en
  `lintje-sortable-list`. (#146)
- De terugzetknop van een veld noemt het veld na zijn eigen woorden, en `reset-label` werkt nu
  ook op `lintje-text-input` en `lintje-textarea`. Een natief veld in `lintje-form` krijgt bij een
  fout de melding als `aria-description`. (#145)
- In donker halen de stip van een gekozen keuze in een menu, de balk van een gekozen rij, de lijn
  onder een term, een link in een getinte cel van `lintje-description-list`, de vulling en het
  spoor van `lintje-progress-bar`, een foutstap in `lintje-stepper` en de tijdcode op een getint
  fragment hun contrast. (#139)
- De stippellijn "lage zekerheid" van `lintje-highlight` haalt in licht 3:1 op haar tint. (#139)
- De focusring haalt in licht 3:1 op elke lichte ondergrond, ook op de waas van de hero: hij is
  daar een donkerder oranje; in donker blijft hij het oranje van de huisstijl. (#139)
- Het omgevingslabel haalt 4,5:1: de tekst is bijna-zwart op het oranje accent en blijft wit op
  het blauw van defensie. (#139)
- Een gestapelde staaf leest zijn percentages ook in donker: "Overig" is daar iets lichter, en een
  label op de rest neemt de tekstkleur. (#139)
- Escape sluit een toast alleen nog vanuit de toast zelf, en de Escape die een opgetilde verdeling
  van `lintje-split-pane` terugzet, sluit geen venster eromheen meer. (#139)
- `lintje-popover` vraagt ook om te sluiten als de focus hem verlaat (`lintje-close` met
  `reason: 'focus'`); de linkdialoog van `lintje-text-editor` en de panelen van
  `lintje-data-table` laten de focus dan waar hij heen ging. (#139)
- De trendlijn van een staafgrafiek breekt bij een ontbrekende waarde in plaats van die te
  overbruggen; een losse bekende waarde is een stip, zoals in de lijngrafiek. (#139)
- Een invoer met `required` houdt een native formulier tegen zolang hij leeg is, voor elke invoer
  en niet alleen tekst, getal en textarea, met de melding van de browser bij het
  bedieningselement. (#139)

## [0.5.1] - 2026-10-15

### Gewijzigd

- Donker houdt de volgorde van licht: menu onder pagina onder oppervlak. De pagina ligt halverwege
  het menu en het oppervlak, zodat een band, een tegel en de logobalk erop staan; de hero-waas
  ligt onder de pagina, zoals in licht. (#137)
- Een inhoudsfout in een tegel, een tabel of een kerncijfer is de toon fout, zoals de losse melding; de foutsamenvatting en een geweigerd bestand nemen het teken en de tint van die toon. Secundaire tekst is één token, `--text-small` (`--text-meta` en `--text-tile-sub` blijven als alias). De duren van de menurail hangen aan `--dur-rail`, de maten van hero en transcript staan op de tekstschaal, en de ruimte tussen een icoon en zijn woord is `--space-2`. (#136)
- Wat nog openstaat, staat als issue op GitHub; `docs/OPEN_ISSUES.md` is weg. Een issue met het label
  `agent` zegt wat er mis is, hoe het moet zijn, waar het zit en wanneer het klaar is. (#135)

## [0.5.0] - 2026-10-14

### Toegevoegd

- `<lintje-log-viewer>` toont logregels die live binnenkomen en volgt de nieuwste tot je omhoog
  scrolt; een balk eronder telt wat erbij kwam. Filteren op niveau, zoeken met `lintje-find`,
  kopiëren en downloaden, het venster leegmaken, acties van de host, en ook regels zonder tijd of
  niveau en ruwe uitvoer. (#49)

### Gewijzigd

- Elke grafieklegenda schakelt op dezelfde manier. Elke reeks en elke referentielijn (drempel,
  mediaan) gaat uit vanuit de legenda, ook in de gestapelde staaf, de grafiek met twee assen, het
  histogram en de radar; een reeks die alleen staat alleen als er een referentielijn naast staat.
  De heatmap gebruikt dezelfde legenda boven het rooster, en een uitgezette klasse dimt haar
  cellen. Wat je uitzet vervaagt, recht en heen en terug even lang, of krimpt in een stapel of
  groep, en tekent niet opnieuw in; de assen blijven staan. (#57)

### Opgelost

- De schetsen op de kaartjes van de stijlgids kloppen met hun element: de stepper is
  horizontaal, het filterblad schuift van onderen in, de lijst markeert alleen de gekozen rij, het
  label van een filter toont zijn stip en de voet heeft kolommen; geen rij wordt meer afgesneden
  en de lichtste vakjes en vlakken zijn ook in donker te zien. (#92)
- Het doel van een kerncijfer met een balk als schaal staat boven de balk naast zijn streep, zodat
  het label nooit meer over het eindgetal van de schaal loopt. (#64)
- Een klik op een stapknop of de wisknop van `lintje-find` geeft die knop ook in Safari de focus,
  zodat Enter of spatie verder stapt en de focus niet terugvalt op de pagina. (#50)

## [0.4.0] - 2026-10-13

### Toegevoegd

- `lintje-chart` tekent het spinnendiagram (`kind: 'radar'`): het profiel van een tot drie
  lagen over vijf tot acht assen op een schaal, met een grijze vergelijking en een norm. Van
  meer lagen vult alleen de laag die de lezer in de legenda aanwijst; een ontbrekende waarde
  breekt de lijn en arceert de spaak; onder 768 px wordt elke as een rij staven. (#46)
- De stijlgids heeft een groep Fundament met drie pagina's, Kleur, Typografie en Maat en
  beweging: elk token dat een component mag noemen, met zijn waarde in de gekozen modus en het
  thema en zijn commentaar uit `tokens.css`, en getekend: kleuren als vlak, de tintladders als
  tegels, hoeken, focus en schaduwen als vorm, bewegingen om af te spelen. De build schrijft de
  tokens in `tokens.json`.
  `lintje-token-value` is terug: het toont wat een token op zijn plek berekent, een kleur als
  staal en hex, een lengte in rem ook in px en een tekststijl als dikte, maat en regelhoogte;
  `no-swatch` laat het staal weg. (#45)
- `<lintje-find>` vindt een woord in wat al op het scherm staat en gaat langs de treffers: één
  vak met de teller, vorige, volgende en wissen erin, zodat typen niets laat verschuiven.
  Transcriptie gebruikt het in plaats van het eigen zoekveld. (#43)

### Gewijzigd

- Elke tag is een bouwsteen of samengesteld, met de basis (tokens, iconen, gedrag) eronder; de
  stijlgids toont bij elke tag zijn laag, waaruit hij bestaat en waarin hij gebruikt wordt.
  `src/primitives/` is opgeheven: elke tag staat in de map van zijn categorie. Voor een host
  verandert er niets. (#47)
- De pipeline draait de browsertests per browser in een eigen job, naast de andere checks, en
  binnen een browser meerdere testbestanden tegelijk; de stijlgidstest wacht niet meer op een
  animatie die al afgelopen is, en de release roept dezelfde checks aan. (#39)
- De changelogregel van een pull request staat in een eigen bestand,
  `changes/<nummer>-<titel>.md`, niet meer onder `[Unreleased]` in `CHANGELOG.md`; twee pull
  requests botsen zo niet meer. `npm run release` zet de bestanden per kop bij elkaar, de nieuwste
  bovenaan, en haalt ze weg. (#36)

### Opgelost

- De browsertests in Firefox draaien hun bestanden na elkaar. Firefox houdt de pointer capture van
  de muis over al zijn pagina's vast, zodat een klik in een ander testbestand op een gesleepte greep
  landde en de sleeptests van `lintje-split-pane`, `lintje-sortable-list` en de schil af en toe
  faalden. (#48)
- `lintje-map` op papier: kreeg de kaart haar papiermaat vóór het bericht dat de pagina naar
  papier gaat, dan toonde ze alleen het midden van wat op het scherm stond; nu altijd het hele
  gebied. (#39)

## [0.3.0] - 2026-10-12

### Toegevoegd

- `lintje-segmented` toont een aantal per optie: `count` op `FilterOption` wordt de tellerbadge
  achter het label, zoals in `lintje-tabs`. (#33)
- Welke grafiek welke vraag beantwoordt (`CHART_KINDS`, `CHART_QUESTIONS`): per soort haar
  Nederlandse naam, de vraag van de lezer, waarvoor je haar neemt en wanneer een andere beter
  past. Het principe staat in `DESIGN_SYSTEM.md`; de stijlgids kiest er een grafiek mee. (#25)
- `dist-elements/data-types.json`: de types uit de broncode veld voor veld, met hun
  toelichting, en per variant van een union op `kind` een eigen lijst (`scripts/manifest.mjs`).
  (#25)
- **`lintje-dialog`, het kleine venster** voor een vraag of een kort formulier, naast
  `lintje-modal`, het grote voor inhoud. `alert` maakt er een `alertdialog` van zonder
  sluitknop, `persistent` laat Escape en de achtergrond niets vragen, `wide` geeft de breedte van
  een formulier, en met `busy` wacht de knop van het antwoord terwijl de andere uit staan. De
  knoppen komen in `actions`; de focus gaat naar wat `autofocus` heeft. De bevestiging, de sessie
  die verloopt en de sneltoetsen zijn recepten ervan in de stijlgids. (#31)
- `lintje-data-table` als werkblad: een kolom met `format: 'label'` tekent een waarde als badge
  met woord, toon en icoon (`labels`); `totals` geeft de totaalrij van de host en `groupBy` zet
  de rijen per waarde onder een kop, met `groupTotals` als subtotalen en `groupsPerPage`; met
  `detailFields` of een verborgen kolom klapt elke rij open voor wat haar kolommen niet tonen,
  op desktop en telefoon dezelfde lijst. "Filters wissen" bij twee of meer filters,
  "Terugzetten naar standaard" in de kolomkiezer, en `lintje-pagination` zegt met
  `filtered-from` dat een filter de telling versmalde. `lintje-badge` krijgt `icon`. (#29)
- **Eén toonset.** `Tone` (neutraal, subtiel, bezig, gelukt, let op, fout, informatie, aandacht,
  live), `WorkState` (wachtrij, bezig, onderbroken, klaar, mislukt, geannuleerd) en
  `ContentStateKind` staan één keer, in `primitives/shared/tone.ts`, en `src/types.ts` exporteert
  ze. `lintje-status-dot` neemt elke toon naast zijn vier leveringswoorden; `lintje-card` en
  `lintje-description-list` elke toon met haar glyph; `lintje-announcement` kent de soort
  `error` (te sluiten, anders dan een storing); `lintje-toast` kent `info` en `warning`, en
  `shell.showToast(text, kind)` geeft de soort door; `lintje-kpi` heeft `message` en
  `last-known`, zoals elke tegel (`KpiData` erft `ContentState`). (#26)
- De paginakop klapt acties die niet op één regel passen in naar één menu "Meer", vóór de
  knoppen die blijven staan; de laatste knop, de primaire, blijft altijd in het zicht en een menu
  met één rij bestaat niet. Gemeten, niet per breekpunt (`components/shared/overflow.ts`). (#23)
- `lintje-checkbox-group`: meer keuzes onder één label, een vinkje per optie, met één hint en
  één foutregel voor de groep, zoals de radiogroep. De waarde is `selected`, de aangevinkte
  waarden in de volgorde van de opties; een `description` staat onder haar optie. (#19)
- `lintje-sub-nav` krijgt `expanded`: elk niveau staat er, niet alleen dat op het pad van de
  lezer. Daarmee is het submenu ook de inhoudsopgave van een lange pagina; hoe een host hem
  vult, de sectie in beeld volgt en naast de tekst laat plakken, staat in de nieuwe handleiding
  `docs/guides/page-contents.md`. (#24)
- Het gestapelde vlak als grafieksoort (`kind: 'stacked-area'`): de onderverdelingen van één
  variabele in haar tintladder, de donkerste onderaan; een ontbrekende waarde breekt haar laag en
  alles erboven af, de lagen eronder blijven staan. Een laag aan- of uitzetten laat de as staan en
  laat de laag groeien of krimpen over het nieuwe token `--dur-layer`. De tooltip sluit af met
  een totaal en de tabel krijgt een kolom Totaal. Daarvoor krijgt `TooltipRow` een `divider` en
  `core/motion.ts` een `easing`. (#11)
- Een lijngrafiek toont gebeurtenissen (`events`): een genummerd vierkantje boven de categorie,
  met de tekst in een lijst onder de grafiek, in de tooltip, de tabel en de CSV. (#12)
- Afdrukken geeft een nette pagina, staand en liggend: altijd licht en wit, met een eigen marge,
  zonder telefoonvorm, bediening of beweging, met het embleem en de naam van de applicatie
  bovenaan, elke tegel heel op een vel en een tabel die tussen zijn rijen breekt (`breakable` op
  `lintje-tile`). Een kerncijfer toont op papier zijn waarde, ook als het nog niet in beeld was,
  en een kaart het gebied dat de lezer zag. (#22)
- De foutpagina (`lintje-error-page`): de code met een teken voor geen toegang en een storing,
  een titel in woorden, de tekst, een slot voor een zoekveld of melding en een voor de knoppen,
  een referentie met kopieerknop en de lijst "Verder naar". De stijlgids toont niet gevonden,
  geen toegang, een storing en gepland onderhoud. (#18)

### Gewijzigd

- De stijlgids heeft een pagina per element: wat het is, de voorbeelden een per rij met hun naam
  ernaast en hun code in een expander (markup, script en JSON voor een pagina die een server
  rendert, gelezen uit wat het voorbeeld tekende), de referentie met de velden van `data`, waar het
  in de voorbeeldapplicaties staat en hoe je het laadt. De pagina van een categorie is een
  overzicht met een schets per element. `lintje-chart` toont één soort tegelijk, gekozen op de
  vraag van de lezer, met haar staten eronder. De delen van een elementpagina staan in tabs
  (`&tab=`). `#el-…` leidt naar de nieuwe pagina. (#25)
- **Brekend:** `lintje-confirm-dialog`, `lintje-session-expiry` en `lintje-shortcuts` zijn weg:
  een bevestiging is een `lintje-dialog alert` met de knoppen van de host, een sessie die
  verloopt een `lintje-dialog alert persistent` en het teruggezette concept een
  `lintje-announcement`. `lintje-modal` verliest `narrow` (een formulier is een
  `lintje-dialog wide`), heeft geen kop "Vergroot" meer en zet `csv` en `png` standaard uit. Het
  overzicht van de sneltoetsen is een `lintje-dialog` die de pagina vult uit `shortcuts()`.
  Modal, dialoog en drawer delen hun scrollvergrendeling, focusval en Escape
  (`components/shared/dialog.ts`). (#31)
- De voorbeeldapplicatie Meldingen gebruikt de tabel als werkblad: Ernst en Status staan als
  label, alleen een hoge ernst gevuld, en een rij klapt open voor haar locatie en notitie. (#32)
- Het kopcommentaar van elke tag, dat de stijlgids onder "Over deze tag" toont, heeft één vorm,
  vastgelegd in `CONTRIBUTING.md`. De eventregels zijn compleet: ook `lintje-reset` van elk
  invoerveld en `lintje-seek` van de videospeler. (#30)
- De kop van `lintje-data-table` zegt alleen wat nu geldt: sorteerpijlen alleen op de gesorteerde
  kolom en elders onder de aanwijzer of met focus, en een gefilterde kolom draagt alleen haar
  gevulde trechter, zonder vlak of stip. De kolomkiezer is een stil icoon met drie kolommen
  (`functioneel-kolommen`, nieuw eigen icoon) en een tooltip in de kop van de laatste kolom, in
  plaats van het tandwiel. De telling staat één keer. Een naam die opent is donker,
  onderstreept onder de aanwijzer, en een drempel dichtbij is een teken en vet in plaats van een
  gele vulling. Sorteren en bladeren laten de kolommen staan: een kolom neemt de breedte van
  haar breedste waarde over alle rijen, en de sorteerpijlen staan boven elkaar. De kop van een
  filterbare kolom draagt een trechter, een nieuw eigen icoon (`functioneel-trechter`). (#29)
- De tegel stelt leeg en fout samen uit dezelfde blokken als `lintje-empty-state` en
  `lintje-announcement` (`primitives/shared/announcement-block.ts`, `empty-state-block.ts`), en
  alle drie de toestanden zijn een live-regio van de tegel: ook een tegel die leeg wordt, wordt
  uitgesproken, en het skelet van een grafiek zwijgt erin. Grafiek, kaart en tabel geven `state`,
  `message` en `last-known` aan de tegel. `renderChartEmpty`, `renderChartError` en
  `liveAnnouncement` zijn weg; `announcement.css` en `empty-state.css` zijn de blokken in
  `primitives/shared/`. (#27)
- **Brekend:** `lintje-progress-bar` zegt zijn staat met `state` (`busy`, `done`, `error`,
  `paused`), de staat van werk, in plaats van `tone` (`run`, `done`, `error`, `paused`); het type
  `ProgressTone` heet `ProgressState`. `lintje-job-list` en `lintje-list` zijn mee. (#26)
- **Brekend:** `lintje-announcement` heeft geen `compact` meer: een melding kiest haar marge naar
  haar eigen breedte, krap onder 560 px en ruim daarboven, op dezelfde grens als haar actie. Een
  `compact` dat blijft staan, doet niets. (#35)
- De telefoonvorm geldt alleen op een scherm: `MOBILE` is `screen and (max-width: 767px)`, en een
  host schrijft zijn eigen telefoonregels zo. (#22)

### Opgelost

- `lintje-data-table`: een tabel die breder is dan zijn plek en zijwaarts scrolt, is met het
  toetsenbord te bereiken; het scrollvlak krijgt dan de focus, een rol en de caption als naam,
  zoals het blok van `lintje-code` (WCAG 2.1.1). (#25)
- `lintje-map` gooit geen fout meer als de kaart weggaat terwijl een zoom nog loopt: Leaflet
  rondt de zoom af op een timer die `remove()` laat staan, en die las de weggehaalde kaart. (#20)

## [0.2.0] - 2026-10-10

### Toegevoegd

- `lintje-slot-picker`: een tijd voor een afspraak kiezen, de dagen naast elkaar met hun tijden
  als opties; een volle tijd blijft staan met het woord "Vol", een dag zonder tijden zegt dat.
  (#8)
- `lintje-time-input` opent een lijst met tijden van `min` tot `max`, om de `step` minuten, zoals
  het datumveld zijn kalender: met de klokknop of Alt+pijl omlaag, en te typen blijft het. (#8)
- `lintje-kpi` zet één kerncijfer op zijn schaal met `gauge`: een halve boog met het getal in de
  mond (`shape: 'arc'`) of een balk eronder (`shape: 'linear'`), met het doel gestreept. Het type
  `KpiGauge` staat in `src/types.ts`; `lintje-kpi-row` geeft het door. (#13)
- Het histogram als grafieksoort (`kind: 'histogram'`): klassen die elkaar raken, labels op de
  grenzen, een open laatste klasse, een mediaan en een drempel. (#9)
- `lintje-kpi` toont het verloop van zijn variabele met `sparkline`: een lijn met haar vlak in de
  kleur van de variabele, zonder assen, geschaald van de laagste tot de hoogste waarde; een
  ontbrekende waarde breekt de lijn en de beschrijving is het tekstalternatief. Het type
  `KpiSparkline` staat in `src/types.ts`; `lintje-kpi-row` geeft het door. (#15)
- Het spreidingsdiagram als grafieksoort (`kind: 'scatter'`): een reeks is een kleur en de vorm
  die die kleur op de kaart heeft, met een norm, datalabels voor de punten die de host noemt en een
  tabel met een rij per punt. (#10)
- **De kaart kent `controls`.** Een host zet elk onderdeel van `lintje-map` aan of uit: `zoom`,
  `wheel`, `drag`, `reset`, `lasso`, `circle`, `rect`, `scale` en `legend`. Zonder waarde staat
  alles aan behalve de tekenvormen. Nieuw is de schaalbalk rechtsonder: een ronde afstand met een
  beugel zo lang als die op de kaart, die met zoomen meeloopt. (#16)
- **Een gebied kiezen op de kaart.** Met `controls.lasso`, `controls.circle` of `controls.rect`
  staat onder de zoomknoppen een tekenvorm; bij twee of meer opent één selectieknop met een
  hoekje het menu van de vormen, en toont hij de vorm die in de hand is. Een vorm blijft in de
  hand na het tekenen — een nieuw gebied vervangt het vorige — tot een klik op de knop, Escape of
  de reset haar neerlegt. Slepen tekent het gebied in één beweging; klikken zet de hoeken van een
  lasso, het midden en de rand van een cirkel of twee hoeken van een rechthoek, en onderaan staat
  hoe. De kaart stuurt `lintje-area-select` met het gebied en de ids van alle marks erin — een
  rechthoek als lasso van vier hoeken —; een host bewaart het gebied in zijn URL en geeft het
  terug als `selectedArea`. Alleen wat helemaal in het gebied ligt telt; tijdens het tekenen licht
  dat op. Het gebied blijft staan tot het wordt weggeklikt in het paneel linksonder (op een
  telefoon onder de kaart), met Escape of met de resetknop, die het huisje vervangt en zicht,
  mark en gebied terugzet. (#16)
- **De legenda van de kaart leest per laag.** Eén regel per laag, ook bij één laag: haar naam
  met een vakje dat de laag aan en uit zet, haar sleutel — de klassen van 0 tot het maximum, drie
  cirkels met het bereik of een wig met het bereik — en haar eigen reeksen, elk een schakelaar;
  een kleur in twee lagen schakelt per laag. Meer dan drie lagen vouwen onder "Nog n lagen"; de
  vergroting toont alles, met het bereik per klasse en de cirkels genest op ware maat. Een mark
  die uitgaat krimpt of vervaagt, en komt van west naar oost terug. Op een telefoon is de kaart
  280 px hoog, met alle knoppen op de aanraakmaat. (#16)

### Gewijzigd

- **Brekend:** `lintje-chart-tile` heet `lintje-chart` en `lintje-map-tile` heet `lintje-map`,
  in de build `tag/chart.js` en `tag/map.js`. De typen volgen: `ChartTileData` wordt `ChartData`,
  `MapTileViewData` wordt `MapData` en `MapTileData` wordt `MapSpec`; een `ChatBlock` noemt
  `kind: 'chart'`. (#14)
- **De kaart is één kaart, op Leaflet.** Met of zonder `basemap` draagt Leaflet de kaart en tekent
  Lintje de data zelf in zijn svg, dus slepen, dubbelklik, knijpen en het wiel met Ctrl of ⌘
  werken overal gelijk; zonder die toets scrolt het wiel de pagina en zegt de kaart kort hoe het
  wel kan. Nederland staat in Web Mercator, zoals de wereld en elke ondergrond; de
  voorgeprojecteerde `assets/geo/world.json` en `netherlands.json` zijn weg. De knoppen op de
  kaart zijn compact (40 px) met een klikgebied tot het aanwijsdoel, en de legenda linksonder en
  de knop "Legenda" op een telefoon zijn weg: er is één legenda, boven de kaart. De
  bronvermelding van een ondergrond staat in de eigen tekstkleuren, ook in donker. (#16)
- **Het menu zet je vast met een punaise** (`functioneel-punaise`, open als
  `functioneel-punaise-outline`) in plaats van met een bladwijzer. (#16)
- De actieknoppen van een tegel (vergroten, downloaden) steken boven en onder de titelregel uit,
  zodat de kop van een tegel zonder ondertitel niet hoger is dan haar titel. In de stijlgids
  staat om een brede specimen — een tegel of tabel, die zichzelf omlijst — geen tweede lijn. (#16)

## [0.1.1] - 2026-10-09

### Gewijzigd

- De README en `docs/guides/loading.md` noemen het npm-pakket (`npm install lintje`); de README
  heeft badges voor de versie, de release, Pages en de licentie. (#6)
- Elke pull request zet een regel in deze changelog, met zijn nummer. (#6)
- Commitberichten, pull requests en issues zijn Nederlands. (#5)
- Check draait één keer per pull request, niet meer ook bij elke push en op `main` na een merge.
  (#4)

### Opgelost

- Drie verdwaalde screenshots (`undefined/dashboard*.png`) zijn uit de repository. (#3)

## [0.1.0] - 2026-10-09

### Toegevoegd

- Eerste uitgave: de Rijkshuisstijl als custom elements, in dertien categorieën
  (`src/categories.json`), met zes thema's in licht en donker, de styleguide, de handleidingen in
  `docs/guides/` en de voorbeeldapplicaties met fictieve data.

[unreleased]: https://github.com/h11t-labs/lintje/compare/v0.30.3...HEAD
[0.30.3]: https://github.com/h11t-labs/lintje/compare/v0.30.2...v0.30.3
[0.30.2]: https://github.com/h11t-labs/lintje/compare/v0.30.1...v0.30.2
[0.30.1]: https://github.com/h11t-labs/lintje/compare/v0.30.0...v0.30.1
[0.30.0]: https://github.com/h11t-labs/lintje/compare/v0.29.0...v0.30.0
[0.29.0]: https://github.com/h11t-labs/lintje/compare/v0.28.0...v0.29.0
[0.28.0]: https://github.com/h11t-labs/lintje/compare/v0.27.0...v0.28.0
[0.27.0]: https://github.com/h11t-labs/lintje/compare/v0.26.0...v0.27.0
[0.26.0]: https://github.com/h11t-labs/lintje/compare/v0.25.1...v0.26.0
[0.25.1]: https://github.com/h11t-labs/lintje/compare/v0.25.0...v0.25.1
[0.25.0]: https://github.com/h11t-labs/lintje/compare/v0.24.0...v0.25.0
[0.24.0]: https://github.com/h11t-labs/lintje/compare/v0.23.0...v0.24.0
[0.23.0]: https://github.com/h11t-labs/lintje/compare/v0.22.0...v0.23.0
[0.22.0]: https://github.com/h11t-labs/lintje/compare/v0.21.0...v0.22.0
[0.21.0]: https://github.com/h11t-labs/lintje/compare/v0.20.0...v0.21.0
[0.20.0]: https://github.com/h11t-labs/lintje/compare/v0.19.0...v0.20.0
[0.19.0]: https://github.com/h11t-labs/lintje/compare/v0.18.1...v0.19.0
[0.18.1]: https://github.com/h11t-labs/lintje/compare/v0.18.0...v0.18.1
[0.18.0]: https://github.com/h11t-labs/lintje/compare/v0.17.0...v0.18.0
[0.17.0]: https://github.com/h11t-labs/lintje/compare/v0.16.0...v0.17.0
[0.16.0]: https://github.com/h11t-labs/lintje/compare/v0.15.0...v0.16.0
[0.15.0]: https://github.com/h11t-labs/lintje/compare/v0.14.0...v0.15.0
[0.14.0]: https://github.com/h11t-labs/lintje/compare/v0.13.2...v0.14.0
[0.13.2]: https://github.com/h11t-labs/lintje/compare/v0.13.1...v0.13.2
[0.13.1]: https://github.com/h11t-labs/lintje/compare/v0.13.0...v0.13.1
[0.13.0]: https://github.com/h11t-labs/lintje/compare/v0.12.1...v0.13.0
[0.12.1]: https://github.com/h11t-labs/lintje/compare/v0.12.0...v0.12.1
[0.12.0]: https://github.com/h11t-labs/lintje/compare/v0.11.0...v0.12.0
[0.11.0]: https://github.com/h11t-labs/lintje/compare/v0.10.0...v0.11.0
[0.10.0]: https://github.com/h11t-labs/lintje/compare/v0.9.3...v0.10.0
[0.9.3]: https://github.com/h11t-labs/lintje/compare/v0.9.2...v0.9.3
[0.9.2]: https://github.com/h11t-labs/lintje/compare/v0.9.1...v0.9.2
[0.9.1]: https://github.com/h11t-labs/lintje/compare/v0.9.0...v0.9.1
[0.9.0]: https://github.com/h11t-labs/lintje/compare/v0.8.3...v0.9.0
[0.8.3]: https://github.com/h11t-labs/lintje/compare/v0.8.2...v0.8.3
[0.8.2]: https://github.com/h11t-labs/lintje/compare/v0.8.1...v0.8.2
[0.8.1]: https://github.com/h11t-labs/lintje/compare/v0.8.0...v0.8.1
[0.8.0]: https://github.com/h11t-labs/lintje/compare/v0.7.0...v0.8.0
[0.7.0]: https://github.com/h11t-labs/lintje/compare/v0.6.0...v0.7.0
[0.6.0]: https://github.com/h11t-labs/lintje/compare/v0.5.1...v0.6.0
[0.5.1]: https://github.com/h11t-labs/lintje/compare/v0.5.0...v0.5.1
[0.5.0]: https://github.com/h11t-labs/lintje/compare/v0.4.0...v0.5.0
[0.4.0]: https://github.com/h11t-labs/lintje/compare/v0.3.0...v0.4.0
[0.3.0]: https://github.com/h11t-labs/lintje/compare/v0.2.0...v0.3.0
[0.2.0]: https://github.com/h11t-labs/lintje/compare/v0.1.1...v0.2.0
[0.1.1]: https://github.com/h11t-labs/lintje/compare/v0.1.0...v0.1.1
[0.1.0]: https://github.com/h11t-labs/lintje/releases/tag/v0.1.0
