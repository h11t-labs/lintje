### Toegevoegd

- `<lintje-filter-column>`: de filters van een lijst in een kolom ernaast, voor een pagina die dingen opsomt; de filterbalk blijft voor pagina's met cijfers. Elke optie toont haar aantal, een keuze geldt meteen, en boven de lijst staat één regel met een chip per keuze, "+n" voor wat niet past, "Filters wissen" en het aantal. Boven de kolom staat het woord "Filters", zodat de eerste groep op de hoogte van het eerste resultaat begint; `heading: false` laat het weg. De naam van elke groep opent en sluit haar; een filter met `collapsed` begint dicht, en een dichte groep noemt hoeveel van haar keuzes gelden. Onder 768 px opent één knop "Filters" het filterblad met "Toepassen". Nieuw in het contract: de soorten `tree` (een indeling, één laag diep) en `tags` (trefwoorden als knoppen), `children` op een optie, `presets` (vaste perioden) en `distribution` (de verdeling boven een schaal) en `collapsed` op een filter, en `FilterColumnData`. De filterbalk tekent `tree` en `tags` als multiselect. (#548)
- Een aantal (`count`) aan het eind van een rij met een vinkje, een radio of een schakelaar; `lintje-checkbox-group` met één laag nesting (`children`) en als trefwoorden (`variant="tags"`); `truncate` op `lintje-checkbox` en `lintje-checkbox-group`, voor labels op één regel; `lintje-range` met de verdeling als staafjes boven de schaal (`distribution`); `hint` en `reset-label` op `lintje-filter-sheet`. (#548)
- `framed` op `lintje-empty-state`: het volle lege blok in een kader. `lintje-card-list` met `empty-heading` (en `empty-icon`) tekent het zo, voor een lijst die filters leeg maakten; zonder blijft leeg één regel. De catalogus gebruikt het, met "Alle filters wissen" als knop. (#548)

### Gewijzigd

- Het pijltje vóór de titel van een uitklapper en van een rij in `lintje-sortable-list` wijst dicht naar de titel en open omlaag (› ⌄); een pijltje aan het eind van de rij blijft ⌄ ⌃. (#548)
- `lintje-checkbox-group` volgt `disabled` per optie. (#548)
- De chip van een gekozen filter staat op één plek, voor de werkbalk van `lintje-data-table` en de regel van de filterkolom; hij tekent zoals hij deed. (#548)
