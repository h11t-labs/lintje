---
name: lintje-migrate
description: Een bestaande applicatie overzetten op Lintje — van Bootstrap, Tailwind, Material, een ander design system of eigen CSS naar de Rijkshuisstijl met `lintje-*`-tags, pagina voor pagina, zonder functies te verliezen. Ook voor het plan of de schatting vooraf.
---

# Een applicatie overzetten op Lintje

De applicatie verandert van uiterlijk en houdt haar **gedrag**: elke route, elke veldnaam, elke actie
en elke gedeelde link werkt na elke stap nog. Oud en nieuw staan naast elkaar tot de laatste pagina
over is.

De **naslag** is de map met `custom-elements.json` (`find . -name custom-elements.json`). Bouwen doe je
met de skill `lintje`; heb je die niet, lees dan `<naslag>/skills/lintje/SKILL.md`.

## 1. Maak de inventaris

Lees alle templates, routes en eigen CSS, en leg vast:

- **elke pagina**: haar route, haar soort (`<naslag>/guides/pages.md`) en welke basistemplate ze
  gebruikt;
- **haar gedrag**: de namen van velden en query-parameters, waar een formulier heen post, elke knop en
  zijn adres, de foutmeldingen, wat er zonder JavaScript werkt;
- **wat terugkomt**: een eigen kaart, melding of tabel op meer pagina's, met de tag die het wordt;
- **wat geen tag heeft**: dat blijft eigen inhoud, met tokens.

Een route of template die je niet kunt vinden maar die wel gelinkt is, staat als open punt op de lijst.
Klaar als elke link in het menu en elke `extends`, `include` of layout-import een regel heeft.

## 2. Zet Lintje ernaast

- Laat de bestaande basistemplate staan en maak er een **tweede** naast, met de shell, `tokens.css`,
  de module en de iconen. Een pagina stapt over door haar basis te wisselen; wat nog niet over is,
  houdt de oude stylesheet en blijft heel.
- Laad het oude framework niet in de nieuwe basis: zijn regels voor `h1`, `a`, `table` en `button`
  raken de inhoud die je in een tag zet.
- Vul het menu, de gebruiker en uitloggen in beide bases uit dezelfde bron.

Is er één bestand met alles erin, of vraagt de gebruiker om alles ineens, dan geldt dezelfde eis: elke
pagina uit de inventaris is over, of houdt haar oude basis.

## 3. Zet één pagina over

Begin met een pagina die vaak gebruikt wordt en weinig bijzonders heeft, meestal een lijst. Per pagina:

1. Neem de opbouw van haar soort, niet de oude indeling met nieuwe tags.
2. Zet elk element uit de inventaris over. Waar de oude naam misleidt:

   | was | wordt |
   |---|---|
   | card om een hele pagina of formulier | niets: de inhoud staat op de pagina |
   | card met een eigen titel ernaast of eronder | `lintje-tile`; een rij cijfers is `lintje-kpi-row` |
   | modal met een vraag of een kort formulier | `lintje-dialog`; een detail bij een rij is `lintje-drawer` |
   | alert boven de pagina | `lintje-announcement`; "Opgeslagen" na een actie is `lintje-toast` |
   | switch in een formulier met een verzendknop | `lintje-checkbox`: `lintje-toggle` post niets |
   | `<input type="file">` in een formulier | `lintje-file-upload` post ids, geen bestand: je verwerkt zijn events |
   | checkbox met een eigen `value` | `lintje-checkbox` post `name=on`: pas de server aan, of het veld telt als leeg |
   | `pattern` of `maxlength` op een veld | controleer of de tag het kent; zo niet, dan controleert de server het en toont het veld `error` |
   | rode knop op elke rij | een rijactie, met een `lintje-dialog` die het eerst vraagt |
   | gekleurde badge | het woord draagt de betekenis; rood is fout, niet "open" |
   | placeholder als label, `*` bij verplicht | een `label`; wat niet verplicht is krijgt `optional` |

   Wat elk veld verder post, staat in `<naslag>/guides/start.md`.
3. Loop haar gedrag uit de inventaris na, punt voor punt. Kolommen, volgorde, teksten en
   standaardwaarden blijven zoals ze waren; wat je toch verandert, noem je.
4. Controleer haar zoals in de skill `lintje`, stap "Controleer".

Werkt iets al niet in de oude pagina, of ontbreekt er een adres, dan neem je het over zoals het is en
meld je het. Een nieuwe route, kolom of functie is een eigen vraag.

Klaar als elk punt uit haar regel in de inventaris klopt en geen klasse van het oude framework
overblijft. Dan pas de volgende.

## 4. Ruim op

Pas als elke pagina over is: verwijder de oude basis, het framework, zijn scripts en de eigen CSS die
niemand meer noemt. Zoek op de klassen en bestandsnamen voordat je iets weghaalt. Vind je nog een
gebruiker, dan is de inventaris niet klaar.

## 5. Meld het

Zeg welke pagina's over zijn en welke niet, wat er anders werkt dan eerst, wat je hebt zien draaien en
wat niet, en welke open punten er zijn: adressen die niet bestaan, templates die je niet vond.
