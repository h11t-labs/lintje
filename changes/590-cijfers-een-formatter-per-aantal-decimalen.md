### Opgelost

- Een tabel met duizenden rijen tekent in één frame in plaats van een halve seconde, ook bij elke
  volgende wijziging van zijn `data`: `formatNumber` bouwde per cijfer een nieuwe
  `Intl.NumberFormat` en houdt er nu één per aantal decimalen vast. Een tabel van 5.000 rijen ging
  van 289 ms naar 16,6 ms, een van 20.000 van 1,1 s naar 28 ms. De cijfers zelf zijn ongewijzigd.
  (#590)
