# Welke pagina maak je?

Een pagina in de huisstijl ontstaat door te kiezen, niet door te ontwerpen: wat voor pagina het is,
welke elementen ze heeft en waar die staan. Kies eerst de soort, neem de opbouw over en vul hem met
je eigen inhoud. De besluiten erachter staan in [`../DESIGN_SYSTEM.md`](../DESIGN_SYSTEM.md).

## De soort

Kies op wat de lezer komt doen. Past niets precies, neem dan de soort die het dichtstbij komt.

| de lezer komt om | soort | hoe, en een compleet voorbeeld |
|---|---|---|
| cijfers te volgen en te duiden | dashboard | [een dashboard](dashboard.md), `examples/dashboard/` |
| iets te vinden in een verzameling | lijst met filters | [een lijst met filters](filter-column.md), `examples/catalogus/?pagina=catalogus` |
| zaken te verwerken | register | [hieronder](#een-register), `examples/meldingen/` |
| terug te vinden wat hij maakte of liet maken | werklijst | [hieronder](#een-werklijst), `examples/transcriptie/?pagina=opnames` |
| één ding te bekijken en erover te beslissen | detailpagina | [hieronder](#een-detailpagina), `examples/catalogus/?product=vertalen` |
| iets aan te vragen of door te geven | taak | [hieronder](#een-taak), `examples/afspraak/?pagina=afspraak` |
| in te stellen hoe de applicatie werkt | instellingen | [hieronder](#instellingen), `examples/transcriptie/?pagina=instellingen` |
| te beginnen | startpagina | [hieronder](#een-startpagina), `examples/catalogus/`, `examples/afspraak/` en `examples/contentwebsite/` |
| een lange tekst te lezen | leespagina | `lintje-prose`, met [een inhoudsopgave](page-contents.md); `examples/contentwebsite/?onderwerp=regenwater` |
| iets te vragen over de gegevens | gesprek | `lintje-chat`, alleen in de `full`-slot; `examples/chat/` |

De voorbeelden staan in het npm-pakket, in `node_modules/lintje/examples/`.

## Wat voor elke pagina geldt

**Het kader.** `lintje-shell` staat om elke pagina, en de shell heeft haar breedte, marges en menu.
Zonder `layout` staat het menu erboven, onder de header van de Rijkshuisstijl; met `layout: 'side'`
staat het ernaast, met een icoon bij elke ingang. Een website krijgt een `lintje-footer` in de
`footer`-slot, `compact` op een taak. Een pagina dieper dan het menu krijgt `lintje-breadcrumbs`.

**Eén kop, één hoofdactie.** De titel en de acties van de pagina staan in `lintje-page-header`, in
de `header`-slot. Eén knop is `primary`: wat de lezer hier het vaakst doet, als laatste. De andere
zijn `secondary`; wat niet past, zet de kop zelf in een menu "Meer", de eerste knop als eerste. Dat
menu maak je dus niet zelf.

**De inhoud staat op de pagina.** Is de pagina één tabel, kaart of diagram, dan staat die er zonder
kader (`plain`): de kop van de pagina noemt hem al. Een `lintje-tile` is er voor blokken naast of
onder elkaar die elk een eigen titel nodig hebben. Wat al in een tegel staat, krijgt geen eigen
kader. Een kop boven een blok zonder tegel, zoals een rij kaarten, is een gewone `<h2>` met
`font: var(--text-h2)`.

**Lezen en invullen gaat in een kolom.** In de voorbeelden neemt een formulier acht van de twaalf
kolommen (`span="8"` in [`lintje-grid`](start.md#de-indeling-van-een-pagina)); de andere vier zijn voor feiten
ernaast, of blijven leeg. `span` werkt alleen op een kind van het grid. De shell en het grid zetten
ruimte tussen hun kinderen; staan er meer blokken in één `lintje-grid-item`, zet die ruimte dan zelf,
uit de schaal (`.stack` in `examples/afspraak/`).

**Wat opengaat, hangt af van wat erin staat.**

| wat de lezer doet | element |
|---|---|
| één rij bekijken of bewerken, met de lijst erachter | `lintje-drawer` |
| een vraag beantwoorden, of een paar velden invullen | `lintje-dialog` |
| bevestigen wat niet ongedaan kan | `lintje-dialog` met `alert` |
| iets groter bekijken | `lintje-modal`; een grafiek, kaart of tabel in een tegel doet dat zelf |
| twee dingen naast elkaar lezen, zoals een tekst en zijn vertaling | `lintje-split-pane` |
| meer dan een paar velden, of iets wat een eigen link verdient | een eigen pagina |

**Een actie die niet ongedaan kan** is `danger` en vraagt het eerst: de titel noemt wat er gebeurt
("Melding verwijderen?"), de veilige knop krijgt `autofocus`, en de laatste knop noemt de daad
("Verwijderen"), niet "Ja" of "OK". Wat terug te draaien is, zoals archiveren, is een gewone actie.

**Elke toestand heeft zijn plek.**

- Laden, leeg en fout zitten in het element dat de inhoud toont; zet ze daar.
- Leeg zegt waarom, en wat de lezer kan doen.
- "Opgeslagen" is een `lintje-toast`, een fout in een veld de `error` van dat veld, en wat voor de
  hele pagina geldt een `lintje-announcement`.

**De huisstijl is rustig.** Vlakken, lijnen en schaduwen komen uit de elementen. Wil een blok
opvallen, zet het dan hoger op de pagina; geef het geen kleur, kader of icoon dat niets betekent.

## Een register

Veel zaken van één soort, die behandelaars opzoeken, bijwerken en afhandelen.

```html
<lintje-shell>
  <lintje-page-header slot="header">
    <lintje-menu-button slot="actions" label="Exporteren" variant="secondary"></lintje-menu-button>
    <lintje-button slot="actions" variant="primary" icon="functioneel-plus">Nieuwe melding</lintje-button>
  </lintje-page-header>
  <lintje-tabs label="Meldingen per status"> <!-- .tabs = [{ value: 'open', label: 'Open', count: 12 }, …] -->
    <lintje-data-table slot="open" plain></lintje-data-table>
  </lintje-tabs>
</lintje-shell>
<lintje-drawer heading="Melding">…</lintje-drawer>
```

- **De tabel is het werkblad.** Filters staan in de koppen (`filter` op een kolom), een waarde
  verandert in haar cel (`editor`), en een status is een kolom met `format: 'label'`.
- **De naam opent de zaak** (`openable`) in een lade, zodat de lijst blijft staan. Heeft een zaak
  meer dan een scherm aan inhoud, dan opent ze een [detailpagina](#een-detailpagina).
- **Meer rijen tegelijk** gaat met `selectable` en `bulkActions`; wat voor één rij geldt, staat in
  `rowActions`.
- **Tabs delen de lijst op in de stand van het werk**, met het aantal als badge. Eén tabel is genoeg:
  zet haar `slot` op de `value` van de gekozen tab.
- **Duizenden rijen** sorteert en bladert de server: `paging: 'host'`
  ([hoe](dashboard.md#doorklikken-en-selectie)).

## Een werklijst

Wat iemand zelf maakte of liet maken: opnames, vertalingen, documenten. Lopend en afgerond werk
staan bij elkaar, het nieuwste boven.

- `lintje-job-list` als er werk loopt, anders `lintje-list`, in een `lintje-tile` met `flush`.
- De rij opent het resultaat. Eén actie staat in de rij ("Annuleren", "Opnieuw"), de rest in haar
  menu.
- Moet de lezer zoeken, sorteren of vergelijken, dan is het een [register](#een-register).

## Een detailpagina

Eén zaak, product of persoon: wat het is, hoe het ervoor staat en wat je ermee kunt.

```html
<lintje-shell>
  <lintje-page-header slot="header">
    <lintje-breadcrumbs slot="breadcrumbs"></lintje-breadcrumbs>
    <lintje-button slot="actions" variant="secondary">Doorsturen</lintje-button>
    <lintje-button slot="actions" variant="secondary">Afwijzen</lintje-button>
    <lintje-button slot="actions" variant="primary">Goedkeuren</lintje-button>
  </lintje-page-header>
  <lintje-cells></lintje-cells>
  <lintje-grid>
    <lintje-grid-item span="8">
      <lintje-prose></lintje-prose>
      <lintje-tile flush heading="Documenten"><lintje-list></lintje-list></lintje-tile>
    </lintje-grid-item>
    <lintje-grid-item span="4">
      <lintje-tile heading="Verloop"><lintje-timeline></lintje-timeline></lintje-tile>
    </lintje-grid-item>
  </lintje-grid>
</lintje-shell>
```

- **De feiten die elke lezer zoekt, staan direct onder de kop**, naast elkaar in `lintje-cells`:
  kenmerk, status, behandelaar, termijn. De rest is een `lintje-description-list`; heeft de pagina
  alleen zulke feiten, dan volstaat die in een tegel, zoals in het voorbeeld.
- **Documenten zijn rijen van `lintje-list`**, met `truncate: 'middle'` voor een bestandsnaam.
- **Wie wat deed, is een `lintje-timeline`.** Betrokkenen die de lezer moet kennen, staan er met hun
  naam (`lintje-person`); `lintje-person-group` toont geen namen tot je hem opent.
- **Tabs zijn er voor delen die los van elkaar gelezen worden.** Zet ze in de `tabs`-slot van de
  paginakop en de gekozen tab in de URL. Past alles in een paar schermen, laat het dan onder elkaar
  staan.

## Een taak

Iets aanvragen, melden of doorgeven: de lezer vult in, kijkt na en verstuurt.

```html
<lintje-shell>
  <lintje-page-header slot="header"></lintje-page-header>
  <lintje-grid>
    <lintje-grid-item span="8">
      <lintje-stepper label="Stappen van je aanvraag"></lintje-stepper>
      <lintje-form hide-status>
        …
        <lintje-form-actions>
          <lintje-button variant="secondary">Vorige stap</lintje-button>
          <lintje-button variant="primary" type="submit">Volgende stap</lintje-button>
        </lintje-form-actions>
      </lintje-form>
    </lintje-grid-item>
  </lintje-grid>
  <lintje-footer slot="footer" compact></lintje-footer>
</lintje-shell>
```

- **Stappen als het meer dan één scherm is**, elk over één onderwerp, met de stap in de URL. Eén
  scherm heeft genoeg aan `lintje-form-section`.
- **De laatste stap is nakijken**: een `lintje-description-list` met bij elk deel een link terug naar
  zijn stap, en daar de akkoordverklaring.
- **Een aanvraag op een website bewaart niets tot ze verstuurd is**, dus de actiebalk zwijgt over
  opslaan (`hide-status`). Een formulier in een applicatie mag een concept bewaren (`draft-key`), en
  dan zegt de balk dat. Het is het een of het ander.
- **`lintje-form` toont zijn foutsamenvatting zelf.** Een eigen `lintje-error-summary` hoort bij een
  gewoon `<form>`.
- **Markeer wat mag, niet wat moet**: `optional` op het veld dat leeg mag blijven. Vraag alleen wat
  je nodig hebt, en zeg in de `hint` waarvoor als dat niet vanzelf spreekt.
- **Na het versturen** volgt een pagina met een `lintje-announcement` (`ok`), het kenmerk met een
  `lintje-copy-button`, en een `lintje-timeline` met wat er nu gebeurt. Een toast is hier te vluchtig.

## Instellingen

- **Elke instelling is een rij** (`layout="row"` op het veld) in een `lintje-form-section` met
  `variant="tile"`, één per onderwerp.
- **Een instelling geldt meteen**, zonder knop Opslaan: aan of uit is een `lintje-toggle`. Moet een
  wijziging wachten op een knop, dan is het een formulier en wordt de schakelaar een
  `lintje-checkbox`.
- **Dat een wijziging bewaard is, zegt de kop van de pagina** in zijn `description` ("Wijzigingen
  worden meteen bewaard · bewaard om 10:42"), zoals in het voorbeeld.
- **Veel onderwerpen** krijgen een `lintje-sub-nav` ernaast.
- **Wat niet ongedaan kan**, zoals gegevens wissen, staat in de laatste sectie: een
  `lintje-button` met `variant="danger-secondary"`, die eerst een dialoog opent.

## Een startpagina

- **Eén `lintje-hero`** in de `full`-slot: wat je hier kunt, in een titel, een paar zinnen en één weg
  verder. Zoekt de lezer hier, dan staat het zoekveld erin (`lintje-text-input` met
  `type="search"`). Een werkpagina dieper in heeft geen hero.
- **Een website zet `name-bar` op `lintje-shell`**: haar naam groot in een balk met het zoekveld open
  ernaast (`search: true` in de data). `lintje-search-submit` `{ query }` brengt de lezer naar jouw
  pagina met resultaten; op een telefoon opent het icoon `lintje-app-search`, zoals in een applicatie.
- **De onderwerpen van een website** zijn een `lintje-card-list` met `tone="wash"` in de
  `full`-slot: zonder kader, op een tint. Geef elk onderwerp een `icon` en een korte `description`.
- **Korte verwijzingen staan in een `lintje-link-list`**: met `tone="primary"` als band onder de foto,
  in de `full`-slot na de hero, of in het blok op de foto van een hero zonder `heading`.
- **Daaronder wat de meeste lezers zoeken**: kaarten (`lintje-card-list`), recent werk, veelgestelde
  vragen (`lintje-accordion`). Wat iedereen moet weten, staat open op de pagina en niet in een
  uitklapper.

## Is de pagina goed?

- Je kunt de soort noemen, en elk blok dat ervan afwijkt heeft een reden.
- Wie alleen de kop, de hoofdactie en de eerste rij ziet, weet waar hij is en wat hij kan doen.
- Er is één `primary` knop in beeld; een venster heeft de zijne.
- Dezelfde soort informatie staat één keer op de pagina, in één vorm.
- Met nul, één en heel veel items klopt ze nog, en ook met een lange naam en een ontbrekende waarde.
- Op 390 px staat het belangrijkste bovenaan, zonder zijwaarts scrollen.
