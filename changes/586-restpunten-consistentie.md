### Gewijzigd

- De iconen in de balk van `lintje-document-viewer` en de drie puntjes van `lintje-video-player` zijn
  even groot als de iconen ernaast, en de puntjes hebben dezelfde kleur. (#586)
- Een bijschrift dat in `lintje-cells` onder zijn waarde valt, staat er dichter bij. (#586)

### Opgelost

- "Naar nieuwste" in `lintje-chat` scrolt helemaal naar het laatste antwoord in plaats van een klein
  stukje. Na een klik of tik gaat de focus naar dat antwoord, niet naar het tikveld, zodat op een
  telefoon geen toetsenbord opent; met het toetsenbord gaat hij naar het tikveld. (#586)
- De vraag van `lintje-chat` plakt op een pagina zonder `lintje-shell` tegen de bovenrand; het antwoord
  schuift er niet meer boven langs. (#586)
- De zin van `lintje-filter-bar` en de tabs van `lintje-page-header` plakken op een pagina zonder
  `lintje-shell` ook tegen de bovenrand, op elke breedte. Heeft de pagina een eigen vaste balk, zet dan
  `--lintje-shell-top` op zijn hoogte; dat geldt ook voor `lintje-chat`. (#586)
