### Verouderd

- `legendBelow` in de data van een tegel en `legend-below` op `lintje-tile` zijn verouderd: de legenda staat boven de grafiek. Ze vervallen in 1.0.0. (#563)

### Opgelost

- De focus valt niet meer naar `body` als een menuknop bezig of uitgeschakeld wordt, als de host een datum-, tijd- of meerkeuzeveld met open paneel uitzet (ook via een `<fieldset disabled>`), of als de host een rij uit een boom weghaalt; Spatie kiest een taal met een link. Menu's en vensters uit een primaire band dragen de gewone ring en knoppen. Gegroepeerde, gestapelde en horizontale staaf, doelvoortgang en taart tonen een ontbrekende waarde als "geen gegevens" in plaats van te crashen, en alleen nullen geven geen `NaN` meer. De CSV-download zet geen formules in het bestand, de tabel sorteert "Loket 2" vóór "Loket 10", en "Je ziet" zegt niet meer "alle" bij een waarde die de host niet meer aanbiedt. De tag-referentie geeft de juiste inhoud van events. (#563)
