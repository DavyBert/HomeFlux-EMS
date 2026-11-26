# HomeFlux EMS 1.5.14 — HVAC-bevestiging en widgetstatussen

Datum: 26 november 2026. Basis: uitsluitend `HomeFlux-EMS-v1.5.13-widgetcache(1).zip` uit deze opdracht. Runtime van de uitgevoerde tests: Node.js **22.23.5**.

## Resultaat en afbakening

HVAC-feedback krijgt voorrang op het laatst uitgestuurde aan/uit-commando. Een nog niet bevestigde uitschakeling houdt een conservatieve fysieke vermogensreservering vast. Niet-bevestigde HVAC-aan/uit-commando’s kunnen begrensd worden herhaald via de bestaande evaluatie en publicatie. De centrale widgetcache blijft gedeeld en vraaggestuurd.

Visual Look toont de werkelijke modus, permanente en automatische sturing, PV-werking, wachten, bereikte temperatuur en afwijkende commandostatus. De bestaande detailpanelen bevatten de klassieke uitleg, planning en beslissingsreden plus beschikbare meet- en opdrachtwaarden. EV-laden wordt niet langer afgeleid van enkel laadrecht of gevraagde stroom.

**Latere expliciete instructie van de gebruiker: geen wijzigingen aan de EV-regelkring.** Daarom zijn EV-commando’s, EV-herhalingen, EV-feedbackverwerking, stroomregeling, planning, verdeling en EV-beveiligingen ongewijzigd. De oorspronkelijk gevraagde eventuele EV-enginecorrecties zijn niet uitgevoerd. Er is geen nieuwe EV-commandobevestigingsengine toegevoegd. Een widgetaccent bij EV betekent een waarneembaar verschil tussen laadrecht/opdracht en bestaande meetinformatie, geen nieuw protocol met de laadpaal.

Bronvergelijking tegen de meegestuurde 1.5.13 bevestigt: **175 EV-methodes en alle 12 `ev-*`/`ev.*`-modules bytegelijk**. De HVAC-specifieke tak van de gedeelde Phase Guard-helper is wel gecorrigeerd voor een nog niet bevestigde HVAC-stop. De EV-takken in die helper zijn ongewijzigd.

## Gereproduceerde fouten

Dezelfde zes tests zijn eerst op de ongewijzigde 1.5.13-code uitgevoerd en daarna op 1.5.14:

| Scenario | 1.5.13 | 1.5.14 |
| --- | --- | --- |
| HVAC meldt verwarmen, laatst verzonden Uit | Visual Look toont Uit | Toont verwarmen |
| HVAC meldt Uit, laatst verzonden verwarmen | Visual Look toont verwarmen | Toont Uit |
| EV heeft laadrecht en stroomopdracht, gemeten stroom nul | Visual Look toont laden | Toont wachten/gepland |
| EV laadt aantoonbaar terwijl laadrecht ingetrokken is | Visual Look toont gepland | Blijft laden tonen; afwijking herkenbaar |
| HVAC heeft nog geldige Aan-feedback van vóór het Uit-commando | Reservering valt onmiddellijk weg | Reservering blijft aanwezig |
| HVAC blijft identieke, verse Aan-feedback geven na Uit | Geen tweede Uit-commando | Begrensde herhaling na wachttijd |

De reproducties gebruiken de echte broncode en bestaande Homey-testharnesses, met gesimuleerd Flow-transport en gesimuleerde feedback. Het zijn geen fysieke metingen op een Homey.

## HVAC: gewenste, uitgestuurde en bevestigde toestand

`lastPublishedHvacPower`, `lastPublishedPower`, `managedPowerOn` en `u.powerOff` blijven bestaande opdracht-/eigenaarschapsinformatie. Zij zijn op zichzelf geen fysieke bevestiging. De correctie gebruikt een aparte RAM-projectie waar fysieke toestand relevant is, zonder de strategie- en latchbetekenis van bestaande velden te wijzigen.

