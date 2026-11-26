# HomeFlux EMS 1.5.13 — technisch verslag

Datum: 26 november 2026. Basis: de volledige definitieve HomeFlux EMS 1.5.12-broncode. De eerdere permanente SOC-bewaking, foutmeldingen in beide widgets en het hoge contrast uit 1.5.12 blijven behouden.

## Validatie afgerond

De volledige Node.js 22-testronde is afgerond: **249/249 suites geslaagd, nul fouten**. De twintig historische testafwijkingen uit de eerste oplevering zijn opgelost in tests of documentatie. Deze twintig bijgewerkte tests slagen ook op een aparte kopie van de ongewijzigde 1.5.12-appcode, met die versie haar eigen release notes. De eerder geleverde HVAC-/EV-/EMS-appcode van 1.5.13 is hierbij bytegelijk gebleven. Het versienummer blijft 1.5.13.

## Resultaat en gebruik

Bij het gezamenlijke HVAC-vermogensbudget, vóór de individuele HVAC-keuze, staat nu **“HVAC-vermogens niet automatisch aanleren, ik ken het nominale vermogen.”** De optie staat standaard uit. Ingeschakeld verschijnt de gevraagde toelichting. Onder **Aanvullend en geavanceerd** van elk toestel verschijnen de nominale elektrische opnamevermogens voor verwarmen en koelen. Thermisch vermogen hoort hier niet thuis.

Opslaan schakelt uitsluitend HVAC-leermetingen uit. Lopende HVAC-observaties en aanvragen worden gestopt. Een actieve handmatige proefstap behoudt zijn herstelopdracht en wordt via de bestaande rechten, grenzen en publicatieketen teruggezet. Eerder aangeleerde vermogens en bewijsmetingen blijven bewaard. De knoppen Nu leren en Opnieuw beoordelen worden gedeactiveerd; de backend weigert die aanvragen eveneens. Na uitschakelen van de optie gebruikt HomeFlux de bewaarde leerwaarden weer en kan het leren hervatten.

Vermogen moet een geheel getal van 1 tot 20000 W zijn. Niet-lege ongeldige invoer verhindert opslaan. Lege velden mogen als onvolledige configuratie worden opgeslagen en worden duidelijk gemeld. De betreffende richting krijgt geen 0-W-aanname: nieuwe vermogensverhogingen worden geblokkeerd met een concrete reden. Voor reeds actieve onvolledig geconfigureerde bronnen reserveert de administratie conservatief het maximale bronvermogen met de bestaande marge. Een geldige verwarmingswaarde blijft bruikbaar wanneer alleen de koelconfiguratie ontbreekt.

Een gedeelde unit gebruikt het vermogen van haar hoofdbron. Eigen nominale velden van een gedeelde unit worden niet als extra bron opgeteld. De bestaande 20% vermogensmarge blijft gelden.

## Oorzaken van uitblijvende leermetingen

Er is geen installatie-log met meerdere dagen telemetrie beschikbaar. De oorzaken hieronder zijn in de broncode vastgesteld en met gesimuleerde inputs gereproduceerd; ze zijn geen claim over één specifieke fysieke meetdag.

1. Directe tarief- en PV-sturing sloten automatische HVAC-metingen expliciet uit. Ook de vlag die parallelle publicaties markeert, kon een geschikte individuele start uitsluiten.
2. Een hoofdunit met gekoppelde gedeelde units werd voor metingen uitgesloten. Een gedeelde kindunit hoort geen eigen bron te meten, maar die uitsluiting gold ook voor de bron zelf.
3. Het meetvenster vereiste minstens vijf minuten en was gekoppeld aan het regelinterval. Een lange regelinstelling maakte ook de meting lang. De referentie moest twee minuten bestrijken; de eerste minuut na de start werd niet gebruikt.
4. Drie onafhankelijke geldige starts waren vereist voordat een meetwaarde voor de planning beschikbaar kwam. Een geslaagde eerste meting leverde alleen een niet gebruikte voorlopige waarde op.
5. De generieke melding over een geschikt stuurmoment liet onvoldoende zien of de blokkade een referentie, input, andere verbruiker of ontbrekende afzonderlijke start betrof.
6. Wijzigingen van een tweede unit konden een bronmeting ongeldig maken, ook wanneer beide units dezelfde warmtebron deelden.

