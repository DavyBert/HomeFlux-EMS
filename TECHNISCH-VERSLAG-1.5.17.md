# HomeFlux EMS 1.5.17 — kort technisch testverslag

Gebouwd vanaf uitsluitend HomeFlux-EMS-v1.5.16-EV-fix.zip, SHA-256 8ca197e19da190ad7452e06580745e8ab771462b467b23d001bec8a51b59cba4. Node.js 22.23.5.

## Oorzaak en correctie

Beide problemen zijn via de bestaande HVAC-regelkring en echte Flow-publicatiefuncties gereproduceerd op alle tien instanties. Bij laatst gestuurd 17 °C/koelen en externe feedback 21 °C/verwarmen volgden tijdens de volgende geldige ronde in 1.5.16 geen parametercommando’s.

Er waren twee onderdrukkingen. Permanente sturing besloot al op basis van de laatst gestuurde waarden dat het doel ongewijzigd was. De uiteindelijke publishers vergeleken vervolgens opnieuw uitsluitend met hun laatste commando. De modussturing vertoonde dus dezelfde fout als de setpointsturing.

De uitvoering vergelijkt nu tijdens een bestaande geldige ronde de vereiste parameters met geldige bekende parameterfeedback. Zij herneemt zo nodig het bestaande permanente doel of de eerder gestuurde stap van een nog actieve PV-/batterijboost. De huidige ingestelde doeltemperatuur wordt gebruikt, nooit de gemeten kamertemperatuur als setpointfeedback. De kamertemperatuur behoudt wel haar bestaande rol in de sturingsbeslissing.

De beslisfuncties calculateHvacControl(), calculateHvacControlFor() en hvac-permanent.calculate() zijn tekstueel identiek aan 1.5.16. De correctie vindt plaats in de uitvoering, vóór de bestaande publicatiecontroles. Reeds vereiste aan/uit-, modus-, setpoint- en fancommando’s behouden hun volgorde en veiligheidscontroles.

Mode- en setpointfeedback via de Flow-kaarten en de algemene inputroute slaan de waarneming op en verwerken bevestigingen. Zij vragen zelf geen context- of stuurmoment aan. Het volgende bestaande geldige stuurmoment beslist of uitvoering nodig is.

## Begrenzing

- De bestaande toestemmingen, regelintervallen, prioriteiten, budgetten en publicatieguards blijven gelden.
- Zonder actieve sturingsreden, bij onvoldoende PV zonder actieve beslissing, of bij een uitsluitend vereiste uitschakeling worden geen parametercorrecties toegevoegd.
- Setpoint en modus hebben elk een eigen RAM-uitvoerregistratie per HVAC. Een ongewijzigde oude waarneming veroorzaakt geen herhaling.
- Een vervolguitvoer vereist nieuwere, geldige afwijkende feedback en het bestaande regelinterval plus de bestaande tien seconden afhandeling. Er zijn maximaal drie onbevestigde herhalingen per parameterwaarde. Bevestigde feedback maakt een latere echte externe wijziging opnieuw corrigeerbaar.
- Ontbrekende of ongeldige feedback behoudt de bestaande terugval op de laatst gestuurde waarden. Bekende setpoint- en moduswaarden blijven bruikbaar wanneer een Flow alleen wijzigingen meldt. Een oudere waarneming dan het laatste onbevestigde commando autoriseert geen herhaling. Setpointfeedback moet binnen het bestaande ondersteunde bereik 5–99 °C liggen.
- Er zijn geen nieuwe instellingen, persistente records, triggers, timers of polling toegevoegd.

## Effectief gewijzigde productiecode

| Bestand | Wijziging |
|---|---|
| app.js | registerFlowCards en setInput verwerken parameterfeedback zonder zelf een stuurmoment te vragen |
| app.js | publishHvacDecisionFor bereidt alleen vereiste parametercorrecties voor en herkent de succesvolle heruitvoer |
| app.js | _publishHvacDecisionNow en _publishHvacDecisionNowFor laten de noodzakelijke heruitvoer toe en registreren succesvolle commando’s |
| lib/hvac-parameter-feedback.js | Kleine uitvoeringseenheid voor feedbackvergelijking, bevestiging en begrenzing per parameter en instantie |
| lib/hvac-permanent.js | Alleen outputChanges herkent de vereiste heruitvoer, zodat die de oude deduplicatie passeert |

