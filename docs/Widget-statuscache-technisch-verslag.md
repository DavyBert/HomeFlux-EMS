# HomeFlux EMS 1.5.13 — centrale widget-statuscache

**Technisch verslag · 26 november 2026**

## 1. Scope en resultaat

Basis: uitsluitend de aangeleverde `HomeFlux-EMS-v1.5.13-HVAC(1).zip`. Versie **1.5.13** behouden in alle bestaande manifests, packagegegevens, logging en loopdetectie. De centrale statusberekening is in de simulatie onafhankelijk van het aantal geopende statuswidgets. De daadwerkelijke CPU-belasting op Homey Pro en de installatie op het toestel blijven te bevestigen. Geen versieverhoging of publicatie uitgevoerd.

## 2. Analyse en implementatie

De oorspronkelijke `/status`-route riep per aanvraag `getPublicStatus()` (met een settingskopie), `getSettings()`, en de waarschuwingenverwerking aan. Visual Look bouwde bovendien de presentatie van de planning, batterijlimieten en tariefcontext per aanvraag. De bestaande minuutcaches voor Visual Look-prijscurves, TOU en savings, en de cache voor planningsrevisies zijn behouden. De klassieke widget herhaalde de conversie van prijscurves bij elke aanvraag. De broncode van de widget bevestigt een reguliere refresh van 10 seconden.

- `widgets/status/api.js`: één per app gedeelde RAM-snapshot via `WeakMap`. De eerste aanvraag na 10 seconden bouwt de basis opnieuw. De builder is synchroon (geen `await` binnen de constructie), waardoor gelijktijdige aanroepen op de Node-eventloop geen dubbele centrale berekening kunnen veroorzaken. Een mislukte basisconstructie wordt niet gepubliceerd; de volgende aanvraag probeert opnieuw.
- De basis bevat de EMS-status, EV, HVAC, batterij, PV, tariefinformatie, inputwaarschuwingen en overige bestaande publieke status. `getPublicStatus()` ontvangt de al gelezen settingssnapshot. De bestaande `getSettings()`-functie blijft ongewijzigd; andere aanroepers van `getPublicStatus()` krijgen nog steeds live status. Interne helpers kunnen tijdens de gedeelde opbouw nog `getSettings()` gebruiken.
- De presentatievarianten klassiek en Visual Look worden uitsluitend op aanvraag opgebouwd vanuit dezelfde basis. Een klassieke widget activeert geen Visual Look-berekeningen. Bestaande deelcaches worden hergebruikt en hun oorspronkelijke intervallen behouden. De losgekoppelde publieke gegevens en presentatieobjecten worden read-only gemaakt; geen engine-object wordt bevroren. Per aanvraag wordt een eigen bovenliggend responseobject samengesteld.
- De lokale SOC-prognose, prognosecorrecties, algoritmes, caching, layout en alle widgetinstellingen blijven ongewijzigd. De HTML-bestanden zijn byte-identiek aan de bron-ZIP. De planrevisie blijft per aanvraag vergeleken worden met de actuele gedeelde plansnapshot; alleen een widget die de revisie nog niet heeft, ontvangt de planrijen. Historiekcursors blijven geheel request-specifiek, via de bestaande historyfunctie. Geen sessie- of clientcache op de server.
- `app.js`: beperkte presentatie-revisies in bestaande settings- en EV-eventpaden, uitsluitend in RAM en pas nadat een eerste widgetrequest is gebeurd. Geen nieuwe persistente settings, migratie, permanente timer, listener, achtergrondproces of periodieke settings-read. De huidige RAM-settingscache blijft behouden. De cache wordt nooit gelezen door de EMS-controller. Geen wijzigingen in Flow-kaarten of regels voor batterij, EV, HVAC, boiler, PV, Peak Guard, Phase Guard, WAF of tarieven.

### Bestaande widget-API's

| Route | Werking na aanpassing |
|---|---|
| `/status` (klassiek) | Gedeelde basis + eenmaal opgebouwde klassieke presentatie. |
| `/status?visualSavings=1` | Dezelfde basis + gedeelde Visual Look-presentatie; individuele historieklading en planrevisie. |
| `/visual-profile` | Ongewijzigde afzonderlijke profielophaling bij openen, profielwijziging of bestaande retry. |
| `/house-load-history` | Ongewijzigde individuele initiële historiekophaling; reguliere updates behouden eigen cursor. |
| `/savings`, `/ev-savings` | Ongewijzigde afzonderlijke read-only routes; in de normale Visual Look-status zijn de gedeelde periodegegevens al aanwezig. Bestaande fallback bij ontbrekende gegevens/fout blijft mogelijk. |

## 3. Invalidatie

