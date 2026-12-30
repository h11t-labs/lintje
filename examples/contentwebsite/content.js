/**
 * Groene Straten — what an editor would write in the content management system: the topics, the
 * news, the publications and the agenda. The programme, its rules and its figures are fictional.
 *
 * In `html` a link to a page of this site carries its query in `data-page`; `app.js` makes the
 * address of it, with the reader's settings.
 */

/** The site's own today, so the dates keep falling in the same periods. */
export const TODAY = '2026-12-17'

const photo = (name, alt, caption) =>
  `<figure><img src="media/${name}.svg" alt="${alt}"><figcaption>${caption} Beeld: Groene Straten</figcaption></figure>`

/* The topics ------------------------------------------------------------------------------ */

// `body` is the running text, in a `lintje-prose` of its own; `steps`, `faq` and `video` are the
// blocks under it.
export const TOPICS = [
  {
    id: 'regenwater',
    title: 'Regenwater opvangen',
    icon: 'natuur-en-milieu-wolk-met-regen-voor-zon',
    text: 'Regenton, wadi, regenpijp afkoppelen.',
    intro: 'Regen die in uw tuin de grond in zakt, hoeft niet door het riool. Dat scheelt overlast bij een hoosbui, en in een droge zomer heeft u water achter de hand.',
    image: ['regenton', 'Een regenton aan de regenpijp van een huis, terwijl het regent'],
    body: `<lintje-prose>
      <h3 id="waarom">Waarom regenwater opvangen</h3>
      <p>Op een tegel kan regen maar één kant op: naar de put. Valt er veel in korte tijd, dan past het niet meer in het riool en blijft het op straat staan. Zakt het water in de grond of staat het in een ton, dan krijgt het riool minder te verwerken.</p>
      ${photo('regenton', 'Een regenton aan de regenpijp van een huis, terwijl het regent', 'Met een vulautomaat loopt de ton vanzelf over naar de regenpijp.')}
      <h3 id="manieren">Drie manieren om te beginnen</h3>
      <ul>
        <li><strong>Een regenton.</strong> Die zet u in een uur neer. Een ton van 200 liter is na een stevige bui vol.</li>
        <li><strong>De regenpijp afkoppelen.</strong> Het water van uw dak loopt dan de tuin in, in plaats van het riool.</li>
        <li><strong>Een wadi.</strong> Een ondiepe kuil met gras of planten, waar het water in een dag wegzakt. Dit werkt ook goed met de hele straat samen.</li>
      </ul>
      <h3 id="regels">Waar u op let</h3>
      <div class="lintje-prose__frame">
        <h4>Goed om te weten</h4>
        <p>Laat het water minstens twee meter van de gevel de grond in. Heeft uw huis een kelder of kruipruimte, houd dan drie meter aan.</p>
      </div>
      <p>Woont u op kleigrond, dan zakt water langzamer weg; maak de wadi daar groter en ondieper.</p>
      <table>
        <thead><tr><th>Grond</th><th>Zakt weg in</th><th>Wadi voor 50 m² dak</th></tr></thead>
        <tbody>
          <tr><td>Zand</td><td>een paar uur</td><td>4 m²</td></tr>
          <tr><td>Leem</td><td>een halve dag</td><td>6 m²</td></tr>
          <tr><td>Klei</td><td>een dag</td><td>9 m²</td></tr>
        </tbody>
      </table>
    </lintje-prose>`,
    stepsTitle: 'Uw regenpijp afkoppelen in vier stappen',
    steps: [
      ['Bekijk waar het water heen kan', '<p>Kies een lage plek in de tuin, minstens twee meter van de gevel. Giet er een emmer water leeg. Staat het er na een uur nog, kies dan een andere plek of maak de grond losser met zand en compost.</p>'],
      ['Overleg met uw buren of verhuurder', '<p>Delen uw huizen een regenpijp, dan regelt u het samen. Huurt u, vraag dan eerst toestemming aan uw verhuurder.</p>'],
      ['Zaag de pijp af en zet een bocht', '<p>Zaag de regenpijp een halve meter boven de grond af. Dicht het deel naar het riool af met een dop en schuif een bocht op de pijp. Leg er een goot van stenen onder, zodat de grond niet wegspoelt.</p>'],
      ['Vraag de subsidie aan', '<p>Maak een foto van voor en na. Daarmee vraagt u binnen drie maanden de subsidie aan. <a data-page="onderwerp=subsidie">Lees hoe u subsidie aanvraagt</a>.</p>'],
    ],
    video: {
      title: 'Wat gebeurt er met regen in uw straat?',
      src: 'media/regenwater.webm',
      poster: 'media/regenton.svg',
      duration: 25,
      segments: [
        { start: 0, text: 'Regen van het dak loopt door de pijp naar het riool, of naar een ton.' },
        { start: 6, text: 'Haalt u tegels weg, dan zakt de regen gewoon de grond in.' },
        { start: 12, text: 'Een wadi houdt het water van de hele straat een dag vast.' },
        { start: 18, text: 'Zo blijft de straat droog en het groen nat.' },
      ],
    },
    faq: [
      ['Heb ik een vergunning nodig om af te koppelen?', 'Nee. In uw eigen tuin mag u een regenpijp zonder vergunning afkoppelen. Woont u in een monument, vraag dan eerst advies bij uw gemeente.'],
      ['Mag ik regenwater gebruiken om te drinken?', 'Nee. Regenwater uit een ton is geschikt voor planten en om te poetsen, niet om te drinken of eten mee te wassen.'],
      ['Wat doe ik met de regenton als het vriest?', 'Laat de ton leeglopen en zet de kraan open. Haal de vulslang los, dan kan die niet kapotvriezen.'],
    ],
  },
  {
    id: 'groene-daken',
    title: 'Groene daken en gevels',
    icon: 'gebouwen-actieve-gevel',
    text: 'Sedum, klimplanten, draagkracht.',
    intro: 'Een dak met planten houdt regen vast, blijft in de zomer koeler en trekt bijen aan. Op een plat dak kan het vaak, ook naast zonnepanelen.',
    image: ['groen-dak', 'Een plat dak met sedum, bloemen en drie zonnepanelen'],
    body: `<lintje-prose>
      <h3 id="geschikt">Is mijn dak geschikt?</h3>
      <p>Een groen dak weegt met water erin zo'n 60 tot 120 kilo per vierkante meter. Laat een constructeur nagaan of uw dak dat draagt. Een helling tot 35 graden kan, met een mat die de planten op hun plaats houdt.</p>
      ${photo('groen-dak', 'Een plat dak met sedum, bloemen en drie zonnepanelen', 'Zonnepanelen leveren meer op als het dak eronder koel blijft.')}
      <h3 id="soorten">Welke planten kiest u?</h3>
      <p>Sedum heeft bijna geen onderhoud nodig. Met kruiden en gras houdt het dak meer water vast, maar u maait het een keer per jaar. Voor een gevel kiest u een klimplant die zichzelf vasthoudt, zoals wilde wingerd, of een die langs draden groeit.</p>
      <h3 id="onderhoud">Onderhoud</h3>
      <p>Loop twee keer per jaar het dak na. Haal jonge boompjes weg en houd de afvoer vrij.</p>
    </lintje-prose>`,
    faq: [
      ['Kan een groen dak samen met zonnepanelen?', 'Ja. Zet de panelen op een verhoging, zodat er licht bij de planten komt.'],
      ['Hoe lang gaat een groen dak mee?', 'Gemiddeld dertig tot vijftig jaar. De planten beschermen de dakbedekking tegen zon en vorst.'],
    ],
  },
  {
    id: 'bomen',
    title: 'Bomen in de straat',
    icon: 'natuur-en-milieu-boom-met-bank',
    text: 'Een boom aanvragen, adopteren of melden.',
    intro: 'Een volwassen boom geeft schaduw aan een halve straat. U kunt een boom aanvragen voor uw straat, er zelf voor zorgen of melden dat er iets mis is.',
    image: ['bomen', 'Een laan met aan beide kanten grote bomen en twee wandelaars'],
    body: `<lintje-prose>
      <h3 id="aanvragen">Een boom aanvragen</h3>
      <p>Uw gemeente plant bomen van november tot en met maart. Vraag er een aan vóór 1 september, dan bekijkt de gemeente of er plek is tussen de kabels en leidingen.</p>
      ${photo('bomen', 'Een laan met aan beide kanten grote bomen en twee wandelaars', 'Onder oude bomen is het op een hete dag merkbaar koeler.')}
      <h3 id="adopteren">Een boomspiegel adopteren</h3>
      <p>De boomspiegel is het stukje grond rond de stam. U mag er planten in zetten die niet diep wortelen. De gemeente maait er dan niet meer.</p>
      <h3 id="melden">Iets melden</h3>
      <p>Hangt er een tak los of is een boom ziek? Meld het bij uw gemeente. Is er direct gevaar, bel dan het nummer van de gemeente.</p>
    </lintje-prose>`,
    faq: [['Mag ik zelf een boom op de stoep planten?', 'Nee. De stoep is van de gemeente, en er liggen kabels onder. Vraag de boom aan, dan zoekt de gemeente een goede plek.']],
  },
  {
    id: 'tuinen',
    title: 'Tuinen zonder tegels',
    icon: 'natuur-en-milieu-jonge-plant-komt-uit-grond',
    text: 'Tegels eruit, planten erin, geveltuin.',
    intro: 'Eén tegel eruit is al winst. Met een geveltuin of een border zakt regen weg, en er komt leven in uw tuin.',
    image: ['tuin', 'Iemand met een schop in een tuin, links tegels en rechts planten'],
    body: `<lintje-prose>
      <h3 id="beginnen">Waar begint u?</h3>
      <p>Begin op de plek waar het water blijft staan. Haal daar een rij tegels weg, maak de grond los en meng er compost door. In het voor- en najaar slaan planten het beste aan.</p>
      ${photo('tuin', 'Iemand met een schop in een tuin, links tegels en rechts planten', 'Breng de tegels naar de milieustraat, of maak er een stapelmuur van.')}
      <h3 id="geveltuin">Een geveltuin</h3>
      <p>Langs uw gevel mag u in de meeste gemeenten één tegel diep een tuin maken, dus 30 centimeter. Houd 1,80 meter van de stoep vrij, zodat iemand met een rolstoel of kinderwagen erlangs kan.</p>
      <h3 id="planten">Planten die tegen een stootje kunnen</h3>
      <p>In de zon doen lavendel, ijzerhard en duizendblad het goed. In de schaduw kiest u varens, vrouwenmantel of lievevrouwebedstro.</p>
    </lintje-prose>`,
    faq: [['Waar blijf ik met de oude tegels?', 'De milieustraat neemt ze aan. In de plantweken haalt uw gemeente ze op; de data staan in de agenda.']],
  },
  {
    id: 'hitte',
    title: 'Hitte in de stad',
    icon: 'natuur-en-milieu-zon',
    text: 'Schaduw, koele plekken, hitteplan.',
    intro: 'Steen houdt warmte vast, ook ’s nachts. Schaduw en groen maken een straat op een hete dag merkbaar koeler.',
    image: ['hitte', 'Een stad in de hitte, met een park waar iemand in de schaduw zit'],
    body: `<lintje-prose>
      <h3 id="koel">Een koele plek dichtbij</h3>
      <p>Iedereen zou binnen vijf minuten lopen een koele plek moeten vinden: een park, een plein met bomen of een gebouw dat open is. Op de kaart van uw gemeente staan ze aangegeven.</p>
      ${photo('hitte', 'Een stad in de hitte, met een park waar iemand in de schaduw zit', 'Een park van een halve hectare koelt ook de straten eromheen.')}
      <h3 id="thuis">Uw huis koel houden</h3>
      <p>Houd de zon buiten met een zonwering aan de buitenkant of een klimplant langs de gevel. Zet ramen ’s nachts tegen elkaar open en houd ze overdag dicht.</p>
      <h3 id="buren">Let op elkaar</h3>
      <p>Ga bij hitte langs bij buren die alleen wonen of ziek zijn. Vraag of ze genoeg drinken.</p>
    </lintje-prose>`,
    faq: [['Wanneer geldt het hitteplan?', 'Als het naar verwachting vier dagen of langer 27 graden of warmer wordt. Uw gemeente opent dan extra koele plekken.']],
  },
  {
    id: 'buurt',
    title: 'Samen met de buurt',
    icon: 'personen-groep-3-personen',
    text: 'Plantdag, buurttuin, hulp van een adviseur.',
    intro: 'Met een paar buren verandert u de hele straat. Wij helpen met een ontwerp, gereedschap en iemand die het vaker heeft gedaan.',
    image: ['buurt', 'Buren van verschillende leeftijden planten een boom in hun straat'],
    body: `<lintje-prose>
      <h3 id="begin">Zo begint u</h3>
      <p>Vraag wie er mee wil doen en kies één plek om te beginnen. Vijf huishoudens zijn genoeg voor een plan. Een adviseur komt langs, kijkt mee en maakt een schets.</p>
      ${photo('buurt', 'Buren van verschillende leeftijden planten een boom in hun straat', 'Op een plantdag helpt een hovenier mee.')}
      <h3 id="hulp">Wat u van ons krijgt</h3>
      <ul><li>een gesprek met een adviseur en een schets van de straat;</li><li>gereedschap te leen voor een weekend;</li><li>een hovenier op de dag zelf.</li></ul>
      <h3 id="daarna">Wie houdt het bij?</h3>
      <p>Maak vooraf afspraken over water geven en wieden. De eerste zomer hebben jonge planten elke week water nodig.</p>
    </lintje-prose>`,
    faq: [['Moet de hele straat meedoen?', 'Nee. Vijf huishoudens zijn genoeg. Vertel wel alle buren wat u van plan bent.']],
  },
  {
    id: 'subsidie',
    title: 'Subsidie aanvragen',
    icon: 'geld-en-financien-budget',
    text: 'Voorwaarden, bedragen, aanvraagronde 2027.',
    intro: 'Voor een regenton, een groen dak of een tuin zonder tegels krijgt u een deel van de kosten terug. De nieuwe ronde opent op 1 maart 2027.',
    image: ['wadi', 'Een wadi met water en riet, met huizen erachter'],
    body: `<lintje-prose>
      <h3 id="bedragen">Hoeveel krijgt u terug?</h3>
      <table>
        <thead><tr><th>Maatregel</th><th>Bedrag</th><th>Hoogstens</th></tr></thead>
        <tbody>
          <tr><td>Regenpijp afkoppelen</td><td>€ 75 per pijp</td><td>€ 150</td></tr>
          <tr><td>Tegels vervangen door planten</td><td>€ 10 per m²</td><td>€ 500</td></tr>
          <tr><td>Groen dak</td><td>€ 25 per m²</td><td>€ 2.500</td></tr>
        </tbody>
      </table>
      <h3 id="voorwaarden">Voorwaarden</h3>
      <ul><li>U woont in het huis, of u heeft toestemming van de eigenaar.</li><li>Het werk is klaar en niet ouder dan drie maanden.</li><li>U heeft foto's van voor en na, en de rekeningen.</li></ul>
      <h3 id="ronde">De ronde van 2027</h3>
      <p>U vraagt aan van 1 maart tot en met 31 oktober 2027. Is het geld eerder op, dan staat dat op deze pagina. U hoort binnen acht weken of u de subsidie krijgt.</p>
    </lintje-prose>`,
    stepsTitle: 'Zo vraagt u aan',
    steps: [
      ['Maak foto’s en bewaar de rekeningen', '<p>Maak een foto vóór u begint en een als het klaar is, vanaf dezelfde plek.</p>'],
      ['Vul het formulier in', '<p>Het formulier staat vanaf 1 maart op deze pagina. Invullen duurt ongeveer tien minuten.</p>'],
      ['Wacht op de beslissing', '<p>U krijgt binnen acht weken een brief. Bent u het er niet mee eens, dan kunt u binnen zes weken bezwaar maken.</p>'],
    ],
    faq: [
      ['Kan ik als huurder subsidie krijgen?', 'Ja, als uw verhuurder toestemming geeft. Stuur die toestemming mee met de aanvraag.'],
      ['Kan ik voor twee maatregelen tegelijk aanvragen?', 'Ja. U vult één formulier in en kruist aan wat u heeft gedaan.'],
    ],
  },
  {
    id: 'cijfers',
    title: 'Onderzoek en cijfers',
    icon: 'op-kantoor-grafiek',
    text: 'Metingen, rapporten, open data.',
    intro: 'We meten in twaalf straten wat groen doet met water en warmte. De uitkomsten en de gegevens zijn voor iedereen.',
    image: ['straat', 'Een rij huizen met groene daken, bomen en bloemen langs de straat'],
    body: `<lintje-prose>
      <h3 id="meten">Wat meten we?</h3>
      <p>In elke straat hangen sensoren voor temperatuur en waterstand. Ze meten elk kwartier, ook in een straat ernaast waar niets is veranderd. Zo zien we wat het groen doet en wat het weer.</p>
      <h3 id="uitkomsten">Wat weten we al?</h3>
      <p>Na een zomer was het in de straten met bomen op hete middagen gemiddeld 2,1 graden koeler. Voor de waterstand is één jaar meten te kort; daarover publiceren we in 2027.</p>
      <h3 id="data">Zelf met de gegevens werken</h3>
      <p>De metingen zijn open data, zonder persoonsgegevens. Vermeld de bron als u ze gebruikt.</p>
    </lintje-prose>`,
  },
]

