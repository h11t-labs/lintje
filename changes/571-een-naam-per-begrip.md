### Toegevoegd

- `small` op de taartgrafiek en de heatmap, zoals op de andere grafieken. (#571)
- `inverted` op een `change`-kolom van `lintje-data-table`, waar stijgen slecht is. (#571)
- `lintje-chat-composer` stuurt `lintje-answer-stop` als iemand op Stoppen drukt. (#571)
- `lintje-copy-button` neemt `variant` en `size` zoals de menuknop. (#571)

### Gewijzigd

- Eén naam per begrip: onder meer `value` voor de waarde van elk veld, `level` voor een kopniveau, `plain` voor zonder kader, `busy` voor lopend werk en `row`/`column` voor `layout`. De oude namen werken tot 1.0.0 en staan in de referentie als verouderd. (#571)
- `lintje-date-range` neemt `value`, `min` en `max` in ISO; `range` en `maxDate` werken tot 1.0.0. (#571)
- Booleans staan standaard uit: `no-dividers`, `no-stepper`, `no-words` en `show-label` vervangen de namen die je op `false` zette, die werken tot 1.0.0. (#571)
- `iconColor` van een knoop in `lintje-tree-view` is een kleurnaam, zoals bij kaart, lijst en tegel; een `var(...)`-waarde werkt nog tot 1.0.0. (#571)
- Een kopieerknop met alleen een icoon is een vierkante knop van 48 of 40 px. (#571)
