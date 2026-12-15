### Toegevoegd

- Voortgang tegen een doel (`target-progress`) kent `targetLabel`: de eigen naam van het doel bij de lijn, in de legenda, de tooltip en de CSV. (#601)
- De tooltip van een grafiek met twee assen en van een spreidingsdiagram noemt de norm, zolang de lijn aan staat. (#601)

### Gewijzigd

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
