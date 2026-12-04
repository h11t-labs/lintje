### Toegevoegd

- `required-message` op elk invoerelement: een eigen tekst voor een leeg verplicht veld, in plaats van die van Lintje; en `missingMessage`, die melding zolang het veld leeg en verplicht is (#475)

### Gewijzigd

- Een leeg veld met `required` houdt `lintje-form` tegen, met Enter, de verzendknop en `submit()`, in elke soort veld: geen `lintje-submit`, de melding onder het veld en in de foutsamenvatting, de focus op het eerste lege veld. **Brekend:** een host die zelf op leeg controleert bij een veld met `required`, krijgt `lintje-submit` niet meer; een regel in `errors.fields` voor dat veld gaat nog steeds voor. (#475)
- De melding van een leeg verplicht veld is die van Lintje, ook in een gewoon `<form>`: "Vul dit veld in.", "Kies een optie." bij een keuze en "Vink dit aan." bij een vinkje, in plaats van de tekst van de browser. (#475)
