### Toegevoegd

- `npx lintje skills`: zet drie skills voor een AI-assistent in je project. `lintje` bouwt een pagina en
  werkt je code bij na een nieuwe versie, `lintje-review` kijkt een pagina na zonder haar te wijzigen en
  `lintje-migrate` zet een bestaande applicatie over. Het kan ook als plugin in Claude Code. (#603)
- Twee handleidingen: `pages.md` (welke soort pagina maak je, en hoe is die opgebouwd) en `skills.md`
  (werken met een AI-assistent). (#603)

### Gewijzigd

- De controle `check.mjs` van de skill meldt ook een tag, attribuut, waarde, slot, event of icoon dat
  niet bestaat, en een pagina die `lintje.js` naast losse bestanden laadt. Draai je hem in je CI, dan
  kan hij nieuwe fouten vinden. (#603)
- Het npm-pakket bevat ook `skills/` en `CHANGELOG.md`. (#603)