/* The A to Z: every word a reader looks under, and the page it leads to --------------------- */

export const INDEX = [
  ['Afkoppelen van de regenpijp', 'regenwater', 'manieren'],
  ['Adviseur voor uw straat', 'buurt', 'hulp'],
  ['Bezwaar maken', 'subsidie'],
  ['Bomen aanvragen', 'bomen', 'aanvragen'],
  ['Boomspiegel adopteren', 'bomen', 'adopteren'],
  ['Buurttuin', 'buurt'],
  ['Cijfers en metingen', 'cijfers'],
  ['Droogte', 'regenwater'],
  ['Gereedschap lenen', 'buurt', 'hulp'],
  ['Geveltuin', 'tuinen', 'geveltuin'],
  ['Groen dak', 'groene-daken'],
  ['Hitteplan', 'hitte'],
  ['Huurders', 'subsidie', 'voorwaarden'],
  ['Klimplanten', 'groene-daken', 'soorten'],
  ['Koele plekken', 'hitte', 'koel'],
  ['Open data', 'cijfers', 'data'],
  ['Plantdag organiseren', 'buurt', 'begin'],
  ['Regenton', 'regenwater', 'manieren'],
  ['Schaduw', 'hitte'],
  ['Sedum', 'groene-daken', 'soorten'],
  ['Subsidie', 'subsidie'],
  ['Tegels inleveren', 'tuinen', 'beginnen'],
  ['Wadi', 'regenwater', 'manieren'],
  ['Wateroverlast', 'regenwater', 'waarom'],
  ['Zonnepanelen op een groen dak', 'groene-daken', 'geschikt'],
]

