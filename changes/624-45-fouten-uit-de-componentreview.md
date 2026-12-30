### Gewijzigd

- `lintje-announcement`: een gesloten mededeling zonder `announcementId` komt terug als de host `data`
  leegmaakt en daarna opnieuw zet. (#624)
- `lintje-log-viewer`: tekst selecteren in een regel telt niet als klik op die regel. (#624)

### Opgelost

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