Alle 55 overige bestaande modules onder lib zijn bytegelijk. De EV-portfolioregeling, batterij-engine, PV- en boilerregeling, guards, HVAC-leerlogica en de HVAC-beslisfuncties zijn behouden. De metadata wijzigt alleen het versienummer naar 1.5.17. Bestaande defaults, opslagstructuur en 238 Flow-kaarten zijn behouden. README en changelog bevatten de nieuwe release notes in vijf talen.

## Testresultaten

De transportlaag van Homey en de tijd worden gemodelleerd. HVAC-berekeningen, coördinatie, uitvoering en Flow-publicatie zijn productiecode.

| Scenario | Resultaat |
|---|---|
| Geen actieve sturing, externe temperatuur- of moduswijziging | Geen commando en geen aangevraagd stuurmoment |
| PV aan, onvoldoende overschot, geen actieve beslissing | Geen parametercommando |
| Geldige PV-ronde met afwijkend setpoint | Vereist setpoint heruitgestuurd |
| Permanente ronde, actueel 21 °C, gewenst en laatst gestuurd 17 °C | 17 °C heruitgestuurd |
| Actueel verwarmen, vereist koelen | Koelen heruitgestuurd |
| Actueel koelen, vereist verwarmen | Verwarmen heruitgestuurd |
| Inschakelen met beide afwijkingen | Volgorde aan → modus → setpoint |
| Alleen modus afwijkend | Alleen moduscorrectie |
| Alleen setpoint afwijkend | Alleen setpointcorrectie |
| Beide parameters correct | Geen overbodige parametercommando’s |
| Alleen uitschakeling vereist | Alleen uitschakeling |
| Wijzigingen tussen stuurmomenten | Geen zelfstandig stuurmoment |
| Herhaalde rondes met vertraagde feedback | Geen commandospam |
| Langdurig nieuwere afwijkende feedback | Herhaling begrensd tot drie retries |
| Bevestiging gevolgd door nieuwe externe wijziging | Nieuwe correctie tijdens geldige ronde |
| Ontbrekende of ongeldige feedback | Bestaande terugval behouden |
| Alleen-bij-wijziging-feedback na langere stilte | Bekende instelwaarde wordt tijdens een geldige ronde gecorrigeerd |
| Tien instanties, verschillende afwijkingen | Gescheiden setpoints, modi en registraties |
| Algemene inputroute | Parameterfeedback vraagt geen context aan |

**221 gerichte instantiecontroles geslaagd.** De volledige regressierun slaagt met **262/262 suites**. De laatste hercontrole van de actuele HVAC-code slaagt met **29/29 suites**. Homey-validatie op publish-niveau slaagt.

Een bestaande AutoTune-test bleek op 4 december ook in de ongewijzigde 1.5.16 te falen. De test verwacht zeven recente dagen uit hetzelfde seizoen, terwijl de dagen rond 1 december over herfst en winter verdeeld waren. Alleen deze testfixture heeft een vaste klok op 15 december gekregen. De oorspronkelijke asserties en de productiecode zijn behouden. Zowel baseline als nieuwe versie slagen met diezelfde klok. Deze datumafhankelijke testfout is daarmee onderscheiden van een productieregressie.

## CPU en beperkingen

Vergelijking op de ontwikkelhost, tien HVAC’s, honderd bestaande evaluatierondes per sample en dezelfde veranderende P1-invoer. Mediaan van de complete gepaarde samples:

| Variant | CPU per 100 rondes |
|---|---:|
| 1.5.16 | 5219.083 ms |
| 1.5.17 | 4827.479 ms |

Verschil in deze meting -3.916 ms per ronde met tien instanties, of -7.5%. Dit is een hostbenchmark met meetvariatie. Er wordt geen nul-CPU-overhead of fysiek Homey-percentage gegarandeerd. Beide versies doen evenveel bestaande settings-snapshotaanvragen. In de gemeten rondes zijn er nul persistente reads, nul writes, nul extra timers en nul extra commando’s wanneer de feedback al klopt. De aanvullende vergelijking gebruikt dan de bestaande beslissingssnapshot.

Er is geen fysieke HVAC of Homey bestuurd en geen langdurige meting op Homey uitgevoerd. De normale stuurfrequenties worden behouden. Een onbereikbaar toestel wordt begrensd opnieuw aangestuurd op geldige bestaande momenten, en krijgt geen onbeperkte correctielus. Nieuwe commando’s blijven afhankelijk van bruikbare feedback en bestaande sturingsvoorwaarden.

De ZIP bevat de volledige app en testbewijs onder validation/hvac-parameter-1.5.17/. Dependencies en .homeybuild zijn uitgesloten. Er is niets gepubliceerd of uitgerold.
