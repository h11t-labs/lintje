### Toegevoegd

- Een voorbeeld van een publieke website, `examples/afspraak/`: een afspraak maken aan het loket, met een hero, de taalkeuze, veelgestelde vragen in een accordeon, vier stappen met de tijdkiezer en een controlestap met "Wijzigen" per antwoord, de fouten samengevat boven het formulier bij meer dan één, een toggletip, een bevestiging met een agendabestand, een QR-code om je aan te melden en een tijdlijn van wat er nu gebeurt, de afspraak verzetten of annuleren, en een 404-pagina. (#553)
- `hide-status` op `lintje-form` en `lintje-form-actions`: een formulier dat één keer verstuurt en niets bewaart, zoals een aanvraag of een afspraak, toont in de actiebalk niets over opslaan; de knoppen volgen de stand nog. (#553)
- `caption` op `lintje-qr-code`: een kort nummer groot onder de code, op één regel, om voor te lezen of over te typen als er geen camera is. (#553)

### Gewijzigd

- `lintje-slot-picker` toont onder 768 px één dag tegelijk: een rij met de dagen, elk met het aantal vrije tijden, kiest welke. Hij opent op de dag van de gekozen tijd, anders op de eerste met een vrije tijd. (#553)
- `lintje-form` toont bij één fout geen foutsamenvatting meer: de melding staat onder het veld en de focus gaat erheen. De samenvatting komt er vanaf twee fouten, bij een fout van het formulier, of als geen veld in beeld de fout toont. (#553)
- `lintje-error-summary` zet geen dubbele punt na een label dat op een vraagteken of punt eindigt ("Waarvoor kom je? Kies er een"). (#553)

### Opgelost

- Een `lintje-attachment` met `download` geeft het bestand zijn eigen naam mee, ook vanaf een `blob:`-adres. (#553)
- In het mobiele menu begint de taalkeuze in het slot `end` waar de woorden van de rijen beginnen, niet tegen de rand; een tweede element in `end` staat er direct naast. (#553)