| Laag | Bron en betekenis |
| --- | --- |
| Gewenst | Actuele berekende `powerCommand`, setpoint, regelrichting en bestaande beslissingsreden |
| Verzonden | Bestaande `lastPublished…`-ontvangstbewijzen van succesvolle Flow-publicatie |
| Ontvangen | Bestaande `state`, `seen` en `updatedAt` van de HVAC-Flow-ingangen |
| Bevestigd | Geldige, passende modusfeedback op of na de aanvraag; aparte RAM-status |
| Openstaand | RAM-ticket per zone met gewenste aan/uit-stand, aanvraagtijd, laatste poging en aantal herhalingen |
| Fysiek | Verse gerapporteerde modus; bij een onzekere stop conservatief de eerder waargenomen Aan-toestand |

Er zijn maximaal tien HVAC-tickets, geen historiearrays, extra timers of permanente listeners. Feedbackontvangst kijkt alleen naar een eventueel bestaand ticket. Identieke opnieuw ontvangen modusfeedback kan een aanvraag bevestigen zonder een nieuwe EMS-berekening of widgetcache-invalidatie te veroorzaken.

De statusvelden `actualMode`, `actualPowerOn`, `modeFeedbackFresh`, `desiredPowerOn`, `powerCommandPending`, `powerCommandConfirmed`, `powerCommandRetries`, `powerCommandExhausted` en `powerCommandAt` maken de situatie controleerbaar. De oorspronkelijke uitgestuurde velden blijven beschikbaar.

### Herhaling en bevoegdheid

Een herhaling vereist nog steeds een actuele geldige HVAC-beslissing, toegestane aan/uit-sturing, ingeschakelde module en automatische sturing, dezelfde configuratierevisie en geldige tegengestelde feedback die ná de vorige poging is ontvangen.

- Maximaal **drie herhalingen**, naast de eerste publicatie.
- Wachttijd: het maximum van 60 seconden en het bestaande HVAC-regelinterval plus 10 seconden. Bij een interval van vijf minuten is dit **310 seconden**.
- Geldigheidsvenster: het maximum van 30 minuten en vier van die wachttijden. Een langere ingestelde regelperiode blijft dus gerespecteerd.
- Geen afzonderlijke herhaaltimer: de bestaande HVAC-cyclus moet opnieuw aan de beurt komen. In de praktijk kan het commando daardoor later dan de minimale wachttijd verschijnen.
- Een nieuw tegengesteld commando vervangt het oude ticket. Een configuratiewijziging verhindert herhaling van de eerdere configuratie. Bij bevestiging stopt herhaling.
- Bestaande injectie-, tarief-, prioriteits-, guard-, machtigings- en publicatiecontroles blijven actief.
- Reeds bestaande comfort- en KeepOn-stoplatches mogen hun Uit-doel vasthouden terwijl de actuele temperatuur-/latchvoorwaarde nog geldt. Een oude guard-reductie wordt niet meegenomen nadat de guardbeslissing is verdwenen.
- De bestaande Aan-herstart uit verse Uit-feedback is in dezelfde begrenzing opgenomen. De RAM-tijd van de laatste poging voorkomt dat dezelfde oude Uit-feedback opnieuw een prioriteitsstart verbruikt.
- Herhaaltellers en herhaaltimestamps worden niet opgeslagen in settings. De bestaande persistente `outputAt` wordt niet opnieuw geschreven wegens uitsluitend een herhaling.

Dit is geen algemene retrystrategie voor setpoints, modi, ventilatoren of EV’s. Die bestaande opdrachtpaden zijn behouden; bestaande gemelde setpoint-/moduswaarden blijven afzonderlijk zichtbaar.

### Ontbrekende, oude en onbereikbare feedback

Modusfeedback is voor deze fysieke projectie vers als haar interne ontvangsttijd niet in de toekomst ligt en maximaal vijf minuten oud is. Voor het bevestigen van een nieuw commando moet de feedback ook op of na de aanvraagtijd liggen; een retry vereist feedback van na de laatste poging.