/* The news --------------------------------------------------------------------------------- */

export const KINDS = { bericht: 'Nieuwsbericht', verhaal: 'Verhaal', blog: 'Weblog' }

export const NEWS = [
  {
    id: 'ronde-2027', date: '2026-12-14T10:00', kind: 'bericht', topics: ['subsidie'], image: 'wadi', alt: 'Een wadi met water en riet, met huizen erachter',
    title: 'Nieuwe subsidieronde opent op 1 maart 2027',
    text: 'Vanaf 1 maart kunt u weer subsidie aanvragen voor een regenton, een groen dak of een tuin zonder tegels.',
    body: `
      <p>Er is € 12 miljoen beschikbaar, € 2 miljoen meer dan in 2026. Nieuw is dat u ook subsidie krijgt als u uw regenpijp afkoppelt. Huurders kunnen voor het eerst zelf aanvragen, met toestemming van hun verhuurder.</p>
      <h3>Meer aanvragen, sneller antwoord</h3>
      <p>In 2026 vroegen ruim 9.000 huishoudens subsidie aan. Door de drukte wachtten zij gemiddeld elf weken op antwoord. In 2027 is dat hoogstens acht weken.</p>
      <blockquote><p>Het werkt als het simpel is: één formulier, twee foto’s en de rekening.</p><cite>De programmamanager van Groene Straten</cite></blockquote>
      <h3>Wat kunt u nu al doen?</h3>
      <p>Het werk mag bij uw aanvraag hoogstens drie maanden klaar zijn. Begint u in januari, dan bent u op tijd. <a data-page="onderwerp=subsidie">Bekijk de voorwaarden en de bedragen</a>.</p>`,
  },
  {
    id: 'plantdag-negen-straten', date: '2026-12-08T09:30', kind: 'verhaal', topics: ['buurt', 'bomen'], image: 'buurt', alt: 'Buren van verschillende leeftijden planten een boom in hun straat',
    title: 'Negen straten, één plantdag: “We kenden elkaar nauwelijks”',
    text: 'Op een koude zaterdag gingen in negen straten de tegels eruit. Wat blijft, is meer dan groen.',
    body: `
      <p>Om negen uur staat er al koffie op een klaptafel. Tegen twaalf uur ligt er een berg tegels op de hoek en staan er vier bomen. De bewoners deden het zelf, met een hovenier erbij.</p>
      <h3>Vijf huishoudens begonnen</h3>
      <p>Het plan kwam van vijf huishoudens. Op de dag zelf stonden er ruim dertig mensen op straat, van zes tot tweeëntachtig jaar.</p>
      <blockquote><p>We wonen hier elf jaar en kenden elkaar nauwelijks. Nu hebben we een rooster voor het water geven.</p><cite>Een bewoner van de Lindestraat</cite></blockquote>
      <p>Wilt u dit ook? <a data-page="onderwerp=buurt">Lees hoe u met de buurt begint</a>.</p>`,
  },
  { id: 'meetstraten', date: '2026-12-01T14:00', kind: 'bericht', topics: ['cijfers', 'hitte'], image: 'hitte', alt: 'Een stad in de hitte, met een park waar iemand in de schaduw zit', title: 'Straat met bomen was deze zomer 2 graden koeler', text: 'Dat blijkt uit metingen in twaalf straten. Over water is het nog te vroeg voor een conclusie.', body: '<p>Op hete middagen was het in de straten met bomen gemiddeld 2,1 graden koeler dan in een straat ernaast zonder bomen. Het verschil was het grootst rond vijf uur.</p><h3>Nog niets over water</h3><p>Voor de waterstand is één jaar meten te kort. Die uitkomsten volgen in 2027.</p>' },
  { id: 'formulier-telefoon', date: '2026-11-24T11:00', kind: 'blog', topics: ['subsidie'], image: 'straat', alt: 'Een rij huizen met groene daken, bomen en bloemen langs de straat', title: 'Waarom ons formulier nu op uw telefoon past', text: 'Zes van de tien aanvragers begonnen op hun telefoon en stopten halverwege. Dat moest anders.', body: '<p>We keken mee met twaalf mensen die een aanvraag deden. Bijna allemaal liepen ze vast op het meesturen van foto’s. In het nieuwe formulier maakt u de foto terwijl u invult.</p><h3>Minder vragen</h3><p>Van de 31 vragen bleven er 14 over. Wat wij zelf kunnen opzoeken, vragen we niet meer.</p>' },
  { id: 'bomenkaart', date: '2026-11-17T09:00', kind: 'bericht', topics: ['bomen'], image: 'bomen', alt: 'Een laan met aan beide kanten grote bomen en twee wandelaars', title: 'Plantseizoen begonnen: 4.200 nieuwe straatbomen', text: 'Tot en met maart planten gemeenten bomen op plekken waar bewoners erom vroegen.', body: '<p>Dit seizoen komen er 4.200 bomen bij, verdeeld over 61 gemeenten. Er is gekozen voor soorten die tegen droogte kunnen.</p><h3>Ook een boom in uw straat?</h3><p>Voor het volgende seizoen vraagt u een boom aan vóór 1 september. <a data-page="onderwerp=bomen">Lees hoe dat werkt</a>.</p>' },
  { id: 'regenton-school', date: '2026-11-10T13:15', kind: 'verhaal', topics: ['regenwater', 'tuinen'], image: 'regenton', alt: 'Een regenton aan de regenpijp van een huis, terwijl het regent', title: 'Een schoolplein dat zijn eigen regen drinkt', text: 'Op dit plein ligt geen tegel meer te veel. De kinderen houden zelf de stand van het water bij.', body: '<p>Het plein stond na elke bui blank. Nu loopt het water van het dak door een goot naar een wadi. De kinderen van groep 7 lezen elke maandag de peilstok af.</p><h3>Wat het kostte</h3><p>De school betaalde de helft, de rest was subsidie. Ouders deden het graafwerk.</p>' },
  { id: 'handreiking-wadi', date: '2026-11-03T10:00', kind: 'bericht', topics: ['regenwater'], image: 'wadi', alt: 'Een wadi met water en riet, met huizen erachter', title: 'Handreiking voor een wadi in uw straat', text: 'Hoe groot, hoe diep en welke planten: de nieuwe handreiking zet het op een rij.', body: '<p>De handreiking is geschreven voor bewoners en gemeenten samen. U vindt er een rekenhulp in voor zand, leem en klei.</p><p><a data-page="publicatie=handreiking-wadi">Bekijk de handreiking</a>.</p>' },
  { id: 'tegels-record', date: '2026-10-27T09:00', kind: 'bericht', topics: ['tuinen'], image: 'tuin', alt: 'Iemand met een schop in een tuin, links tegels en rechts planten', title: 'Ruim 800.000 tegels verdwenen uit tuinen', text: 'In de plantweken van oktober haalden gemeenten meer tegels op dan ooit.', body: '<p>In twee weken werden 812.000 tegels opgehaald. Dat is een oppervlak van zo’n tien voetbalvelden.</p><h3>Hergebruik</h3><p>Een deel gaat naar stapelmuren in parken. De rest wordt grind.</p>' },
  { id: 'dak-kantoor', date: '2026-10-20T15:30', kind: 'blog', topics: ['groene-daken'], image: 'groen-dak', alt: 'Een plat dak met sedum, bloemen en drie zonnepanelen', title: 'Een jaar met sedum boven ons hoofd', text: 'Wat groeide er, wat ging dood en wat zouden we nu anders doen?', body: '<p>Het sedum bij de rand haalde de eerste zomer niet. Daar waait het te hard. Nu ligt er grind.</p><h3>Wat we anders zouden doen</h3><p>Een kraan op het dak. Dan hoeft er niemand met emmers een ladder op.</p>' },
  { id: 'huurders', date: '2026-10-13T10:00', kind: 'bericht', topics: ['subsidie', 'tuinen'], image: 'straat', alt: 'Een rij huizen met groene daken, bomen en bloemen langs de straat', title: 'Huurders kunnen in 2027 zelf subsidie aanvragen', text: 'Tot nu toe moest de verhuurder dat doen. Een brief met toestemming is straks genoeg.', body: '<p>Vier van de tien huizen zijn huurhuizen. Hun tuinen deden tot nu toe nauwelijks mee.</p><h3>Wat heeft u nodig?</h3><p>Een brief of e-mail van uw verhuurder waarin staat dat het mag. Een voorbeeldbrief staat vanaf februari op deze site.</p>' },
  { id: 'koele-plekken', date: '2026-10-06T11:45', kind: 'bericht', topics: ['hitte'], image: 'hitte', alt: 'Een stad in de hitte, met een park waar iemand in de schaduw zit', title: 'Kaart met koele plekken voor de volgende zomer', text: 'Gemeenten kunnen hun parken, pleinen en open gebouwen nu al aanmelden.', body: '<p>De kaart gaat in mei 2027 open. Tot die tijd kunnen gemeenten hun koele plekken aanmelden.</p>' },
]

