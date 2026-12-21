# Testpiramide van Lintje

De indeling volgt het gedrag dat de test waarneemt. Rekenwerk, toestand, markup en events
kunnen in happy-dom. Voor de afmetingen van een element, native formulieren, focus, slepen
met de aanwijzer en toegankelijkheid is de browser nodig. Dezelfde browsertest draait in
Chromium, Firefox en WebKit. De drie rooktests van de gebouwde bundel draaien alleen in Chromium.

## Verdeling bij de audit van #610

De tabel gaat uit van de 85 bestanden en 3.209 testgevallen per browser op `f7bf8dfe`.
De kolom **Browser** telt de gevallen die in elk van de drie browsers blijven, inclusief
browserspecifieke uitzonderingen. **Verplaatst** telt de gevallen die één keer in happy-dom
draaien. Vijf bestanden zijn gesplitst, de overige tachtig blijven volledig in de browser.
Samen zijn dit 3.194 browsergevallen en 15 verplaatste gevallen. De aantallen zijn een
momentopname, geen grens voor nieuwe tests.

- [Voorbeelden van de stijlgids](../src/bundle/styleguide/specimens.test.ts) controleren de
  lijst voor 320 px, de dekking van alle tags, de titels en de toelichtingen. De browser
  gebruikt dezelfde lijst en controleert elk getekend voorbeeld met axe.
- [Icoonknop](../src/components/actions/icon-button/icon-button.test.ts) controleert de
  attributen van een uitgeschakelde link, de klasse bij `live` en de bescherming van een nieuw tabblad.
- [Proza](../src/components/content/prose/prose.test.ts) controleert de voorrang van HTML boven
  de slotinhoud en de enkele omhulling van een tabel na opnieuw tekenen.
- [Uploadveld](../src/components/inputs/file-upload/file-upload.test.ts) controleert met
  gesimuleerde events het enkelvoud, het verlaten van de zone, het onderscheid tussen naast
  en boven de zone, het passeren van een kindelement, het verlaten na weigeren en het
  uitschakelen of verwijderen van het veld. De browser controleert de overdracht van echte bestanden.

## Per bestand