## Meetvoorwaarden: oud en nieuw

| Onderdeel | 1.5.12 | 1.5.13 |
| --- | --- | --- |
| Directe tarief- of PV-sturing | Automatisch leren uitgesloten | Afzonderlijk meetbare start toegestaan |
| Gedeelde bron | Ook de hoofdbron uitgesloten | Hoofdbron meet; gekoppelde units meten niet apart |
| Start van gedeelde tweede unit | Kon meting annuleren | Geen leerblokkade of reset wegens dezelfde bron |
| Referentie | Minstens 9 punten én 2 minuten | Minstens 4 punten over 30 seconden; verse laatste ontvangst |
| Meetvenster | Regelinterval, minimaal 5 minuten | Eigen venster van 2–5 minuten; vroeg afronden bij betrouwbare data na 2 minuten |
| Compressorstart overslaan | Eerste 60 seconden | Eerste 30 seconden |
| Geldige observatie | Minstens 8 punten, spreiding over 2 minuten | Minstens 6 punten, spreiding over 60 seconden |
| Eerste goede start | Voorlopige waarde nog niet gebruikt | Veilige voorlopige schatting gebruikt met de bestaande vermogensmarge |
| Verdere zekerheid | Drie onafhankelijke starts | Eerste schatting wordt verfijnd; drie consistente starts geven betrouwbare status |
| Bestaande betrouwbare waarde vervangen | Bevestigend bewijs nodig | Blijft beschermd tot drie consistente metingen |
| Vroegtijdige verstoring | Hele meting verloren | Alleen een voldoende lang, schoon deel vóór de eerste verstoring kan meetellen |
| Nieuwe betrouwbare meetkans na langere tijd | Geen automatische verfijning van vertrouwde waarde | Na 24 uur kan een natuurlijke afzonderlijke start opnieuw worden beoordeeld |

De HVAC-regelintervallen, prioriteiten, temperatuurdoelen en veiligheidscommando’s zijn niet gewijzigd. Het kortere meetvenster veroorzaakt geen extra HVAC-commando’s. Een fysieke start telt één keer als bewijs; veel P1-events maken er geen onafhankelijke starts van.

De gedeelde tweede unit is getest via zowel ontvangen modus/setpoint/fan-inputs als de werkelijke `publishFlexibleLoads()`-keten. Zij kan binnen de gewone sturingsrechten en intervallen starten terwijl de bronmeting blijft bestaan. Het budget telt de bron één keer. Werkelijke compressorvariatie moet nog steeds de kwaliteitscontroles doorstaan; het ontbreken van een reset betekent geen automatische goedkeuring van iedere meting.

## Voorwaarden die bewust blijven gelden

