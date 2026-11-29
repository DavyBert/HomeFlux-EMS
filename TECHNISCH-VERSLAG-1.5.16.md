# HomeFlux EMS 1.5.16 — EV-laadstart bij batterij-injectie

## Resultaat

De nieuwe controle voorkomt dat de EV op tijdelijke batterij-injectie start wanneer de verse PV-meting dat zonnevermogen niet ondersteunt. Het kernscenario geeft 0 A en geen positieve laadtoestemming via de echte EV-publicatiefunctie. Werkelijk zonneoverschot en geldige andere laadgronden blijven bruikbaar.

Uitgangspunt is uitsluitend HomeFlux-EMS-v1.5.15-netimport.zip, SHA-256 8bb3c1b910e6155bb122af1ae3ca4ba1087455d2bfe5f449f44e080aaff88ec7. Uitvoering onder Node.js 22.23.5. Geen fysieke Homey, batterij of laadpaal bestuurd.

## Kernscenario vóór en na de correctie

Een aangesloten EV op één fase, 230 V, minimum 6 A. EV-tariefladen, nachtoverschot, batterijondersteuning en deadlines uit. Productiecode voor beslissingen en Flow-uitgangen, met gemodelleerde Homey-I/O en tijd.

| Veld | Originele 1.5.15 | Nieuwe 1.5.16 |
|---|---:|---:|
| Verse geldige PV-meting | 0 W | 0 W |
| P1 | -2000 W, injectie | -2000 W, injectie |
| Laatste batterijcommando | 0 W | 0 W |
| Toegerekend flexibel EV-PV-budget | 2000 W | 0 W |
| Laadgrond | pv | off |
| Gepubliceerde positieve stroom | 8 A, 1840 W | Geen |
| Positieve laadtoestemming | allowed_value = 1 | Geen |
| Gevraagde EV-stroom | 8 A | 0 A |

De baseline registreert ev1_charge_current_updated en ev1_charging_allowed_updated. De correctietest controleert ieder EV-uitgangsevent, zodat ook een kortstondige start wordt ontdekt. Een al gestopte uitgang hoeft geen identieke STOP opnieuw te publiceren. De combinatie van een beslissing op 0 A en geen positieve uitgang bewijst daar het gewenste gedrag.

De oorspronkelijke fout was ook aanwezig in 1.5.14. Extra vrijgegeven batterijcapaciteit in 1.5.15 kan de betreffende overgang vaker bereikbaar maken. Gerrits eigen laadgrond is zonder zijn actuele diagnostische log niet definitief vastgesteld.

## Implementatie

Alle functionele productiecodewijzigingen staan in calculateEvPortfolioDecisions() in app.js.

De bestaande reconstructie uit P1 en batterijcommando blijft het mogelijke flexibele vermogen bepalen. Voor een nieuwe PV-start wordt dit aanvullend begrensd door de bestaande actuele PV-meting en een schatting van het huisverbruik. Een bruikbare PV-meting is gezien, numeriek, niet-negatief, niet uit de toekomst en maximaal vijf minuten oud. Dit sluit aan bij de bestaande PV-actualiteitscontroles.

Het huisverbruik gebruikt de bestaande huisreferentie en de reconstructie uit P1, getekend batterijcommando, PV en actieve flexibele EV-last. De hoogste bruikbare schatting begrenst de vrijgave conservatief. Een negatieve reconstructie zonder bruikbare huisreferentie certificeert geen nieuw zonneoverschot. Ook lage positieve bruto PV kan dus onvoldoende zijn wanneer het huis de productie verbruikt.

Het bestaande geschatte PV-curtailmentheadroom blijft bruikbaar onder zijn bestaande SoC- en limietvoorwaarden.

Actieve EV-sessies behouden de bestaande vermogensreconstructie en hysterese. Voor nieuwe sessies wordt de actieve flexibele EV-last van het gemeten startbudget gereserveerd. Zonder actieve EV’s blijft de bestaande gewogen verdeling op één begrensd zonnebudget werken. Bij een gemengde vloot wordt het overblijvende nieuwe startbudget tijdens de aanvraagopbouw gereserveerd, zodat meerdere nieuwe EV’s het niet dubbel claimen. Een nieuwe start kan daardoor conservatief worden uitgesteld totdat een volgend bestaand evaluatiemoment voldoende resterend vermogen bevestigt.

Ontbrekende, ongeldige en verouderde PV-metingen zijn geen gemeten 0 W. Daarbij blijft de bestaande P1-route beschikbaar. Met uitsluitend P1 en batterijcommando’s kan HomeFlux de fysieke herkomst van tijdelijke injectie niet met zekerheid bepalen. Deze beperking wordt afzonderlijk getest.

## Scope en compatibiliteit

De broncontrole bevestigt dat alleen calculateEvPortfolioDecisions() gewijzigd is. Alle 56 bestanden onder lib zijn bytegelijk aan 1.5.15, inclusief de batterij-engine en guards. Alle bestaande DEFAULTS-sleutels en waarden zijn gelijk.

Dynamische EV-tariefkeuze blijft afzonderlijk gelden. Een expliciete EV-vrijgave tijdens Normaal mag laden bij 0 W PV, ook als de batterij Netimport vermijden gebruikt. Het bestaande TOU-gedrag blijft behouden.

Emergency Charge, gegarandeerde doelen, deadlines, expliciete batterijondersteuning, nachtoverschot, Peak Guard en Phase Guard behouden hun laadgrond en grenzen. De scheduler en de afzonderlijke EV-publicatiefuncties zijn niet gewijzigd. Context, heartbeat, uitgestelde publicatie en deadline gebruiken dezelfde gewijzigde allocator.

