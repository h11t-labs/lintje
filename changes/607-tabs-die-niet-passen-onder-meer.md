### Toegevoegd

- Een tab boven de inhoud kan een icoon krijgen, als alle tabs in de rij er een hebben. Past de rij
  niet, dan blijven eerst alleen de iconen staan, met de naam in de tooltip; de gekozen tab houdt
  zijn naam. Gaf je al een `icon` mee aan zo'n rij, dan is het nu te zien. (#607)
- Kies je een andere tab, dan glijdt de lijn ernaartoe. Bij alleen iconen schuiven de andere tabs mee.
  Wie minder beweging wil, ziet de nieuwe stand meteen. (#607)

### Gewijzigd

- Tabs die niet op één regel passen, gaan vanaf 768 px naar een menu "Meer" in plaats van naar een
  tweede regel. Kies je daar een tab, dan blijft de rij staan, krijgt "Meer" de lijn en staat de naam
  van die tab boven de inhoud. Op een telefoon veeg je de rij nog steeds opzij. Een pagina die de rij
  met eigen CSS op één regel dwong, haalt die CSS weg. (#607)
- Een link in een menu met `checked` is de huidige pagina, ook voor een schermlezer. (#607)
- Een rij in een menu met `radio` en een `icon` houdt haar icoon; de keuze staat dan als vinkje
  achteraan. (#607)

### Opgelost

- De tooltip met de naam van een knop zonder woord wordt niet meer dubbel aangeboden aan een
  schermlezer. (#607)
- Op een telefoon blijft de gekozen tab in beeld als het lettertype later binnenkomt dan de tabs.
  (#607)