Zonder feedback blijft de bestaande opdrachtgebaseerde fallback beschikbaar. Ontbrekende feedback wordt niet automatisch Uit. Een eerder waargenomen actieve HVAC met een onbevestigde Uit-opdracht behoudt conservatief zijn reservering, ook wanneer die feedback daarna oud wordt. Oude feedback veroorzaakt geen nieuwe retry. Na uitputting wordt niet eindeloos doorgestuurd; de onzekere toestand blijft zichtbaar.

**Belangrijke grens:** de bestaande HVAC-Flow-kaarten bevatten geen oorspronkelijke meettijd of berichtvolgnummer. Een oud toestelbericht dat pas later als nieuwe Flow-melding aankomt, is daarom niet betrouwbaar te onderscheiden van een verse meting. De tests met oude/omgekeerde tijden injecteren interne tijdstempels; zij bewijzen geen detectie van willekeurig vertraagde bronberichten zonder zo’n tijdstempel. Hiervoor is geen nieuw Flow-protocol of persistente instelling toegevoegd.

## Impact op bestaande HVAC-functionaliteit

| Onderdeel | Bevinding en gerichte verwerking |
| --- | --- |
| Gezamenlijk HVAC-vermogensbudget | De oorspronkelijke te vroege vrijgave is gereproduceerd. Verse fysieke Aan-feedback en een openstaande stop behouden de reservering. |
| P1 / netruimte | Geen nominaal HVAC-vermogen toegevoegd aan P1. Bestaande fysieke-bronreserveringen en `additional`-berekening blijven bestaan; dit voorkomt dubbeltelling van lopend verbruik. |
| Gedeeld vermogen | De bestaande bronroot en maximumreservering blijven gelden: een gedeelde bron telt eenmaal, ook als meerdere zones hun stop niet bevestigen. |
| Prioriteiten | Een openstaande fysieke stop kan niet als een voltooide uitschakeling doorgaan. Een oude Uit-feedback kan na een Aan-herhaling niet opnieuw ten onrechte een startslot innemen. |
| Automatisch leren | Een nieuwe vermogensmeting wordt niet gestart zolang een bekende fysieke HVAC-stop nog onbevestigd is. Een retry zelf start geen nieuwe leermeting. Bestaande onderbrekings- en gedeelde-broncontroles blijven actief. |
| Peak Guard | De bestaande reductiebeslissing blijft leidend. Zij kan opnieuw Uit vragen wanneer verse feedback aangeeft dat de oorspronkelijke stop niet is uitgevoerd. |
| Phase Guard / batterij-assistentie | Alleen de HVAC-tak is aangevuld: een nog actieve HVAC met verzonden Uit kan nog een lopende flexibele reductie zijn. De guard mag die reductie niet als al uitgevoerd behandelen. |
| EV / batterijverdeling | Geen EV-verdeler, EV-budget, EV-commando of EV-regelkring aangepast. Correcte HVAC-reserveringen kunnen uiteraard beïnvloeden of een volgende HVAC binnen zijn eigen budget mag starten. |
| WAF | Geen WAF-enginewijziging. Bestaande WAF-status en verklaringen blijven beschikbaar; een afzonderlijke EV-WAF-beperkingsvlag wordt alleen getoond als de bestaande status die werkelijk levert. |

Bestaande minimumregelintervallen, comfortcycli, temperatuurhysteresis, periodieke opwarming, injectieregels en energieplanning zijn niet vervangen. Bijkomende potentiële EV-engineproblemen zijn vanwege de latere afbakening niet automatisch gerepareerd.

## Widgetinformatie en presentatie

### HVAC

De standaardkaart blijft in het bestaande raster met twee kaarten naast elkaar. Zij toont naam, ruimte- en doeltemperatuur, fysieke modus en kleine gelijktijdige markeringen:

- `↻` permanente sturing;
- `⏸` automatische sturing uit;
- `☀` volledige PV-werking volgens de bestaande energiebron- en vraagvoorwaarden;
- `◷` wachten;
- `✓` temperatuurdoel bereikt;
- `…` nog niet bevestigde aan/uit-opdracht, met een gestreept kaartaccent.

Groen vereist `energySource === 'pv'`, een ingeschakelde HVAC, werkelijke warmte-/koelvraag, actieve automatische sturing, geen wachtstatus, een gepubliceerd doel en geen nog onbevestigde poweropdracht. Alleen PV-productie volstaat dus niet. Verwarmen gebruikt oranje, koelen blauw; andere modi en Uit krijgen hun eigen neutrale weergave. De hoofding telt ingeschakelde modi, inclusief auto, fan en dry. Dit is geen meting van het daadwerkelijk draaien van een compressor.

Het detailpaneel bevat de klassieke `hvacState()` en de volledige bestaande reden, plus werkelijke modus, aan/uit, ruimte/doel, bevestiging van het doel, bereikt doel, gemeld en verzonden setpoint, buitenwaarde, permanente/automatische sturing, energiebron, tarief, vraag/wachten, verzonden modus en aan/uit, gewenste aan/uit, feedbackbeschikbaarheid en beschikbare ventilatorwaarden.

### EV — uitsluitend presentatie

Actief laden vereist de reeds bestaande meetinformatie: voor current/hybrid verse positieve stroomfeedback boven 0,5 A, voor mode-regeling het bestaande positieve, door HomeFlux uit P1 afgeleide laadvermogen. Toestemming of een positieve opdracht volstaat niet. Een nog ladende EV blijft als ladend zichtbaar na intrekken van laadrecht. Gevraagd en gerapporteerd vermogen/stroom worden apart getoond.

Groen vereist werkelijke laadactiviteit met bestaande bron `pv`. PV plus tarief krijgt een gecombineerd accent, netladen blauw. Een guard-beperking kan tegelijk met de energiebron zichtbaar blijven. Een gedetecteerde afwijking krijgt een gestreept accent; geforceerd laden een klein bliksemsymbool. Voltooide en niet verbonden toestanden blijven afzonderlijk.

De details hergebruiken letterlijk de vertaalde klassieke helpers `evState()`, `evSessionText()`, `evPlanningTargetText()`, `evNextDecisionText()` en `evBatteryCoordinationText()`, inclusief tariefwachten, garanties, deadlines, hervatwachttijd, doelhaalbaarheid, EV-/thuisbatterijcoördinatie en bestaande beslissingsredenen. Aanvullend worden bestaande laadrecht-, modus-, stroom-, vermogens-, SOC-, bron- en guardvelden getoond. Niet beschikbare waarden blijven `—`; er worden geen fictieve elektrische fasen, spanningen, laadvensters of WAF-vlaggen gemaakt. Mode-vermogen heet expliciet **afgeleid vermogen (P1)**, niet een directe laadpaalmeting.

De bestaande EV-stuurkring blijft ook zonder geopende widgets exact dezelfde code uitvoeren. Dit werk bewijst of repareert geen ontbrekende EV-stopretry; daarvoor is uitdrukkelijk geen toestemming meer binnen deze opdracht.

### Compactheid en details

De oorspronkelijke basisregels voor `.ev-grid`, `.ev-card`, `.hvac-grid` en `.hvac-unit` zijn tekstueel gelijk gebleven. Er zijn geen extra vaste rijen aan de standaardkaarten toegevoegd. Details staan in de bestaande, standaard verborgen panelen en openen lokaal, zonder fetch, settings-read of serverberekening. De taal wordt via bestaande hostvertalingen doorgegeven. Lange namen en tekst worden veilig ge-escaped en afgekapt of in details afgebroken.

De DOM-validatie bewijst behoud van kaartnodes, selectie en verborgen standaarddetails; zij is geen bewijs van pixelhoogtes op mobiele Homey-webviews. Zie de grenzen bij validatie.

## Centrale en lokale caches