- Verse geldige netmeting en PV-correctie; toekomstige, negatieve of te oude relevante inputs zijn geen meetbewijs.
- PV en het bestaande beschikbare batterijvermogen worden per meetpunt gecorrigeerd. Sensorafstemming en correctie-onzekerheid worden nog steeds beoordeeld. Er is geen nieuwe batterijmeting toegevoegd.
- Een geconfigureerde actieve EV met onbekende verbinding of ontbrekende/onbetrouwbare stroomterugmelding blokkeert de HVAC-meting. Een aangesloten EV met verse nulstroom kan blijven staan. Een uitgeschakelde EV-slot blokkeert alleen de HVAC-leerder niet meer; EV-eigen meetvoorwaarden blijven identiek.
- Actieve boiler zonder afzonderlijke betrouwbare vermogensmeting blijft uitgesloten. Bestaande EV- en boilerpublicaties kunnen een HVAC-meting om dezelfde veiligheidsreden beëindigen. Hun publicatiegedrag is niet aangepast.
- Andere onafhankelijke HVAC-wijzigingen maken toerekening onbetrouwbaar. Een reeds stabiel draaiende andere bron mag in de referentie zitten.
- Ruisvloer, mediaan/MAD, correctiefouten, drift en maximaal 20000 W blijven begrenzen wat geaccepteerd wordt. Minstens 65% van de verwachte punten en 70% na robuuste filtering blijven vereist; de onzekerheidsgrens blijft 25%.
- Een extra setpointstap terwijl dezelfde bron al warmte of koeling vraagt, wordt niet als het volledige bronvermogen geleerd. Dit geldt ook als een andere gedeelde zone al vraag had vóór de bronstart.
- Nu leren wacht op een veilige afzonderlijke start met referentie. De knop forceert geen kunstmatige uitschakeling van een al draaiende installatie om een meetverschil te creëren.

Bij een bruikbare deelmeting blijven de eerste verstoringstijd en de voorafgaande punten vaststaan. Latere events kunnen de grens niet opschuiven en verbruik van na de verstoring alsnog toevoegen. De eerste bruikbare schatting kan dus relatief snel volgen, maar er blijft een geschikte fysieke start nodig. Twee minuten na appstart is geen gegarandeerde deadline.

De diagnostiek meldt onder meer ontbrekende verse net- of PV-input, onvoldoende referentie, onzekere EV-activiteit, boileractiviteit, een andere meting, ontbrekende modus/ruimtetemperatuur, gedeelde bron en het wachten op een afzonderlijke start. In handmatige modus toont zij het gebruikte nominale vermogen of de ontbrekende richting.

## Opslag, compatibiliteit en EV-isolatie

Er is één nieuwe gegroepeerde ManagerSettings-key: `hvacPowerConfig` met `version`, `manual` en tien `units` met `heatW`/`coolW`. Er zijn geen afzonderlijke persistente keys per toestel of parameter toegevoegd. De key wordt alleen gelezen bij starten en via de bestaande settings-change-handler. Daarna wordt de RAM-configuratie gebruikt. Zonder opgeslagen key is de optie uit; er is geen migratie of automatische default-write. De bestaande settings-cache en DEFAULTS zijn niet uitgebreid.

Aangeleerde HVAC-waarden blijven in het bestaande `_hvacPermanent`-object. Voorlopige schattingen houden daar hun interne bewijsstatus bij. Handmatige invoer overschrijft deze leerwaarden niet. Een herstart herstelt de nominale configuratie; oude meetbuffers worden niet als nieuwe fysieke meting beschouwd.

De gedeelde P1/PV-input en EV-meetmodule worden nergens uitgeschakeld. De HVAC-leerder kan bestaande input en, uitsluitend zonder batterijen, bestaande EV-huisreferenties lezen. Hij verandert EV-historiek, EV-meetvergrendelingen of EV-stabiliteitsvoorwaarden niet. Alle **177 EV-methoden en 12 EV-modules** zijn exact gelijk aan de basisversie. Mode- en Current-traces met handmatige HVAC-invoer aan/uit geven gelijke referenties, locks en vermogensmetingen, ook met vier geregelde batterijen.

Batterijregelaar, Peak/Phase Guard, PV-planning, HVAC-periodiek gedrag, EV-modules, API-routes en beide widgets zijn bytegelijk aan de basis, behalve de expliciet beschreven HVAC-invoegpunten in `app.js` en de drie HVAC-modules. De contraststylesheet is bytegelijk; nieuwe velden gebruiken dezelfde bestaande formulieren en contrastregels. Alle nieuwe UI-teksten, fouten, uitleg en diagnostiek zijn beschikbaar in NL/EN/DE/FR/ES.

## Gewijzigde bestanden