| Gebeurtenis | Gedrag |
|---|---|
| Gewone widget-refresh | Maximaal eenmaal per 10 seconden centraal; cachehits lezen geen volledige settings opnieuw. |
| Wijziging van settings | Volgende aanvraag bouwt opnieuw bij een relevante RAM-settingsrevisie of vervanging van settingsobject. |
| Nieuwe planning | Referentie van plan/rijen of berekeningstijd wijzigt; volgende aanvraag krijgt de nieuwe status en zo nodig de nieuwe planrevisie. |
| Tarieven en brondata | Tarief-ID/klasse/overgangstijd, wijziging van prijsbronreferentie of revisie, taal/timezone: volgende aanvraag actualiseert. |
| Batterijmodus / EV-override / HVAC-config | Wijziging via settings, EV-event/doelrevisie/override-modus of HVAC-configrevisie: volgende aanvraag actualiseert. Gewone actuele meetwaarden mogen maximaal de reguliere cacheperiode oud zijn. |
| Inputwaarschuwingen | Grid-freshness wordt op aanvraag lichtgewicht gecontroleerd; herstel van reeds aanwezige waarschuwingen wordt herkend aan de betrokken ontvangsttijd. Safety-SOC-recovery en balanswaarschuwing zijn structurele signalen. |
| WAF / Peak Guard | Bestaand onmiddellijk WAF-guardevent behouden. Gewijzigde WAF-guardrevisie of blokkering wordt ook bij GET apart geactualiseerd, zonder volledige status opnieuw op te bouwen. |
| Andere actuele guard-/HVAC-/EV-/PV-/batterijtelemetrie | Normale presentatie-update binnen de cacheperiode; de werkelijke bewaking/sturing blijft onafhankelijk en werkt op de oorspronkelijke intervallen. |
| Hoogfrequente P1-/SOC-feedback en gewone EV-heartbeat | Geen volledige invalidatie alleen vanwege nieuw vermogen, feedbacktimestamp of heartbeat. |
| Geen widgets | Geen cacheopbouw of periodieke vernieuwingsarbeid. De laatste snapshot kan in RAM blijven zolang de app leeft. Bij heropenen wordt de verlopen cache op aanvraag vernieuwd. |

Een echte gebeurtenis kan dus bewust eerder dan 10 seconden een nieuwe status vereisen. Dit is geen aparte cache per widget. De invalidatie zelf start geen berekening of EMS-sturing; pas een volgende GET doet dat. De weergave van reguliere meetwaarden kan tot 10 seconden cacheouderdom hebben op het moment van de GET, bovenop de normale client-refresh en transportlatentie.

## 4. Schaaltest (functioneel)

Werkelijke app-code in de bestaande virtuele Homey-testharness, vier EV's, vier HVAC-zones en boiler; twaalf virtuele refreshperioden. De test instrumenteert uitsluitend methodes in het testproces. Aantallen zijn widget-geïnduceerde calls, inclusief nested helpers tijdens de gedeelde berekening, niet de normale EMS-achtergrondcalls.

| Gelijktijdige widgets | Centrale `getPublicStatus()` | Totale `getSettings()` | `getSavingsStatus()` |
|---:|---:|---:|---:|
| 0 | 0 | 0 | 0 |
| 1 | 12 | 35 | 10 |
| 3 | 12 | 35 | 10 |
| 10 | 12 | 35 | 10 |
| 10 gespreid | 12 | 35 | 10 |

Ook geslaagd: initiële en incrementele historie, onafhankelijke cursors, gemengde klassieke/Visual Look-aanvragen, immutable status, verschillende planrevisies, actualisatie van settings en EV/WAF-event, sluiten/heropenen, normale P1-mutaties zonder herberekening, mislukte opbouw en herstel, geen bijkomende timers/writes/stuurcommando's, en live publieke status buiten het widgetpad.

## 5. CPU- en RAM-meting

Vergelijking tussen de oorspronkelijke widget-API uit de ZIP en de nieuwe API, met verder dezelfde appcode (de oorspronkelijke API roept `getPublicStatus()` zonder argument aan, zoals voorheen). Node 22.16.0, bestaande virtuele Homey-harness, 36 virtuele refreshintervallen per scenario (zes minuten virtuele tijd), voorverwarmd proces, vier EV's en vier HVAC-zones. CPU-tijd is user + system via `process.cpuUsage()`, inclusief aparte serialisatie naar JSON; netwerk/Homey SDK/browser/werkelijke P1-loop zijn niet gemeten. Heapkolom is het verschil in `heapUsed` na expliciete GC voor/na, niet piekgeheugen. Alle gegevens zijn één benchmarkrun; absolute waarden kunnen variëren.

**Oorspronkelijk → nieuw**, CPU in ms totaal over 36 intervallen, RAM in KiB.