/* The publications ------------------------------------------------------------------------- */

export const PUBLICATION_KINDS = { handreiking: 'Handreiking', rapport: 'Rapport', folder: 'Folder' }

export const PUBLICATIONS = [
  { id: 'handreiking-wadi', kind: 'handreiking', date: '2026-11-03', topics: ['regenwater', 'buurt'], title: 'Een wadi in uw straat', text: 'Hoe groot, hoe diep en welke planten, met een rekenhulp voor zand, leem en klei.', size: '2,4 MB', pages: 24, file: 'handreiking-wadi.pdf' },
  { id: 'meetrapport-2026', kind: 'rapport', date: '2026-12-01', topics: ['cijfers', 'hitte'], title: 'Wat doet groen? Metingen in twaalf straten', text: 'De temperatuur in de zomer van 2026, per straat en per uur, met uitleg over hoe er is gemeten.', size: '5,8 MB', pages: 61, file: 'meetrapport-2026.pdf' },
  { id: 'folder-afkoppelen', kind: 'folder', date: '2026-09-15', topics: ['regenwater'], title: 'Regenpijp afkoppelen', text: 'Vier stappen met tekeningen, om naast de regenpijp te houden.', size: '0,6 MB', pages: 2, file: 'folder-afkoppelen.pdf' },
  { id: 'folder-planten', kind: 'folder', date: '2026-08-25', topics: ['tuinen', 'groene-daken'], title: 'Planten die tegen een stootje kunnen', text: 'Dertig planten voor zon en schaduw, met wanneer u ze plant en hoeveel water ze willen.', size: '1,1 MB', pages: 8, file: 'folder-planten.pdf' },
  { id: 'evaluatie-2025', kind: 'rapport', date: '2026-06-30', topics: ['subsidie', 'cijfers'], title: 'Evaluatie van de subsidieronde 2025', text: 'Wie vroeg aan, waarvoor, en waarom viel een op de vijf aanvragen af?', size: '3,2 MB', pages: 44, file: 'evaluatie-2025.pdf' },
]