| Bestanden | Functies / aanpassing |
| --- | --- |
| `app.js` | HVAC-configuratie laden, bestaande settings-handler, `setSetting()`, `getSettingsSnapshot()` |
| `lib/hvac-power-config.js` (nieuw) | Groeperen, valideren, RAM-opslag, bronkoppeling, HVAC-only annuleren |
| `lib/hvac-learning.js` | `eligible`, `needsLearning`, `prepare/sample/baseline`, `command/inputChanged`, `estimate/accept`, concrete wachtredenen en bronherkenning |
| `lib/hvac-permanent.js` | `canBegin/begin`, `observe/slowTick/finish`, `status/recheck/beforePublish`; veilige deelmeting en manuele blokkade |
| `lib/hvac-coordination.js` | `trusted/estimate/admission`, `manualRequest/manualTarget`; nominale vermogens en uitzondering van leerblokkade voor dezelfde bron |
| `settings/index.html` | Globale optie, lezen/laden/opslaan van één configuratie, validatie en leeruitleg |
| `settings/hvac-power.js` (nieuw) | Conditionele nominale invoer, uitleg, ontbrekende configuratie en leerknoppen |
| `settings/hvac-settings.js` | Nominale groep onder Aanvullend en geavanceerd; leeruitleg |
| `settings/translations/nl.json`, `en.json`, `de.json`, `fr.json`, `es.json` | Alle nieuwe teksten en templates |
| `app.json`, `.homeycompose/app.json`, `package.json`, `package-lock.json` | Uitsluitend versie 1.5.13; dependencies en Node-eis onveranderd |
| `.homeychangelog.json` | Release notes in vijf talen |
| `test/hvac-power-1.5.13.test.js`, `test/hvac-power-ui-1.5.13.test.js`, `test/hvac-ev-isolation-1.5.13.test.js`, `test/hvac-performance-1.5.13.cjs` (nieuw) | Gerichte regressies en CPU/geheugenvergelijking |
| `test/hvac-coordination-1.2.15.test.js`, `test/hvac-permanent-1.2.7.test.js`, `test/hvac-learning-1.2.38.test.js` | Bestaande tests aangepast aan expliciet gewijzigde meetvoorwaarden; behoud betrouwbare bestaande waarde gecontroleerd |
| `test/battery-power-1.2.2.test.js`, `test/hvac-ui-1.2.7.test.js`, `test/hvac-settings-1.2.34.test.js`, `test/hvac-settings-1.2.35.test.js` | Isolatie-fixtures kennen nieuwe UI-module; bestaande controles behouden |
| `test/helpers/settings-page-1.2.37.cjs` | Bestaande script-URLs met cachequery correct als lokaal bestand laden |
| `docs/HVAC-v1.5.13.md`, `validation/release-1.5.13/*` (nieuw) | Dit verslag en test-/scope-/prestatiebewijs |

## Tests en prestatiecontrole

Uitgevoerd onder **Node.js 22.22.0**. De Homey-validatie op niveau **publish** slaagt. JavaScript-, inline-script- en JSON-controles slagen: 384 JavaScript-bestanden, 5 inline scripts en 363 JSON-bestanden tijdens de volledige controle; de laatste gewijzigde modules/tests zijn daarna opnieuw op syntax gecontroleerd.