| Bestand | Browser | Verplaatst | Waarom de browser nodig blijft |
|---|---:|---:|---|
| [bold-room](../src/bundle/contracts/bold-room.browser.test.ts) | 7 | – | Breedte van de vetgedrukte keuze |
| [breakpoint](../src/bundle/contracts/breakpoint.browser.test.ts) | 156 | 1 | Wisseling van weergave en overloop op 320 px |
| [choice-foot](../src/bundle/contracts/choice-foot.browser.test.ts) | 16 | – | Uitlijning van hint en foutmelding |
| [contrast](../src/bundle/contracts/contrast.browser.test.ts) | 52 | – | Contrast op basis van berekende kleuren |
| [dialog](../src/bundle/contracts/dialog.browser.test.ts) | 136 | – | Focusval, scrollblokkade en toegankelijke naam in de browser |
| [disabled](../src/bundle/contracts/disabled.browser.test.ts) | 135 | – | Berekende kleuren, aanwijzer, pijltoetsen en native formulier |
| [error-width](../src/bundle/contracts/error-width.browser.test.ts) | 11 | – | Intrinsieke breedte bij foutmeldingen |
| [escape](../src/bundle/contracts/escape.browser.test.ts) | 64 | – | Escape en focus in gestapelde panelen |
| [focus-handoff](../src/bundle/contracts/focus-handoff.browser.test.ts) | 196 | – | Tabvolgorde en focus na het verdwijnen van een element |
| [focus-ring](../src/bundle/contracts/focus-ring.browser.test.ts) | 104 | – | Afmetingen, kleur en afsnijding van de focusring |
| [follow](../src/bundle/contracts/follow.browser.test.ts) | 4 | – | Scrollpositie bij nieuwe inhoud |
| [forced-colors](../src/bundle/contracts/forced-colors.browser.test.ts) | 12 | – | Emulatie van gedwongen kleuren |
| [in-view](../src/bundle/contracts/in-view.browser.test.ts) | 2 | – | Tekenen bij zichtbaarheid en formaatwijzigingen |
| [inline-font](../src/bundle/contracts/inline-font.browser.test.ts) | 9 | – | Overgenomen lettertype en regelhoogte |
| [popover](../src/bundle/contracts/popover.browser.test.ts) | 94 | – | Positie ten opzichte van het anker, scrollen en focus |
| [print](../src/bundle/contracts/print.browser.test.ts) | 51 | – | Afdrukstijl via printmedia |
| [reduced-motion](../src/bundle/contracts/reduced-motion.browser.test.ts) | 12 | – | Mediavoorkeur en feitelijke animaties |
| [required](../src/bundle/contracts/required.browser.test.ts) | 224 | – | Native formuliercontrole, veldgroepen, verzenden en focus |
| [scroller](../src/bundle/contracts/scroller.browser.test.ts) | 13 | – | Toetsenbordbereikbaarheid van scrollvakken |
| [sticky](../src/bundle/contracts/sticky.browser.test.ts) | 122 | – | Plakpositie, scrollruimte en focus |
| [text-spacing](../src/bundle/contracts/text-spacing.browser.test.ts) | 22 | – | Overloop na aangepaste tekstafstand |
| [truncate](../src/bundle/contracts/truncate.browser.test.ts) | 45 | – | Afkapping, beschikbare ruimte en tooltips |
| [unavailable](../src/bundle/contracts/unavailable.browser.test.ts) | 36 | – | Aanwijzer boven een onbeschikbare keuze |
| [shortcuts](../src/bundle/shortcuts.browser.test.ts) | 4 | – | Sneltoetsen, dialoogfocus en axe |
| [styleguide-frame](../src/bundle/styleguide-frame.browser.test.ts) | 2 | – | Schaal en breedte van het voorbeeldvenster |
| [part-1](../src/bundle/styleguide/part-1.browser.test.ts) | 281 | 3 | Gerenderde voorbeelden, overloop en axe |
| [part-2](../src/bundle/styleguide/part-2.browser.test.ts) | 273 | – | Gerenderde voorbeelden, overloop en axe |
| [part-3](../src/bundle/styleguide/part-3.browser.test.ts) | 273 | – | Gerenderde voorbeelden, overloop en axe |
| [part-4](../src/bundle/styleguide/part-4.browser.test.ts) | 273 | – | Gerenderde voorbeelden, overloop en axe |
| [icon-button](../src/components/actions/icon-button/icon-button.browser.test.ts) | 18 | 3 | Afmetingen, kleuren, hover en focus |
| [menu-button](../src/components/actions/menu-button/menu-button.browser.test.ts) | 16 | – | Vulling en kleur per knopvariant |
| [menu-button.submenu](../src/components/actions/menu-button/menu-button.submenu.browser.test.ts) | 11 | – | Bediening met toetsenbord en aanraking |
| [chart](../src/components/charts/chart/chart.browser.test.ts) | 41 | – | SVG, trefvlakken en herschalen |
| [explainer](../src/components/charts/explainer/explainer.browser.test.ts) | 4 | – | Plaats van de titel naast de tegel |
| [chat-composer](../src/components/chat/chat-composer/chat-composer.browser.test.ts) | 2 | – | Indeling van de invoerbalk op een telefoon |
| [chat-questions](../src/components/chat/chat-questions/chat-questions.browser.test.ts) | 8 | – | Scrollpositie en toetsenbordfocus |
| [chat](../src/components/chat/chat/chat.browser.test.ts) | 3 | – | Scrollen naar het nieuwste bericht en plakken van de vraag |
| [audio-player](../src/components/content/audio-player/audio-player.browser.test.ts) | 8 | – | Golfvorm en aanwijzerpositie bij zoeken |
| [document-viewer](../src/components/content/document-viewer/document-viewer.browser.test.ts) | 1 | – | Laden, zoomen en beschikbare breedte |
| [log-viewer](../src/components/content/log-viewer/log-viewer.browser.test.ts) | 16 | – | Regelafbreking, scrollen en focus in het log |
| [prose](../src/components/content/prose/prose.browser.test.ts) | 14 | 2 | Overloop, regelafbreking en gelijkheid met de CSS van de pagina |
| [transcript](../src/components/content/transcript/transcript.browser.test.ts) | 8 | – | Trefvlakken van tijdcodes en Escape tijdens bewerken |
| [translator](../src/components/content/translator/translator.browser.test.ts) | 3 | – | Positie van teller en werkbalk |
| [video-player](../src/components/content/video-player/video-player.browser.test.ts) | 4 | – | Volledig scherm, ondertitels en aanwijzer |
| [job-list](../src/components/feedback/job-list/job-list.browser.test.ts) | 3 | – | Focusoverdracht bij gewijzigde taken |
| [progress-bar](../src/components/feedback/progress-bar/progress-bar.browser.test.ts) | 1 | – | Hoogte van de balk |
| [toast](../src/components/feedback/toast/toast.browser.test.ts) | 10 | – | Positie, kleur en aanwijzerbediening |
| [filter-column](../src/components/filters/filter-column/filter-column.browser.test.ts) | 16 | – | Beschikbare hoogte en scrollpositie |
| [filter-zone](../src/components/filters/filter-zone/filter-zone.browser.test.ts) | 12 | – | Vastzetten tijdens scrollen en focus |
| [error-summary](../src/components/forms/error-summary/error-summary.browser.test.ts) | 2 | – | Ruimte rond het foutenoverzicht |
| [form](../src/components/forms/form/form.browser.test.ts) | 1 | – | Focus na uitschakelen van een veld |
| [stepper](../src/components/forms/stepper/stepper.browser.test.ts) | 6 | – | Breedte van stappen en foutregels na omschakeling naar telefoonweergave |
| [footer](../src/components/frame/footer/footer.browser.test.ts) | 3 | – | Afmetingen en uitlijning van de voettekst |
| [language-nav](../src/components/frame/language-nav/language-nav.browser.test.ts) | 2 | – | Native activering met de spatiebalk |
| [page-header](../src/components/frame/page-header/page-header.browser.test.ts) | 3 | – | Plakpositie van de kop |
| [shell](../src/components/frame/shell/shell.browser.test.ts) | 22 | – | Themakleuren, responsieve navigatie, aanwijzer en toetsenbord |
| [user-menu](../src/components/frame/user-menu/user-menu.browser.test.ts) | 3 | – | Trefvlak op een telefoon |
| [graph](../src/components/graph/graph/graph.browser.test.ts) | 2 | – | Uitlijning van tellers |
| [checkbox-group](../src/components/inputs/checkbox-group/checkbox-group.browser.test.ts) | 8 | – | Hoogte tijdens in- en uitklappen |
| [combobox](../src/components/inputs/combobox/combobox.browser.test.ts) | 6 | – | Focus en verwijzing naar de actieve optie |
| [file-upload](../src/components/inputs/file-upload/file-upload.browser.test.ts) | 7 | 6 | Native DataTransfer, bestanden, accepteren en weigeren van een drop |
| [find](../src/components/inputs/find/find.browser.test.ts) | 9 | – | Breedte tijdens het typen |
| [number-input](../src/components/inputs/number-input/number-input.browser.test.ts) | 7 | – | Uitlijning en afmetingen van de invoer |
| [range](../src/components/inputs/range/range.browser.test.ts) | 5 | – | Bereikbaarheid van de schuif met de aanwijzer |
| [segmented](../src/components/inputs/segmented/segmented.browser.test.ts) | 8 | – | Beschikbare ruimte en toetsenbordbediening |
| [host](../src/components/inputs/shared/host.browser.test.ts) | 66 | – | Berekende breedte en hoogte van invoervelden |
| [text-editor](../src/components/inputs/text-editor/text-editor.browser.test.ts) | 13 | – | Native selectie, klembord en bewerkbare tekst |
| [text-input](../src/components/inputs/text-input/text-input.browser.test.ts) | 31 | – | Berekende randen en hoeken |
| [textarea-fallback](../src/components/inputs/textarea/textarea-fallback.browser.test.ts) | 6 | – | Groei op basis van gemeten teksthoogte |
| [textarea](../src/components/inputs/textarea/textarea.browser.test.ts) | 22 | – | Native veldgrootte en regelafbreking |
| [expander](../src/components/layout/expander/expander.browser.test.ts) | 4 | – | Verticale centrering van tekst in de gesloten kaart |
| [split-pane](../src/components/layout/split-pane/split-pane.browser.test.ts) | 8 | – | Slepen met muis en aanraking |
| [tabs](../src/components/layout/tabs/tabs.browser.test.ts) | 6 | – | Overloop, scrollpositie en schaduwen van de tabrij |
| [tile](../src/components/layout/tile/tile.browser.test.ts) | 10 | – | Aansluiting op de randen van de tegel |
| [map](../src/components/map/map/map.browser.test.ts) | 44 | – | Kaartprojectie, verschuiven, zoomen en focus |
| [modal](../src/components/overlays/modal/modal.browser.test.ts) | 1 | – | Beschikbare hoogte voor de grafiek |
| [heatmap-chart](../src/components/shared/charts/heatmap-chart/heatmap-chart.browser.test.ts) | 4 | – | Breedte van de matrix |
| [pie-chart](../src/components/shared/charts/pie-chart/pie-chart.browser.test.ts) | 3 | – | Berekende indeling van de tabel |
| [chip](../src/components/shared/chip.browser.test.ts) | 8 | – | Breedte van het kruisje en hoogte van de chip |
| [month-grid](../src/components/shared/month-grid.browser.test.ts) | 2 | – | Axe op een geopende kalender |
| [window-head](../src/components/shared/window-head.browser.test.ts) | 6 | – | Titelkleur en ruimte tussen velden in dialoog en lade |
| [data-table](../src/components/tables/data-table/data-table.browser.test.ts) | 24 | – | Slepen, focus en hoogte van de rijen |
| [list](../src/components/tables/list/list.browser.test.ts) | 3 | – | Positie van de focusring |
| [sortable-list](../src/components/tables/sortable-list/sortable-list.browser.test.ts) | 9 | – | Slepen, aanraking en focus na herschikken |
| [slots](../src/core/slots.browser.test.ts) | 2 | – | Native gebeurtenispad via een slot en zijn terugvalinhoud |
