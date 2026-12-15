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
npx lintje skills
```

De skills komen in `.claude/skills/` (Claude Code) en `.agents/skills/` (de meeste andere assistenten):
in de map die je project al heeft, en anders in allebei. Zet ze in git, dan heeft je hele team ze.
`npm install lintje` alleen is niet genoeg: een assistent zoekt niet in `node_modules`.

**Draai het opnieuw na elke nieuwe versie van Lintje.** Het commando vervangt zijn eigen mappen en laat
andere skills staan. Een eigen aanvulling zet je dus in `AGENTS.md` of in een skill van jezelf.

### Andere manieren

| je gebruikt | commando | wat je krijgt |
|---|---|---|
| de [`skills`-CLI](https://github.com/vercel-labs/skills), met Lintje uit npm | `npx skills sync` | een koppeling naar `node_modules`: de skills gaan mee met elke update van Lintje |
| de `skills`-CLI, zonder npm | `npx skills add h11t-labs/lintje` | de skills van de laatste stand op GitHub |
| Claude Code, voor al je projecten | `/plugin marketplace add h11t-labs/lintje`, daarna `/plugin install lintje@lintje` | een plugin; de skills heten dan `lintje:lintje`, `lintje:lintje-review` en `lintje:lintje-migrate` |
| alleen de gebouwde bestanden | kopieer de mappen uit `dist-elements/skills/` | de skills van die build |

De skills zoeken de elementen, de tokens en de handleidingen op in de versie van Lintje die in je
applicatie staat. Een nieuwere skill noemt soms een handleiding die jouw versie nog niet heeft; daarom is
`npx lintje skills` de eerste keus.

## Je code laten controleren zonder assistent

De controle uit de skill is een los script, ook te gebruiken in je CI:

```bash
node node_modules/lintje/skills/lintje/check.mjs node_modules/lintje/dist-elements/tokens.json src/*.html src/*.css
```

Het meldt per regel een tag, attribuut, waarde, slot, event of token dat niet bestaat, een eigen kleur
en ruimte buiten de schaal. Bij een fout eindigt het met code 1. Een hint, zoals een verouderde naam,
houdt niets tegen. Het leest HTML, CSS, JavaScript en templates van onder meer Vue, React, Django en
Jinja; wat een template pas later invult, slaat het over.
