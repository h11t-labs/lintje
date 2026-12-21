### Toegevoegd

- Chromium controleert in CI of de gebouwde bundel alle tags registreert en of de categorie
  formulieren en de losse knop zelfstandig laden. (#610)

### Gewijzigd

- Chromium en WebKit starten de stijlgids als eerste. Firefox verdeelt de stijlgids en de
  interactietests over vier processen die om en om met de stijlgids beginnen.
  De runner van de unittests neemt daarna twee van die processen voor zijn rekening. (#610)