| Controle | Uitkomst |
| --- | --- |
| Nieuwe handmatige/shared-HVAC-regressies | 10 scenariogroepen geslaagd |
| Bestaande HVAC-leren-suite | 23 scenariogroepen geslaagd |
| Bestaande HVAC-coördinatie | 29 scenariogroepen geslaagd |
| Bestaande permanente HVAC-regeling | 34 scenariogroepen geslaagd |
| Afzonderlijke HVAC-herhaling | 27/27 suites geslaagd |
| UI | Vijf talen; echte instellingenpagina laden, foutieve invoer, opslaan, heropenen, plaatsing, verborgen velden en knoppen geslaagd |
| Upgrade / restart | Geen configuratieverlies, geen nieuwe key-write bij upgrade, oude leerwaarden behouden, nominale configuratie hervat |
| Omschakelen tijdens meten | Observatie stopt, herstelopdracht bewaard en uitgevoerd, EV-state behouden, automatisch leren hervat na uitschakelen |
| EV-isolatie | Vier referentietraces van 600 s en vier daadwerkelijke Mode/Current-meettraces van 90 s; vier batterijen; aan/uit gelijk |
| Budget | Meerdere onafhankelijke bronnen, gedeelde bron eenmaal, 20% marge, ontbrekende richting geen 0 W |
| Gedeelde tweede HVAC | Ontvangen inputs én echte publicatieketen verstoren geen bronmeting |
| Ruis en interferentie | PV/batterijcorrectie, oude input, EV/boiler, onafhankelijke HVAC, modulation/outliers, deelmeting en bewijsdeduplicatie getest |
| Settings-cache | Echte startup, snelle V8-properties en snapshots behouden |
| Nieuwe polling / backend-timers / device-listeners | Geen; bestaande registraties en aantallen identiek |

De oorspronkelijke 1.5.12-bron met haar toenmalige testbestanden slaagde in **218/246** suites. Na de gerichte HVAC-aanpassingen en testonderhoud slaagt de volledige 1.5.13-bron in **249/249** suites, zonder gerichte overrides of overgeslagen tests. De drie extra suites behandelen de nieuwe HVAC-vermogens, de vijf talen en EV-isolatie. De twintig eerder nog falende historische tests zijn hersteld zoals hieronder beschreven. Zij slagen eveneens in een aparte replay op de ongewijzigde 1.5.12-appcode. Er zijn tijdens deze afronding geen controller-, meet-, widget- of settingswijzigingen aan de al geleverde 1.5.13 toegevoegd.

### CPU en geheugen

Vijf afwisselende vergelijkingen per versie, met de bestaande echte P1-Flow-listener en 15000 gemeten events per modus: samen **300000 P1-events**, exclusief warming-up. Geen settings-reads, settings-writes of nieuwe timers tijdens de gemeten replays.

| Replay | Mediaan CPU 1.5.12 (ms) | Mediaan CPU 1.5.13 (ms) | Retained heap 1.5.12 / 1.5.13 (bytes) |
| --- | ---: | ---: | ---: |
| Automatisch | 437,711 | 444,397 | 218408 / 217064 |
| Zelfde replay met nominale configuratie | 395,823 | 403,033 | 110136 / 104408 |

De CPU-verschillen van ongeveer 1,5–1,8% vallen binnen de spreiding van deze hostmetingen (automatisch: 415–521 versus 426–518 ms; tweede replay: 386–424 versus 388–428 ms). De oude versie negeert de nieuwe configuratie; de tweede rij vergelijkt dezelfde warme replay met de nieuwe handmatige modus. Dit zijn procesmetingen op de testhost, geen gemeten CPU-percentages op een fysieke Homey.

De aanvullende configuratie is ongeveer 0,3 kB als JSON. Referentie en observatie blijven begrensd tot 40 punten, één actieve observatie en vijf bewijsmetingen per richting. Er zijn geen nieuwe permanente processen, polls of device-listeners. De twee extra DOM-listeners bestaan alleen zolang de instellingenpagina geopend is. Er is geen extra periodieke settings-read of volledige EMS-herberekening toegevoegd.

## Herstelde historische testafwijkingen

De eerdere twintig afwijkingen zijn afgerond. Er zijn geen tests verwijderd of overgeslagen. Alle oorspronkelijke functionele controlepunten blijven actief; verouderde releaseverwachtingen en fixtures zijn hersteld. De financieel inhoudelijke tests gebruiken nu dezelfde vaste datum voor boekhouding en systeemtijd, met behoud van hun exacte verwachte bedragen. De EV-audit controleert daarnaast expliciet de bestaande P1-fallback; de EV-meetvoorwaarden zijn ongewijzigd. De volledige EV-audit doorloopt nu alle 21 scenariogroepen.