/* The agenda ------------------------------------------------------------------------------- */

export const EVENTS = [
  { id: 'spreekuur-januari', date: '2027-01-14', time: '19.00 – 20.30 uur', place: 'Online', cost: 'Gratis', topics: ['subsidie'], title: 'Online spreekuur: subsidie voor huurders', text: 'Stel uw vragen over de nieuwe ronde en de toestemming van uw verhuurder.' },
  { id: 'snoeien', date: '2027-01-23', time: '10.00 – 13.00 uur', place: 'Buurthuis De Linde, Utrecht', cost: 'Gratis', topics: ['bomen'], title: 'Leer bomen snoeien', text: 'Een boomverzorger laat zien welke takken weg mogen. Neem handschoenen mee.' },
  { id: 'geveltuinen', date: '2027-02-11', time: '19.30 – 21.00 uur', place: 'Bibliotheek, Zwolle', cost: 'Gratis', topics: ['tuinen'], title: 'Geveltuin: van plan tot plant', text: 'Wat mag er, wat groeit er en hoe vraagt u uw buren mee?' },
  { id: 'opening-ronde', date: '2027-03-01', time: '09.00 uur', place: 'Online', cost: null, topics: ['subsidie'], title: 'Subsidieronde 2027 opent', text: 'Vanaf negen uur staat het formulier open.' },
  { id: 'plantweek', date: '2027-03-20', time: 'De hele dag', place: 'In 61 gemeenten', cost: 'Gratis', topics: ['buurt', 'tuinen'], title: 'Nationale plantdag', text: 'In heel Nederland gaan de tegels eruit. Uw gemeente haalt ze die dag gratis op.' },
]

