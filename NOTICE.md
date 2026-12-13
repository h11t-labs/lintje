# Kennisgeving

Copyright (c) 2026 h11t-labs

Lintje valt onder de [European Union Public Licence v. 1.2](LICENSE) (EUPL-1.2); de
[Nederlandse tekst](https://interoperable-europe.ec.europa.eu/collection/eupl/eupl-text-eupl-12)
is even geldig.

## Niet onder de licentie

De licentie dekt de code, de documentatie en het eigen logo van Lintje (`assets/logo/`). Ze dekt
niet:

| Wat | Waar | Van wie |
|---|---|---|
| De Rijkshuisstijl zelf: de kleuren, de emblemen en de identiteit | de thema's, het ontwerp en de `embleem-*`-bestanden in `assets/icons/` | de Rijksoverheid, en de organisatie wier embleem het is |

## Werk van derden

| Wat | Licentie |
|---|---|
| [Lit](https://lit.dev) — in de bundel | BSD-3-Clause, Copyright (c) 2017 Google LLC |
| [RVO assets](https://www.npmjs.com/package/@nl-rvo/assets) — RijksSans in de build, de iconen in `dist-icons/` | CC0-1.0 |
| RijksSans in vaste gewichten voor papier — `assets/fonts/`, en in de build; met `scripts/build-print-fonts.py` gemaakt uit het variabele RijksSans van RVO assets | CC0-1.0 volgens RVO assets; zie hieronder |
| [Leaflet](https://leafletjs.com) — in de bundel | BSD-2-Clause, Copyright (c) 2010-2023 Volodymyr Agafonkin, Copyright (c) 2010-2011 CloudMade |
| [dagre](https://github.com/dagrejs/dagre) en [graphlib](https://github.com/dagrejs/graphlib) — de gelaagde indeling van het entiteitendiagram, in de bundel | MIT, Copyright (c) 2012-2014 Chris Pettitt |
| [d3-force](https://d3js.org/d3-force), met d3-dispatch, d3-quadtree en d3-timer — de indeling door kracht van het entiteitendiagram, in de bundel | ISC, Copyright 2010-2021 Mike Bostock |
| [QR Code generator](https://www.nayuki.io/page/qr-code-generator-library) — `src/components/actions/qr-code/qrcodegen.ts`, in de bundel | MIT, Copyright (c) Project Nayuki |
| Natural Earth — `assets/geo/world*.json` | publiek domein |
| CBS / PDOK *Gebiedsindelingen* — `assets/geo/netherlands*.json` en `assets/geo/provinces*.json` | CC0-1.0 |

Het lettertype zelf zegt iets anders dan RVO assets. De naamtabel van RijksSans, in de variabele
bestanden en in de vaste gewichten, noemt het "not free fonts" en vraagt voor elk gebruik vooraf
schriftelijke toestemming van de Rijksoverheid, behalve voor wie de huisstijl van de Rijksoverheid
kreeg om in haar opdracht te werken.