| Suite | Herstel | Resultaat 1.5.13 / 1.5.12-replay |
| --- | --- | --- |
| `ev-recording-audit-1.2.4.test.js` | Oude verwachting over volledige stop van de siteboekhouding bij ontbrekende PV. De bestaande P1-fallback bewaart afzonderlijk onverdeelde netimport; EV-energie blijft onbekend van bron en zonder verzonnen EV-kosten. Exacte hoeveelheden en overige boekhouding worden gecontroleerd. | Geslaagd / geslaagd |
| `injection-economics-ui-1.3.1.test.js` | README miste de bestaande actuele release notes; bijgewerkt voor 1.5.13. | Geslaagd / geslaagd |
| `injection-mode-1.3.1.test.js` | Een oud vast versienummer verhinderde de featurecontroles. Nu worden alle verscheepte versiedeclaraties en vijf vertalingen van de actuele release gecontroleerd; bestaande featureasserties blijven behouden. | Geslaagd / geslaagd |
| `injection-target-status-1.3.1.test.js` | README miste de bestaande actuele release notes; bijgewerkt voor 1.5.13. | Geslaagd / geslaagd |
| `localization-1.2.18.test.js` | README miste de bestaande actuele release notes; bijgewerkt voor 1.5.13. | Geslaagd / geslaagd |
| `performance-split-loop.test.js` | Een broncontrole verwachtte de oude aanroep zonder het reeds bestaande settings-snapshotargument. De scheiding van snelle en trage regelkring blijft gecontroleerd. | Geslaagd / geslaagd |
| `phase-reception-1.3.1.test.js` | Een oud vast versienummer verhinderde de featurecontroles. Nu worden alle verscheepte versiedeclaraties en vijf vertalingen van de actuele release gecontroleerd; bestaande featureasserties blijven behouden. | Geslaagd / geslaagd |
| `savings-p1-fallback-1.5.4.test.js` | De fixture had een vaste boekhouddatum maar gebruikte de actuele systeemklok voor het dagbereik. De volledige testklok is nu vastgezet; financiële verwachtingen behouden. | Geslaagd / geslaagd |
| `settings-startup.test.js` | Een oud vast versienummer verhinderde de featurecontroles. Nu worden alle verscheepte versiedeclaraties en vijf vertalingen van de actuele release gecontroleerd; bestaande featureasserties blijven behouden. | Geslaagd / geslaagd |
| `visual-compact-header-1.5.4.test.js` | Een oud vast versienummer verhinderde de featurecontroles. Nu worden alle verscheepte versiedeclaraties en vijf vertalingen van de actuele release gecontroleerd; bestaande featureasserties blijven behouden. | Geslaagd / geslaagd |
| `visual-look-1.5.4.test.js` | Een oud vast versienummer verhinderde de featurecontroles. Nu worden alle verscheepte versiedeclaraties en vijf vertalingen van de actuele release gecontroleerd; bestaande featureasserties blijven behouden. | Geslaagd / geslaagd |
| `visual-look-light-dark-1.5.4.test.js` | Een oud vast versienummer verhinderde de featurecontroles. Nu worden alle verscheepte versiedeclaraties en vijf vertalingen van de actuele release gecontroleerd; bestaande featureasserties blijven behouden. | Geslaagd / geslaagd |
| `visual-look-single-status-1.5.4.test.js` | Een oud vast versienummer verhinderde de featurecontroles. Nu worden alle verscheepte versiedeclaraties en vijf vertalingen van de actuele release gecontroleerd; bestaande featureasserties blijven behouden. | Geslaagd / geslaagd |
| `visual-mobile-transparency-release-1.5.4.test.js` | Een oud vast versienummer verhinderde de featurecontroles. Nu worden alle verscheepte versiedeclaraties en vijf vertalingen van de actuele release gecontroleerd; bestaande featureasserties blijven behouden. | Geslaagd / geslaagd |
| `visual-next-soc-goal-1.5.4.test.js` | De helper bestond, maar de eindmarker verwachtte renderEnergyDay() zonder het bestaande presentationOnly-argument. Alleen de extractiegrens aangepast; alle tijd- en SOC-asserties behouden. | Geslaagd / geslaagd |
| `visual-savings-all-history-noev-1.5.4.test.js` | Schreef uitvoer naar het niet bestaande vaste pad /mnt/data. Het uitvoerpad is nu relatief aan de meegeleverde validation-map. | Geslaagd / geslaagd |
| `visual-savings-rolling-1.5.4.test.js` | De dagfixture en systeemklok verschilden. De klok is vastgezet; alle vaste dag/week/maandbedragen blijven gecontroleerd. Exportpad relatief gemaakt. | Geslaagd / geslaagd |
| `widget-insights-lifecycle-1.2.1.test.js` | De testklok miste setTimeout/clearTimeout. Tijdelijke timeouts en intervallen worden nu afzonderlijk en correct gesimuleerd; alle polling-, herstel- en opruimasserties behouden. | Geslaagd / geslaagd |
| `widget-translations-central-soc-1.5.9.test.js` | Een oud vast versienummer verhinderde de featurecontroles. Nu worden alle verscheepte versiedeclaraties en vijf vertalingen van de actuele release gecontroleerd; bestaande featureasserties blijven behouden. | Geslaagd / geslaagd |
| `widget.test.js` | Een oud vast versienummer verhinderde de featurecontroles. Nu worden alle verscheepte versiedeclaraties en vijf vertalingen van de actuele release gecontroleerd; bestaande featureasserties blijven behouden. | Geslaagd / geslaagd |