De opslagstructuur, RAM-configuratie, laadtest-signature en bestaande Flow-kaarten blijven behouden. De broncontrole telt 238 Flow-kaarten. Manifesten en packagebestanden verschillen alleen in de versie 1.5.16. De slogan blijft gelijk. README en changelog bevatten release notes in Nederlands, Engels, Duits, Frans en Spaans. De websitetekst is behouden.

## Tests

| Controle | Resultaat |
|---|---|
| Volledige release-run | 261/261 geslaagd, 0 mislukt |
| Nieuwe gerichte publicatiesuite | 42 gevallen geslaagd |
| Laatste hercontrole EV-suites | 47/47 geslaagd, inclusief actuele nieuwe suite |
| Laatste syntaxcontrole | 408 JavaScript-bestanden, 5 inline scripts en 375 JSON-bestanden geslaagd |
| Originele baseline | 12 configuraties uitgevoerd, met de 8 A-vrijgave in het kernscenario |
| Tijdreeks batterijcommando/P1 | Beide volgordes, alle tussenliggende EV-events gecontroleerd |
| Dynamische tarieven | Uur/kwartier, Normaal/Piek, Netimport vermijden aan/uit |
| EV-sturing | Stroom/modus/hybride, één en drie fasen |
| Lage PV, daarna werkelijk overschot | Eerst geen start, daarna start |
| PV-actualiteit | Verse, ontbrekende, verouderde en ongeldige meting |
| Onbekend huisverbruik | Tegenstrijdige reconstructie verleent geen nieuw PV-startbudget |
| Geen batterij | Werkelijk overschot kan de EV starten |
| Meerdere EV’s | Toegewezen som blijft binnen één gedeeld zonnebudget |
| PV-begrenzing | Bestaand vrij te geven zonnevermogen blijft bruikbaar |
| Andere laadgronden | Expliciet dynamisch tariefladen en Emergency starten bij 0 W PV |
| TOU | Netimport vermijden blokkeert gewoon tariefladen, werkelijk PV blijft bruikbaar |
| STOP met positieve feedback | 1,6667 A feedback na einde sessie veroorzaakt geen nieuwe opdracht |
| Batterijregressie | 50% SoC, doel en uitstelreserve 70%, Safety SoC 20%, 1500 W huisafname: 1500 W ontlading, aangesloten EV blijft gestopt |
| Bestaande EV-, batterij-, widget- en instellingenregressies | Volledige release-run |
| Homey-validatie | Publish-niveau geslaagd, Node 22 |

De nieuwe suite registreert de daadwerkelijke stroom-, modus- en toestemmingskaarten. De batterijregressie gebruikt de echte engine en geeft het resultaat door aan de EV-publicatiefunctie. De bestaande actieve-sessie-, feedback-, overgangs-, deadline- en guardtests zijn onderdeel van de volledige run.

Freds positieve stroomfeedback na Emergency STOP is als regressiecontrole meegenomen. De boekhouding van werkelijk gemeten resterend EV-verbruik is in deze release niet gewijzigd. Zijn oorspronkelijke symptoom is daarmee niet als afzonderlijke boekhoudfout opgelost.

### Aangepaste bestaande testinvoer

In test/app-control.test.js zijn bestaande zonnebudgetscenario’s voorzien van een consistente positieve PV-meting. De beschrijving en verwachtingen gingen uit van echte zonne-export of batterij-laden op PV, terwijl de generieke fixture een verse PV-meting van 0 W bevatte. Met deze correctie hoort tegenstrijdige invoer geen nieuwe PV-start toe te staan.

Alle oorspronkelijke asserties op laadstroom, gewogen verdeling en batterijcommando zijn behouden. De toegevoegde PV-waarden maken de invoer consistent met het bestaande scenario. De fout bij echte 0 W PV heeft een afzonderlijke regressietest.

## CPU

De nieuwe controle gebruikt RAM-waarden en bestaande tijdstempels binnen dezelfde portfolioberekening. Geen nieuwe timers, listeners, instellingen, persistente reads, periodieke taken of aparte caches.

Ontwikkelhostbenchmark met vier aangesloten EV’s, veranderende P1-invoer, voorbereide context en 100 portfolio-evaluaties per sample. Twee complete gepaarde samples zijn opgenomen.

| Variant | Mediane CPU-tijd per 100 evaluaties |
|---|---:|
| Originele 1.5.15 | 2433.029 ms |
| Nieuwe 1.5.16 | 2388.213 ms |

Beide varianten registreren tijdens de meetlus 0 settings-reads, 0 settings-writes en 0 extra timers. De volledige bestaande allocator is gemeten. Het hostresultaat bevat meetvariatie, mede door gelijktijdige regressietests. Er is in deze steekproef geen extra CPU-belasting aangetoond. Dit is geen fysieke Homey-duurmeting of nauwkeurige voorspelling van het CPU-percentage op Homey.

## Levering en verificatiegrenzen

De ZIP bevat de volledige appbron, nieuwe regressietest, CPU- en broncontrole, README, release notes en bewijsbestanden onder validation/ev-pv-start-1.5.16/. Dependencies en .homeybuild worden niet meegeleverd. Eerder meegeleverde gegenereerde validatiebestanden worden behouden. Nieuwe resultaten staan in hun eigen map.

Getest met productiecode voor beslissingen en Flow-publicaties, met gemodelleerde Homey-I/O en tijd. Fysieke laadpaalrespons, werkelijke afbouw van batterijvermogen en de meetvertragingen van Gerrits installatie zijn niet op hardware gemeten. Er is niets gepubliceerd of uitgerold.

De Homey-validator geeft alleen de bestaande melding over uitgebreidere beoordeling bij de API-permissie. Publish-validatie is geslaagd.
