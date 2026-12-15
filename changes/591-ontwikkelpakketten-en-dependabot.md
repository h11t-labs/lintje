### Gewijzigd

- De ontwikkelafhankelijkheden zijn bij: Vite 8.4.3, Playwright 1.66.0 (het CI-image gaat mee), oxlint 1.98, oxfmt 0.83 en dagre 3.1.5. Dependabot opent voortaan elke week een pull request met de updates van npm en de GitHub Actions. Aan wat een host ziet verandert hierdoor niets. (#591)

### Opgelost

- Shift+Tab in het open menu van `lintje-user-menu` en `lintje-language-nav` zet de focus altijd terug op de eigen knop. In Firefox kon hij op een andere knop terechtkomen, omdat het menu al sloot voordat de browser de focus verplaatste. (#591)