De centrale statuscache blijft één gedeelde WeakMap per app met een reguliere TTL van **10 seconden**. De EMS gebruikt deze cache nergens als stuurbron.

Op een widgetaanvraag wordt een kleine primitieve statusvingerafdruk gelezen: HVAC-modus, feedbackbeschikbaarheid, openstaande/afgewerkte opdracht, energiebron, wachten, regelstatus, doel en doelbevestiging; voor EV verbinding, daadwerkelijke activiteit, bron, laadrecht, modus, bestaande guard-/sessiestatus en zichtbare laadbeslissing. Alleen een betekenisvolle wijziging doorbreekt de TTL. Er wordt bij feedbackontvangst geen volledige widgetstatus berekend.

Temperatuur-, stroom- en SOC-meetwaarden en reguliere feedbacktimestamps zijn geen cachekey. Een grensovergang zoals doel bereikt, laden werkelijk gestart/gestopt of te hoge stroom tegenover de opdracht is wel een statuswijziging. Louter numerieke W/A/kWh/%/temperatuur/tijdwaarden in een gelijksoortige reden vernieuwen via de gewone TTL; andere tekstuele redenen, waaronder andere toestelidentiteiten, blijven wel betekenisvol.

De bestaande EV-presentatierevisie en instellingenrevisie blijven bestaan. Er is geen tweede servercache, geen nieuwe presentatie-listener en geen achtergrondpresentatietaak. Gelijktijdige aanvragen delen dezelfde synchrone bouw en immutable kopie.

`hvacDisplayKey()` en `evDisplayKey()` bevatten de werkelijk getoonde modi, badges, bronkleur, beperkingen, bevestiging en taal. Detailregels tellen pas mee wanneer dat detail geopend is. Numerieke wijzigingen in gesloten details veroorzaken daardoor geen volledige kaartherbouw. De selectie blijft bij statusupdates behouden; gewijzigde status vernieuwt de kaart zonder een nieuw detailverzoek.

## CPU, RAM en schaalbaarheid

De volgende cijfers zijn **Node-hostsimulaties**, geen Homey-CPU-percentages. Voor elke combinatie zijn drie afzonderlijke processen per versie gemeten; de tabel toont medianen. Iedere replay bevat 120 reguliere cacheperiodes (20 minuten virtuele tijd), vier HVAC’s, vier EV’s en dezelfde telemetrie. Meerdere clients gebruiken gemengde klassieke/Visual-aanvragen. GC is vóór en na de meetfase expliciet aangeroepen.

| Widgets | Aanvragen | Centrale builds oud / nieuw | getSettings oud / nieuw | Cachehits / misses nieuw | CPU-ms oud / nieuw | Retained heap-delta bytes oud / nieuw |
| --- | --- | --- | --- | --- | --- | --- |
| 0 | 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0.279 / 0.254 | -23688 / -23656 |
| 1 | 120 | 120 / 120 | 359 / 359 | 0 / 120 | 483.019 / 552.098 | 1155776 / 1207368 |
| 3 | 360 | 120 / 120 | 359 / 359 | 240 / 120 | 473.408 / 589.657 | 1170920 / 1247888 |
| 10 | 1200 | 120 / 120 | 359 / 359 | 1080 / 120 | 534.999 / 612.739 | 1182864 / 1312128 |

Alle replays: **nul extra HVAC-/EV-commando’s en nul extra timers**. Bij nul widgets zijn er nul centrale builds en nul presentatie-settingsreads. CPU-tijd voor de volledige 20-minutenreplay varieert tussen processen; de extra kleine statusprojectie is niet kosteloos. De benchmark rechtvaardigt dus geen claim dat ieder CPU-getal gelijk of lager is. Het aantal centrale statusberekeningen en settingsreads blijft wel onafhankelijk van 1, 3 of 10 widgets.

