# Met een AI-assistent

Een **skill** is een map met instructies die een AI-assistent leest als je vraag erbij past. Lintje heeft
er drie. Ze werken in Claude Code en in elke assistent die `SKILL.md` leest, zoals Codex, Cursor en
Gemini CLI.

| skill | wat hij doet | je vraagt bijvoorbeeld |
|---|---|---|
| `lintje` | een pagina bouwen of wijzigen, van de soort pagina tot de controle, en je code bijwerken na een nieuwe versie | "Maak een overzicht van de aanvragen met een filter op status" |
| `lintje-review` | een pagina nakijken zonder haar te wijzigen: de tags, de huisstijl, donker, telefoon en toetsenbord | "Kijk deze pagina na voordat we hem opleveren" |
| `lintje-migrate` | een bestaande applicatie overzetten op Lintje, pagina voor pagina | "Zet onze app over van Bootstrap" |

Je hoeft een skill niet bij naam te noemen. Wil je het zeker weten, typ dan in Claude Code `/lintje-review`.

## Installeren

In de map van je applicatie:

```bash
npx skills add h11t-labs/lintje
```

De [`skills`-CLI](https://github.com/vercel-labs/skills) haalt de skills van GitHub en zet ze klaar voor
Claude Code, Codex, Cursor, Gemini CLI en andere assistenten. Met `-g` gelden ze voor al je projecten, en
`npx skills update` haalt later de nieuwste. Zet de mappen in git, dan heeft je hele team ze.

### De skills van jouw versie

De skills op GitHub horen bij de laatste stand van Lintje. Ze zoeken de elementen, de tokens en de
handleidingen op in de versie die in je applicatie staat, maar noemen soms een handleiding die jouw versie
nog niet heeft. Heb je Lintje uit npm, dan neem je de skills uit dat pakket:

```bash
npx lintje skills
```

Dit start dezelfde `skills`-CLI, met de bestanden uit `node_modules` in plaats van die van GitHub. Het heeft
dus alleen npm nodig, of de npm-mirror van je organisatie, en Node 22.20 of nieuwer. Het commando vraagt welke
skills je wilt, voor welke assistenten, en of ze in dit project komen of voor al je projecten gelden. Je kunt
het antwoord ook meegeven, met de opties van `npx skills add`:

| optie | wat je kiest |
|---|---|
| `--project` of `--global` | alleen dit project, of al je projecten |
| `-a claude-code` | één assistent; voor meer zet je ze achter elkaar (`-a claude-code codex`) |
| `-y` | alle skills zonder vragen, voor in een script |

Gebruiken je projecten elk een andere versie van Lintje, kies dan het project. `npm install lintje` alleen is
niet genoeg: een assistent zoekt niet in `node_modules`.

**Draai het opnieuw na elke nieuwe versie van Lintje.** Het commando vervangt zijn eigen mappen en laat
andere skills staan. Een eigen aanvulling zet je dus in `AGENTS.md` of in een skill van jezelf.

De CLI stuurt standaard anonieme gebruiksgegevens naar de maker; `npx lintje skills` zet dat uit. Gebruik je
`npx skills` zelf, dan doe je dat met `DISABLE_TELEMETRY=1`.

Heb je geen npm of geen nieuwe Node, kopieer dan de mappen uit `dist-elements/skills/` naar `.claude/skills/`
(Claude Code) of `.agents/skills/` (de meeste andere assistenten).

## Je code laten controleren zonder assistent

Geef de bestanden van één pagina samen mee, ook de scripts. Zo kan de controle een id uit de HTML
koppelen aan een luisteraar of een toewijzing in JavaScript.

```bash
npx lintje check --coverage src/index.html src/app.js src/app.css
```

De controle meldt per bestand en regel onbekende tags, attributen, waarden, slots, events en tokens,
eigen kleuren en ruimte buiten de schaal. Een fout geeft exitcode 1. Hints laten de controle slagen.
Een icoon kan bijvoorbeeld uit je eigen set komen, en een event kan opborrelen uit een kind.
Ook bij eigen CSS voor bijvoorbeeld een knop geeft de controle een hint als de klassenaam en
vormgeving wijzen op een bestaand component.

Bij een vast id of een tagnaam herkent de controle `document.getElementById`,
`document.querySelector` en `document.createElement`. Ook een eenvoudige hulpfunctie als
`const $ = (id) => document.getElementById(id)` werkt, zowel bij `$('kop').data` als via
`const kop = $('kop')`. De controle leest een object dat je direct aan `.data` toewijst,
een lokaal met `const` gedeclareerd object en de JSON in een onderliggend `script` met
`type="application/json"`.
Ze meldt onbekende en ontbrekende velden, ook bij een vaste grafieksoort. Een grafiek heeft een
leesbare `description` nodig en een tabel een `caption`.

### Wat de dekking zegt

De laatste regel telt unieke herkende tagnamen en gevonden datatoewijzingen in de bron.
Met `--coverage` zie je ook per bestand en regel waarom een controle onvolledig is.
Die meldingen veranderen de exitcode niet.

- **Gecontroleerd** betekent dat de controle de veldnamen op het hoogste niveau aan het
  contract kon toetsen. Ook een fout telt als gecontroleerd.
- **Deels gecontroleerd** betekent dat naast bekende velden ook dynamische velden voorkomen,
  zoals in `{ ...basis, title }`. Verplichte velden kunnen dan in `basis` staan.
- **Overgeslagen** betekent dat bijvoorbeeld de tag onbekend is of dat een functie het
  hele object pas tijdens het uitvoeren teruggeeft.

De controle telt statische vindplaatsen van `.data =` en ingebedde data, ook als het doel
van een toewijzing onbekend is. Ze voert je code niet uit. Ze kan geen uitspraak doen over
alle geneste waarden, later gewijzigde objecten of de volledigheid van de gevonden code.
Controleer dynamische waarden met TypeScript en bekijk het resultaat in de browser.

### Hulpfuncties en gedeelde gegevens

De controle volgt onder meer het element dat een hulpfunctie teruggeeft, argumenten van
lokale functies, vaste posities in een lijst en de elementen uit `querySelectorAll`.
Bij verschillende mogelijke tags blijft de toewijzing overgeslagen. Bij een object met
`...vorige` controleert ze de zichtbare velden en meldt ze de dekking als gedeeltelijk.

Geef een gedeeld bestand mee met `--context=bestand` om bijvoorbeeld de velden van een
geïmporteerde functie te volgen. Je kunt deze optie herhalen. Alleen de opgegeven bestanden
worden gelezen. De toewijzingen van een contextbestand tellen niet mee. Een verkeerd veld
dat daar staat, krijgt wel het regelnummer uit dat bestand.

Zo controleer je de stijlgids vanuit de hoofdmap van deze repository.

```bash
node bin/lintje.mjs check --coverage --context=examples/_data/chat.js examples/styleguide/index.html examples/styleguide/*.js examples/styleguide/specimens/*.js
```

De stijlgids kiest bij het tekenen van een toestand de tag uit een catalogus. De aanwijzing
`// @lintje-data tag states[].data` direct boven de toewijzing vertelt de controle waar de
tagnaam en de wijzigingen in de meegegeven JS-bestanden staan. Bij een vaste `tag` toetst ze
de velden in elk herkenbaar `data`-object van `states` aan die tag. De uitkomst is gedeeltelijk
omdat de bestaande gegevens van het element pas in de browser bekend zijn. Zonder herkenbare
gegevens blijft de toewijzing overgeslagen.
