### Toegevoegd

- `lintje-text-change` van `lintje-translator` en `lintje-gallery-change` van `lintje-gallery` dragen hun waarde nu in `value`, zoals andere keuzes. (#602)

### Gewijzigd

- `lintje-modal` zonder `heading` waarschuwt in de ontwikkelversie, zoals de dialoog en het zijpaneel; het venster heet dan "Venster". (#602)
- De focusring van een teken in een grafiek of op de kaart volgt `--lintje-focus`, zoals de andere focusringen. (#602)

### Verouderd

- `text` in `lintje-text-change` en `index` in `lintje-gallery-change` vervallen in 1.0.0; lees `value`. (#602)

### Verwijderd

- `removable` op `lintje-repeater-row` is alleen nog een eigenschap. Het attribuut kon de knop niet uitzetten; `lintje-repeater` zet de eigenschap zelf. (#602)

### Opgelost

- Een KPI in een tab die later tekent, telt op als hij te zien is en niet al daarvoor. (#602)