| Widgets | Statuscalls | Settingscalls | API-CPU | JSON-CPU | Totale CPU | Retained heap Δ |
|---:|---:|---:|---:|---:|---:|---:|
| 0 | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 0 | 0,1 → 0,1 | -17,1 → -14,2 |
| 1 | 36 → 36 | 143 → 107 | 130,4 → 182,8 | 13,3 → 15,9 | 143,7 → 198,6 | 272 → 351,9 |
| 3 | 108 → 36 | 359 → 107 | 340,3 → 145,1 | 37,2 → 25,7 | 377,5 → 170,7 | 524,8 → 338,4 |
| 10 | 360 → 36 | 1115 → 107 | 1071,7 → 156 | 94,1 → 87,6 | 1165,7 → 243,6 | 1209,6 → 382,7 |

- Tien widgets: 90% minder centrale statusberekeningen, 90,4% minder settingscalls en circa 79,1% minder totale CPU-tijd (API + JSON). De responseomvang is gelijk gebleven: circa 21,13 MB totaal in dit gesimuleerde scenario.
- Drie widgets: circa 54,8% minder totale CPU-tijd. Eén widget: deze run toont een stijging van 143,7 naar 198,6 ms (circa 38%), mede door het eenmalig loskoppelen en bevriezen van de gedeelde snapshot. De warm-up met één widget kwam dichter bij elkaar (172,2 vs 174,6 ms). Dit is een reëel aandachtspunt; geen claim van een verbetering bij één widget.
- Nul widgets: geen status-, settings- of savingscalls vanuit de cache. Tien widgets gebruiken minder retained heap in deze meting; één widget houdt wat meer RAM vast. Extra responsetransport en serialisatie per widget blijven onvermijdelijk. De centrale berekeningsaantallen zijn wel onafhankelijk van het aantal widgets.
- Geen claim over absolute CPU-percentages op de Homey Pro of over het geheugenplafond van Homey. Verifieer die op het toestel met dezelfde installatie en vergelijkbare P1/PV/EV/HVAC-activiteit.

## 6. Validatie

**33 gerichte tests geslaagd**, inclusief de nieuwe versie-onafhankelijke cachetest. De volgende tests zijn uitgevoerd in de finale codeversie:

- `test/input-warnings-widget-1.2.12.test.js`
- `test/p1-settings-snapshot-1.3.3.test.js`
- `test/phase-guard-1.2.28.test.js`
- `test/price-sources-1.0.6.test.js`
- `test/settings-cache-1.0.12.test.js`
- `test/settings-startup.test.js`
- `test/settings-translations.test.js`
- `test/status-request-coalescing-1.2.38.cjs`
- `test/visual-dynamic-timeline-1.5.4.test.js`
- `test/visual-ev-savings-1.5.6.test.js`
- `test/visual-house-history-1.5.4.test.js`
- `test/visual-house-startup-recovery-1.5.11.test.js`
- `test/visual-look-1.5.3.test.js`
- `test/visual-look-1.5.4.test.js`
- `test/visual-look-single-status-1.5.4.test.js`
- `test/visual-minute-refresh-isolation-1.5.4.test.js`
- `test/visual-next-tariff-no-flicker-1.5.4.test.js`
- `test/visual-performance-1.5.4.test.js`
- `test/visual-profile-startup-recovery-1.5.4.test.js`
- `test/visual-savings-all-history-noev-1.5.4.test.js`
- `test/visual-savings-rolling-1.5.4.test.js`
- `test/visual-tariff-palette-soc-history-1.5.4.test.js`
- `test/visual-tou-weekend-timeline-1.5.4.test.js`
- `test/visual-widget-profiles-1.5.4.test.js`
- `test/visual-widget-refresh-1.5.4.test.js`
- `test/waf-presentation-1.2.40.test.js`
- `test/waf-presentation-cadence-1.2.40.test.js`
- `test/widget-active-charge-forecast-1.5.10.test.js`
- `test/widget-consolidation-1.5.7.test.js`
- `test/widget-decision-1.2.14.test.js`
- `test/widget-forced-charge-forecast-1.5.9.test.js`
- `test/widget-soc-replanning-1.5.8.test.js`
- `test/widget-status-cache.test.js`

Syntax: `node --check` op de gewijzigde runtimebestanden en nieuwe test; inline scripts van beide bestaande statuswidget-HTML-bestanden gecompileerd met `vm.Script`. De gewijzigde testbestanden worden ook geparseerd bij uitvoering. De vijf locale-JSON-bestanden zijn geldig; de bestaande vertaalregressietest slaagt. De nieuwe release notes zijn in NL, EN, FR, DE en ES identiek tussen changelog en README. Geen nieuwe vertaalkeys of placeholders, geen nieuwe opgeslagen identifiers.