Bijkomende gewijzigde bestanden bij de afronding:

- `README.md`: de al bestaande 1.5.13-release notes in vijf talen toegevoegd.
- `test/helpers/release-metadata.cjs`: één testcontract dat de actuele versie, alle versiedeclaraties en vijf release notes controleert.
- De bovenstaande historische testbestanden voor zover zij een verouderde versieassertie of fixture bevatten. De drie README-controles zelf zijn ongewijzigd; zij slagen doordat de ontbrekende documentatie is toegevoegd.
- `validation/release-1.5.13/tests.json`, `test-repairs.json`, `ev-recording-audit.json`, `scope-audit.json` en `full-suite.log`: de volledige actuele resultaten en controle op de oorspronkelijke bron.

De volledige laatste uitvoer staat in `validation/release-1.5.13/full-suite.log`. `tests.json` bevat de actuele 249 resultaten en afzonderlijk de historische voorstatus; `test-repairs.json` koppelt iedere reparatie aan de geslaagde replay op de oorspronkelijke runtime.

## Oplevering en grenzen

De ZIP bevat de volledige oorspronkelijke bronboom met uitsluitend de hierboven beschreven wijzigingen en nieuwe HVAC-tests/rapportage. Geen `node_modules` of gegenereerde `.homeybuild` is toegevoegd. Uitpakken en installeren/bouwen via de gebruikelijke Homey CLI-route. Er is geen installatie, publicatie of wijziging op een fysieke Homey uitgevoerd.

Nog te bevestigen op echte hardware: langdurig compressor- en multi-splitgedrag, ontvangsttiming in de eigen installatie, werkelijk Homey CPU/RAM-gebruik en mobiele weergave op het specifieke OS-thema. De softwaretests tonen de beschreven toestands- en meetvoorwaarden; zij kunnen geen elektrische vermogensmeting op echte apparatuur vervangen.

Basis-ZIP SHA-256: `b4ad809032dda1276d02370377b1541206f11a05b6146b6435f6a5cdd51c9116`.
