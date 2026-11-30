### Gewijzigd

- De menuknop: `variant` zegt in elke vorm hoe hij eruitziet (primair gevuld, secundair omlijnd, tertiair zonder lijn), ook bij de drie puntjes. `icon-only` laat op elke menuknop de tekst weg, met het label als naam. Nieuw is `size`, `regular` of `compact`. Een tertiaire knop heeft ook in de klassieke huisstijl geen lijn meer. (#450)

### Verouderd

- Op de menuknop: `icon` (gebruik `icon-only`), `variant="flat"` (gebruik `variant="tertiary"` met `size="compact"`) en de vorm zonder `label` met `accessible-name` als naam. Ze werken tot 1.0.0; `icon variant="flat"` tekent nu de tertiaire knop in plaats van de omlijnde. (#450)