**Niet uitgevoerd / resterende risico's:**

- De echte browser-smoketest (klassiek, Visual Look, meerdere browsercontexten en vijf talen) is niet uitgevoerd: Chromium blokkeert navigatie naar de lokale testserver met `ERR_BLOCKED_BY_ADMINISTRATOR`. Dit is geen aangetoonde appfout. De UI-bronbestanden zijn ongewijzigd; de transport- en browserintegratie blijven te valideren op Homey.
- Afhankelijke jsdom-tests, waaronder `waf-presentation-ui-1.2.40`, `waf-peak-guard-1.2.40`, `visual-ev-status-transport-1.5.6`, `visual-warning-parity-1.5.12`, `widget-active-charge-integration-1.5.10` en `widget-forced-charge-integration-1.5.9`, zijn niet uitgevoerd. Het project vereist Node >=22.22.0; de beschikbare Node is 22.16.0. Installatie van ontbrekende npm-testafhankelijkheden is niet gelukt (enginevereiste, ontbrekende offline-cache en geblokkeerde netwerk/DNS-toegang). Geen dependency- of enginewijziging om dit te omzeilen.
- De volledige suite en onafhankelijke EMS-stuurregressies zijn bewust niet uitgevoerd. Gedeelde settings- en presentatieafhankelijkheden zijn gericht getest. De EMS-regellogica, flows, widgetlayout en lokale prognosebestanden zijn byte-identiek. De risico's buiten de uitgevoerde tests omvatten browsergedrag, timing in de echte Homey SDK en installatie/upgrade op de fysieke Homey Pro. Een start met standaardsettings en bestaande settingscache is in de harness getest; een echt Homey-installatiepakket is niet gebouwd of geïnstalleerd.
- De CPU- en RAM-metingen zijn uitsluitend lokaal/simulatief. Meet 0, 1, 3 en 10 open widgets ook op Homey Pro, waaronder verschillende apparaten en een normaal actieve P1-input. Pas daarna definitieve acceptatie en eventueel expliciete versiegoedkeuring.

## 7. Gewijzigde bestanden en oplevering

| Bestand | Wijziging |
|---|---|
| `app.js` | Widget-only settings- en EV-revisies, optionele herbruikbare settingssnapshot voor publieke status. |
| `widgets/status/api.js` | Centrale 10s-cache, lazy presentatievarianten, veilige snapshots, individuele responsegegevens. |
| `test/widget-status-cache.test.js` | Nieuwe, versie-onafhankelijke regressie voor 0/1/3/10 widgets, gelijktijdigheid, cursors, invalidatie en heropenen. |
| `test/visual-performance-1.5.4.test.js` | Fixture signaleert gesimuleerde timezone/settingswijziging. |
| `test/visual-tou-weekend-timeline-1.5.4.test.js` | Fixture signaleert gesimuleerde wijziging van tariefsettings. |
| `test/widget-consolidation-1.5.7.test.js` | Fixture signaleert gewijzigde instellingen. |
| `test/visual-ev-savings-1.5.6.test.js` | Fixture gebruikt de bestaande `setSetting()` in plaats van rechtstreekse mutatie. |
| `test/input-warnings-widget-1.2.12.test.js` | Verwachting normaliseert de virtuele Date-subklasse met `structuredClone`; inhoudelijke pariteit blijft gecontroleerd. |
| `.homeychangelog.json` | Feature-notes toegevoegd aan bestaande 1.5.13 in vijf talen. |
| `README.md` | Zelfde vijf release notes; bestaande profieluitleg vóór de release notes geplaatst zodat release notes onderaan blijven. Geen nieuwe Flow-configuratie noodzakelijk; bestaande basisstappen en verwijzing naar GitHub Discussions behouden. |
| `docs/Widget-statuscache-technisch-verslag.md` | Dit verslag. |

De bestaande testasserties zijn niet verwijderd om tijd te besparen. De gewijzigde fixtures sluiten aan op het echte settings-eventpad en de nieuwe cachecontracten; historische testbestandsnamen zijn behouden. Tijdelijke benchmarkinstrumentatie, npm-logbestanden en gegenereerde validatie-uitvoer zijn niet opgenomen in de bron-ZIP. Alle overige bestanden zijn ongewijzigd, inclusief Athom-websiteteksten, slogan, versienummers, deprecated Flow-kaarten, SOC-prognose en widgetlayout.

**Conclusie:** de centrale schaalbaarheidscriteria zijn in de simulatie aangetoond. De fysieke CPU-/RAM-doelstelling, browsercontrole en volledige compatibiliteit met de vereiste Node-build zijn nog niet definitief gevalideerd. Daarom blijft dit een testkandidaat op versie 1.5.13, niet een nieuw goedgekeurde release.
