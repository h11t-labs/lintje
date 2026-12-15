### Toegevoegd

- Drie skills voor een AI-assistent, te installeren met `npx skills add h11t-labs/lintje`, of met
  `npx lintje skills` in de versie van je pakket: die vraagt of je ze in dit project wilt of voor al je
  projecten (`--project`, `--global`), en werkt ook zonder internet. `lintje` bouwt een pagina en werkt je
  code bij na een nieuwe versie, `lintje-review` kijkt een pagina na zonder haar te wijzigen en
  `lintje-migrate` zet een bestaande applicatie over. (#603)
- Twee handleidingen: `pages.md` (welke soort pagina maak je, en hoe is die opgebouwd) en `skills.md`
  (werken met een AI-assistent). (#603)

### Gewijzigd

- De controle `check.mjs` van de skill meldt ook een tag, attribuut, waarde, slot, event of icoon dat
  niet bestaat, en een pagina die `lintje.js` naast losse bestanden laadt. Draai je hem in je CI, dan
  kan hij nieuwe fouten vinden. (#603)
- Het npm-pakket bevat ook `skills/` en `CHANGELOG.md`. (#603)