De heapcijfers bevatten lazy initialisatie, de gedeelde snapshot en runtime/JIT-variatie. Zij zijn geen directe omvangmeting van een HVAC-ticket en geen fysiek Homey-RAM-profiel. De nieuwe tickets zijn structureel begrensd tot tien zones. De volledige ruwe samples en RSS-delta’s staan in `validation/release-1.5.14/performance-1.5.14.json`.

## Uitgevoerde validatie

De finale volledige regressieronde op Node.js 22.23.5 is afgerond: **255/255 testsuites geslaagd, nul fouten en nul time-outs**. Alle bestaande suites zijn meegenomen. Zie `validation/release-1.5.14/release-suite-1.5.14.log`.

| Onderdeel | Uitgevoerd bewijs |
| --- | --- |
| Oorspronkelijke fouten | Zes dezelfde regressies: eerst zes fouten op 1.5.13, vervolgens zes geslaagd op 1.5.14 |
| HVAC-commandobevestiging | Twaalf groepen: correct Uit, genegeerd Uit, genegeerd Aan, bevestiging, vertraging, oude tijden, identieke feedback, stale/onbereikbaar, feedbackloos, nieuwe beslissing, bevoegdheid, vier zones, gedeeld budget, leren en RAM-only retrygegevens |
| HVAC-budget | De bestaande 26 budgetscenario’s zijn behouden en geslaagd, inclusief oude Uit-feedback die geen herhaalde Aan-publicatie of verloren prioriteitsstart mag veroorzaken |
| EV-isolatie | 175 EV-methodes en 12 EV-modules bytegelijk met meegestuurde 1.5.13; bestaande EV-, Peak-, Phase-, WAF-, batterij- en sessieregressies in de volledige ronde |
| Presentatie / caches | Acht gerichte groepen, vijf talen, telemetry-TTL, betekenisvolle overgangen, tien gelijktijdige aanvragen, geen settings-read op hits |
| Live DOM | 30 configuraties: vijf talen × twee thema’s × drie schaalinstellingen; vier HVAC’s en vier EV’s, lange namen, selectiebehoud, verborgen details, escaping en nul API-aanvragen bij detailgebruik |
| Bestaande renderer | Diff-/nodebehoud, prijs-/statuscache, coalescing, planning, WAF en de bestaande 60-seconden berekeningsgating gecontroleerd |
| Release / compatibiliteit | 1.5.14 in beide manifests, package en lock; overige manifestinhoud gelijk; vijf niet-lege release notes; bestaande Flow-kaarten en instellingen behouden |
| Syntaxis | Bestaande brede JS/inline-script/JSON-check plus een laatste syntaxcheck van alle gewijzigde runtimebestanden en beide widgetscripts |

De originele zes reproductieresultaten, de gerichte testlogs, bronvergelijking, benchmark en finale volledige log zitten in de ZIP. Historische test- en documentatiebestanden zijn behouden; zij hebben hun oorspronkelijke versienummers.

### Niet fysiek of pixelmatig gevalideerd

- Geen installatie op een fysieke Homey Pro, HVAC of EV-laadpaal. Werkelijke apparaatvertraging, Flow-afhandeling bij verbindingsverlies en CPU/RAM bij 0/1/3/10 echte dashboardwidgets moeten daar nog worden gemeten.
- De lokale Chromium-launcher bleek geen werkende browserbinary te bevatten; de vervangende browserdownload werd met HTTP 403 geweigerd. Daarom zijn geen echte screenshots of gemeten mobiele pixelhoogtes als geslaagd gerapporteerd. Er is wel volledige DOM-/eventvalidatie in 30 configuraties en een tekstuele vergelijking van de ongewijzigde standaardgeometrie.
- Responsive breakpoints, transparantie en autoscaling zijn behouden en via de DOM-configuratiepaden uitgeoefend. Visuele overlap, contrast op ieder toestel, werkelijke animatieflikkering en pixelverschuivingen blijven praktische controlepunten.
- HVAC-modus `heat`/`cool` betekent de gemelde bedrijfsmodus. Zonder aparte HVAC-vermogenssensor is daadwerkelijk compressorbedrijf niet rechtstreeks bewijsbaar.
- Een EV in mode-regeling gebruikt de bestaande P1-toerekening. Eventuele beperkingen daarin zijn niet aangepast. Een EV zonder bruikbare feedback wordt niet louter wegens laadrecht als werkelijk ladend gepresenteerd.

