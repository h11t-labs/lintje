### Toegevoegd

- Een voorbeeld van een website om te lezen: `examples/contentwebsite/`, met onderwerpen, nieuws, een
  agenda, publicaties en zoeken. (#614)
- `lintje-link-list`: korte verwijzingen met een pijltje, los op de pagina, in het blok op de foto van
  een hero, of met `tone="primary"` als band. (#614)
- `lintje-download-list`: bestanden om te downloaden, met de soort, het formaat, de omvang en de
  grootte. De hele rij neemt de klik; andere versies staan eronder. (#614)
- `lintje-page-feedback`: de vraag of een pagina geholpen heeft, met Ja en Nee en na Nee een veld voor
  een toelichting. De antwoorden komen als `lintje-feedback` en `lintje-feedback-comment`. (#614)
- `lintje-shell` kent `name-bar`: de naam van een website groot in een gekleurde balk, met het zoekveld
  open ernaast. Wat de lezer zoekt, komt als `lintje-search-submit`. (#614)
- `lintje-card-list` kent `tone="wash"`, voor onderwerpen zonder kader op een tint, en met
  `max-columns="4"` vier smallere kaarten naast elkaar. (#614)
- Een foto of illustratie op een `lintje-card` (`kind: 'photo'`) toont haar midden. (#614)
- Een link met `external` in het menu, de voet en de linklijst opent in een nieuw tabblad en zegt
  dat. (#614)
- `lintje-footer` kent `back-to-top` ("Naar boven"), `lintje-video-player` een eigen beginbeeld
  (`poster`), en `lintje-prose` een inleiding en een tekstkader. (#614)
- Een `lintje-hero` met een foto en zonder titel houdt een smal blok voor een linklijst. (#614)

### Gewijzigd

- Een kaart die als geheel een link is, ziet eruit als de tweede knop: een lijn in de accentkleur en,
  in de nieuwe huisstijl, de kleine ronde hoek. Een kaart met eigen knoppen blijft recht met een
  grijze lijn. (#614)
- Een submenu in de menubalk verdwijnt met een korte overgang. Wie minder beweging wil, ziet de nieuwe
  stand meteen. (#614)

### Opgelost

- Een open submenu in de menubalk sluit als de muis naar een ander menu-item gaat. Staat het
  toetsenbord erin, dan blijft het open. (#614)
- De tooltip van een smalle kaart of heatmap staat niet meer over het teken waar hij bij hoort, maar
  eronder of erboven. Zo kun je het teken ook aanklikken. (#614)
- Een lang woord in de voet of in een kaart breekt af en loopt niet meer uit zijn kolom. De iconen
  van een link in de voet blijven daarbij op de eerste regel. (#614)