/* What most readers come for ----------------------------------------------------------------- */

export const POPULAR = [
  ['Subsidieronde 2027: voorwaarden en bedragen', 'Onderwerp', 'onderwerp=subsidie'],
  ['Uw regenpijp afkoppelen in vier stappen', 'Onderwerp', 'onderwerp=regenwater#stappen'],
  ['Een boom aanvragen voor uw straat', 'Onderwerp', 'onderwerp=bomen#aanvragen'],
  ['Planten die tegen een stootje kunnen', 'Publicatie', 'publicatie=folder-planten'],
]

/* The ways on, as a label and the address behind it --------------------------------------------- */

export const WAYS = [
  ['Subsidie aanvragen', 'onderwerp=subsidie'],
  ['Een boom aanvragen', 'onderwerp=bomen#aanvragen'],
  ['Regenpijp afkoppelen', 'onderwerp=regenwater#stappen'],
  ['Planten kiezen', 'publicatie=folder-planten'],
  ['Een bijeenkomst bezoeken', 'pagina=agenda'],
  ['Vraag het ons', 'pagina=contact'],
]

/** Per topic, what a reader looks for next. */
export const SEE_ALSO = {
  regenwater: [['Subsidie voor een regenton', 'onderwerp=subsidie'], ['Tegels eruit, planten erin', 'onderwerp=tuinen'], ['Een gratis spreekuur', 'pagina=agenda']],
  'groene-daken': [['Subsidie voor een groen dak', 'onderwerp=subsidie'], ['Wat groen doet tegen hitte', 'onderwerp=hitte']],
  bomen: [['Samen een plantdag houden', 'onderwerp=buurt'], ['Leer bomen snoeien', 'bijeenkomst=snoeien']],
  subsidie: [['Stel een vraag over uw aanvraag', 'pagina=contact'], ['Evaluatie van de vorige ronde', 'publicatie=evaluatie-2025']],
}