## Gewijzigde bestanden en functies

| Bestand | Wijziging |
| --- | --- |
| `lib/hvac-feedback.js` (nieuw) | Verse fysieke projectie, ontvangstbevestiging, RAM-tickets en begrensde retryvoorwaarden |
| `app.js` | Bestaande HVAC-modus-ingangen bevestigen tickets; HVAC-powerpublicaties registreren aanvragen; HVAC-actiefstatus en publieke HVAC-status gebruiken de fysieke projectie |
| `lib/hvac-permanent.js` | Hergebruik bestaande Aan-herstart, Uit-retry in dezelfde publicatieketen, RAM-laatste poging bij beoordeling van Uit-feedback, geen nieuwe leermeting tijdens onzekere stop of wegens uitsluitend retry |
| `lib/hvac-coordination.js` | Fysiek nog actieve bronnen blijven gereserveerd; gedeelde roots, P1-berekening en bestaande strategie blijven behouden |
| `lib/phase-guard.js` | Uitsluitend bestaande HVAC-tak: een nog niet bevestigde HVAC-reductie blijft herkenbaar |
| `lib/widget-device-status.js` (nieuw) | Alleen-lezen HVAC-/EV-presentatiemodel en lichte statusfingerprint bij widgetaanvragen |
| `widgets/status/api.js` | Presentatiemodel in de bestaande gedeelde snapshot en betekenisvolle cache-invalidatie |
| `widgets/status/public/index.html` | Klassieke echte laadstatus, HVAC-feedbackprioriteit en gedeelde vertaalde detailteksten |
| `widgets/status/public/visual.html` | Feedbackprioriteit, PV-/modus-/bevestigingsaccenten, compacte gelijktijdige badges, bestaande lokale details en volledige renderkeys |
| `locales/{nl,en,de,fr,es}.json` | Detail- en bevestigingsteksten |
| `app.json`, `.homeycompose/app.json`, `package.json`, `package-lock.json` | Versie 1.5.14; overige manifestinhoud en dependencies behouden |
| `.homeychangelog.json`, `README.md` | Relevante release notes in vijf talen; korte toelichting detailkaarten; slogan ongewijzigd; release notes onderaan |
| `test/*1.5.14*`, `validation/release-1.5.14/*` | Reproduceerbare gerichte regressies, EV-bronisolatie en meet-/validatieresultaten |

Er zijn geen nieuwe persistente instellingen, permanente listeners, timers, achtergronddiensten of afzonderlijke pollinglussen toegevoegd. Athom-websiteteksten en deprecated Flow-kaarten zijn behouden.

## Aanbevolen praktijkcontrole van deze build

Installeer de ZIP met Node.js 22 als lokale CLI-runtime en controleer een HVAC met modusfeedback: laat één Uit-opdracht bewust niet uitvoeren, blijf Aan-feedback melden, controleer het openstaande accent en de individuele reservering, wacht het ingestelde HVAC-interval plus 10 seconden af, laat de herhaalde opdracht uitvoeren en bevestig daarna Uit. Controleer dat nieuwe pogingen stoppen. Herhaal met automatische sturing uit en met ontbrekende feedback. Controleer vervolgens dezelfde kaarten in beide widgets en de fysieke Homey-CPU bij 0/1/3/10 geopende widgets.

Voor EV volstaat binnen deze wijziging de weergavecontrole: laadrecht met nul gemeten laadactiviteit, werkelijk laden met ingetrokken laadrecht, PV met Phase Guard, gepland/afgekoppeld/voltooid en de reeds bestaande mode-/stroommetingen. De EV-regelkring is niet gewijzigd.
