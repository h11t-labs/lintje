### Toegevoegd

- Het voorbeeld zaakdossier (`examples/zaakdossier/`): de zaken van een behandelaar, en per zaak een pagina met tabs. Het overzicht toont de gegevens, de behandelaars en de laatste momenten; het dossier is één lijst met de documenten per map, te doorzoeken en te sorteren, die in een venster openen; de inspectie heeft foto's en een opname; de notitie stuit bij opslaan op een wijziging van een collega; het logboek loopt tot het besluit. Een onbekend zaaknummer toont de foutpagina. (#551)

### Opgelost

- In de nieuwe huisstijl staat het laatste element van de navigatiebalk (het profiel) weer op de rechterrand van de inhoud, zoals de naam links; vanaf 1024 px stond het 24 px verder naar rechts. (#551)
- Een platte knop met een woord, zoals "Passend" in `lintje-document-viewer`, wordt zo breed als het woord; het woord liep over de rand van de knop. (#551)
- De knoppen B, I en H van `lintje-text-editor` staan in het lettertype van de huisstijl in plaats van dat van het systeem. (#551)
- `lintje-page-header` neemt verborgen tabs niet meer voor tabs: een pagina die zijn tabs met `hidden` wegzet, houdt de gewone onderrand van de kop, zonder strook erboven. (#551)