export const ENGLISH = `
  <p>Groene Straten (Green Streets) helps people in the Netherlands to make their street greener. Plants, trees and open soil keep streets dry in heavy rain and cool in hot summers.</p>
  <h3>What you can do</h3>
  <ul>
    <li>Collect rainwater in a barrel, or lead it into your garden.</li>
    <li>Replace paving tiles with plants.</li>
    <li>Plant a green roof.</li>
    <li>Ask your municipality for a tree in your street.</li>
  </ul>
  <h3>Grants</h3>
  <p>You can get back part of the costs. The next round opens on 1 March 2027. The application form is in Dutch; our staff can help you in English by phone.</p>`

/* The pages about the site itself ---------------------------------------------------------- */

export const ABOUT = {
  over: { title: 'Over Groene Straten', body: '<p>Groene Straten is een verzonnen programma. Deze site laat zien hoe een website van de overheid eruitziet met Lintje.</p>' },
  copyright: { title: 'Copyright', body: '<p>U mag de teksten van dit voorbeeld overnemen. De tekeningen zijn voor dit voorbeeld gemaakt.</p>' },
  kwetsbaarheid: { title: 'Kwetsbaarheid melden', body: '<p>Op een echte site leest u hier hoe u een zwakke plek in de beveiliging meldt, en wanneer u antwoord krijgt.</p>' },
  privacy: { title: 'Privacy', body: '<p>Dit voorbeeld bewaart en verstuurt niets. Op een echte site leest u hier welke gegevens de organisatie verwerkt, en waarom.</p>' },
  cookies: { title: 'Cookies', body: '<p>Dit voorbeeld plaatst geen cookies.</p>' },
  toegankelijkheid: { title: 'Toegankelijkheid', body: '<p>Op een echte site staat hier de toegankelijkheidsverklaring: wat al voldoet, wat nog niet, en hoe u een probleem meldt.</p>' },
}
