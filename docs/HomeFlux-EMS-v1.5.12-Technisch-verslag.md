# HomeFlux EMS v1.5.12 — Technisch verslag

Bijgewerkt op 21 november 2026. Volledige v1.5.11 als oorspronkelijke basis; de laatste v1.5.12 bevat ook de gevraagde verbeteringen voor alle instellingen, blijvende SOC-afwijking na herstart en de melding over een ontbrekende batterij-SOC. Het versienummer blijft **1.5.12**. App-ID, dependencies en Node.js-vereiste blijven behouden.

## Resultaat

- Eén bestaande SOC-bewaking, met de bestaande spreidingsdrempel en wachttijd. Er zijn geen extra drempels of nieuwe instellingen.
- Een constant verschil op of boven de ingestelde grens geeft na de ingestelde tijd een waarschuwing, ook als dat verschil al aanwezig is bij de eerste ontvangst na een herstart.
- Beide widgets tonen de bestaande foutmeldingen en de melding **“Batterij X uitgeschakeld wegens ontbrekende SOC”** wanneer de bestaande regeling die batterij wegens ontbrekende SOC al uitsluit.
- Hoog contrast op de gehele instellingenpagina, inclusief alle eigen widgetprofielcontrols, vinkjeslabels, uitklapteksten, groepen en knoppen.
- De batterijverdeling en alle EMS-vermogensbeslissingen blijven ongewijzigd. Geen extra polling, timers of listeners.

## 1. Wat “verslechteren” oorspronkelijk betekende

De oorspronkelijke controle vereiste zowel `spreiding >= balanceWarningSpreadPct` als `spreiding >= baselineSpread + balanceWarningGrowthPct`. De referentie werd bij de eerste geldige evaluatie gezet op de dan aanwezige spreiding. De timer vereiste geen voortdurende stijging, maar het verschil moest wel de verslechteringsmarge boven die referentie bereiken en daar blijven.

Bij een herstart met 4 procentpunten spreiding werd 4 daardoor de nieuwe referentie. Bij bijvoorbeeld 1,5 procentpunt minimale verslechtering moest de spreiding vervolgens naar minstens 5,5 stijgen. Een constant verschil van 4 kon zo onbeperkt zonder melding blijven.

### Gerichte correctie

De bestaande monitor controleert nu **of de spreiding onafgebroken op of boven de bestaande ingestelde grens ligt gedurende de bestaande wachttijd**. Een verdere stijging is niet vereist. Er is geen tweede controle met bijvoorbeeld een eigen 15%-grens.

Voorbeeld met jouw instellingen:

| Tijd sinds eerste volledige geldige SOC-ontvangst | Spreiding | Uitkomst |
|---|---:|---|
| Start na herstart | 4 procentpunten | Wachttijd begint |
| 59 minuten | Nog steeds 4 procentpunten | Nog geen alarm |
| 60 minuten | Nog steeds 4 procentpunten | Eén alarm en één Battery Balance Flow |
| Daarna | Nog steeds minstens 4 procentpunten | Alarm blijft actief, geen herhaalde Flow |
| Herstel | Minder dan 4 procentpunten | Alarm en waarschuwingstekst verdwijnen |

Een daling van bijvoorbeeld 7 naar 4 procentpunten onderbreekt de wachttijd niet: de afwijking ligt nog steeds op of boven de ingestelde grens. Een daling onder de grens reset de duur. Een werkelijk nieuwe afwijking moet vervolgens opnieuw de ingestelde tijd aanhouden.

### Instellingencompatibiliteit

`balanceWarningEnabled`, `balanceWarningSpreadPct` en `balanceWarningDelayMinutes` blijven de bestaande instellingen. De tijdtekst heet nu **“SOC-afwijking moet aanhouden (min)”** en de drempeltekst benoemt procentpunten.

De oude `balanceWarningGrowthPct` blijft opgeslagen met zijn bestaande waarde, maar blokkeert het alarm niet meer en is als niet-toepasselijk veld verborgen. Dezelfde compatibiliteit geldt voor `balanceWarningMinCommandW`: opgeslagen, verborgen, niet meer gebruikt als activeringsvoorwaarde. De volledige standaardinstellingen in `lib/ems-engine.js` zijn ongewijzigd; er is geen uitbreiding van de grote EMS-instellingencache.

## 2. Onafhankelijke monitoring en ontvangstvalidatie

`balanceWarningEnabled`, minimaal twee geconfigureerde batterijen en voldoende geldige recente SOC-inputs bepalen of monitoring mogelijk is. `balanceEnabled`, P1-readiness, `controlEnabled`, een batterijcommando en geoptimaliseerde batterijverdeling zijn geen activeringsvoorwaarden.

De bestaande minuut-heartbeat en het bestaande trage contextpad delen één evaluatiebegrenzer. De monitor evalueert maximaal eenmaal per 60 seconden, behalve wanneer een gewijzigde monitorconfiguratie onmiddellijk beoordeeld moet worden. De controle wordt vóór een mogelijke pauze-return in het trage pad aangeroepen.

Alleen de eerste `batteryCount` slots tellen mee. SOC moet een eindig getal tussen 0 en 100 zijn, daadwerkelijk ontvangen, met een positieve ontvangsttijd die niet in de toekomst ligt en maximaal 10 minuten oud is. De termijn sluit aan op de bestaande diagnostische SOC-versheidsgrens.

`updateBatterySocInput()` verwerkt Flow- en API-ontvangsten gelijk. Identieke waarden verversen hun bestaande ontvangsttijdstempel. Zij vragen geen volledige EMS-berekening, contextberekening of planninginvalidatie aan. Dubbele Flow/API-aanlevering veroorzaakt daardoor geen dubbele regelberekening.

Een ontvangstgat wordt ook herkend wanneer nieuwe data vlak voor de volgende monitorcheck binnenkomt. Ontbrekende/verouderde data geeft monitorstatus `unknown`, niet `healthy`. Er worden geen nieuwe onbalansmeldingen uit verouderde waarden verstuurd. Na inputherstel begint de wachttijd opnieuw.

Na een herstart beginnen de ontvangstgegevens opnieuw. Het uur wordt niet over een periode zonder draaiende app of geldige inputs heen aangenomen; de ingestelde wachttijd begint zodra alle SOC-inputs weer beschikbaar zijn. Een dan al aanwezige constante afwijking wordt nu wel gedetecteerd.

## 3. Vier batterijen geconfigureerd, één zonder SOC

De bestaande regeling sluit een batterij zonder sinds de appstart ontvangen bruikbare SOC al uit van de verdeling. Dat gedrag is niet aangepast. Wanneer bij vier batterijen één SOC ontbreekt, blijft haar commando 0 W en kunnen de andere drie het gevraagde vermogen verwerken volgens de bestaande regels.

De widgetwaarschuwing gebruikt de bestaande `batterySocMissing`-melding, nu met de tekst:

> Batterij X uitgeschakeld wegens ontbrekende SOC — controleer de SOC-Flow.

Zodra voor andere geconfigureerde batterijen al SOC beschikbaar is, wordt de ontbrekende batterij direct opgenomen in de waarschuwingenlijst. De algemene opstartgratie van andere inputs wordt niet veranderd. Als nog voor geen enkele batterij SOC is ontvangen, blijft het normale opstart-/wachtgedrag gelden.

Een nieuwe geldige SOC-ontvangst verwijdert de uitschakelmelding weer. De bestaande regeling kan die batterij vervolgens weer meenemen; deze correctie stuurt daarvoor geen apart commando of wijziging van strategie.

### Onderscheid met een eerder ontvangen maar verouderde SOC

De bestaande EMS-sturing is waardegebaseerd: een eerder ontvangen SOC blijft in gebruik als er geen nieuwere komt. Een gestopte Flow schakelt een batterij dus niet op zichzelf uit. Daarom blijft de bestaande tekst voor `batterySocOld` melden dat de SOC verouderd is en de laatste waarde nog wordt gebruikt. De widget noemt zo'n batterij niet ten onrechte uitgeschakeld.

Bij ontbrekende SOC van één van de vier batterijen is de spreidingsmonitor voor het volledige geconfigureerde stel `unknown`; de afzonderlijke ontbrekende-SOC-melding blijft zichtbaar. De drie beschikbare batterijen blijven werken. Er wordt geen gezonde balansstatus voor vier batterijen verondersteld op basis van slechts drie waarden.

## 4. Alarm, Flow en beide widgets

De bestaande Flow `battery_balance_warning` en zijn tokens `message`, `spread`, `baseline_spread`, `lowest_battery` en `highest_battery` blijven behouden. `baseline_spread` blijft diagnostische referentie-informatie, maar beslist niet langer of een al aanwezige afwijking gemeld mag worden.

`alarm_ems_balance` volgt de monitorstatus. De bestaande devicecode schrijft alleen gewijzigde capabilitywaarden. Een alarmsync wordt aanvullend alleen op een werkelijke balansalarmovergang aangevraagd.

`applyBalanceWarning()` houdt `warningText` en de statussuffix gelijk aan de actuele monitor. Het snelle pad haalt geen oude waarschuwingstekst meer terug uit het vorige resultaat. Herstel wist de tekst en het alarm. Bij doorlopende afwijking volgt geen nieuwe Flow per minuut. Na een volledige appherstart kan na de opnieuw vereiste wachttijd één nieuwe waarschuwing volgen.

De widget-API leverde `inputWarnings` al aan beide widgets, maar de nieuwe Visual Look-presentatie gaf deze lijst niet weer. De klassieke waarschuwingsteksten en hun bestaande vertalingen worden nu gedeeld via `inputWarningMessage()` en `widgetDiagnosticMessages()` en doorgestuurd in het bestaande statusbericht.

De nieuwe widget toont ontbrekende/verouderde SOC, P1, PV, forecasts, prijzen, EV-/HVAC-inputs, SOC-onbalans, veiligheidsreserve en fase-ontvangstwaarschuwingen uit dezelfde bestaande bronnen als de klassieke widget. Het waarschuwingenvak blijft zichtbaar wanneer de besliskaart ingeklapt is. Alle berichten worden als tekst weergegeven; een ongewijzigde lijst bouwt de DOM niet opnieuw op. Bij herstel wordt het vak gewist/verborgen. Er zijn geen extra statusverzoeken of timers.

De ontbrekende-batterijmelding en de algemene onbalansmelding zijn in Nederlands, Engels, Duits, Frans en Spaans bijgewerkt. Ook de volledige SOC-Flow-waarschuwingstekst heeft vertaaltemplates.

## 5. Hoog contrast in alle instellingen

De instellingenpagina heeft nu één expliciete contrastscope op de body. De stylesheet koppelt leesbare tekst aan ondoorzichtige achtergronden voor alle formulierblokken, niet alleen de standaard Homey-controls.

Dit dekt ook de onderdelen uit je screenshot: `TONEN`/`INKLAPPEN`, dagoverzicht-vinkjes, profielrijen, groepslegendes, uitklapteksten, kleurinstellingen, helderheidsschuifregelaars, uitgeschakelde pijltjes en overige eigen widgetcontrols. De eigen HVAC- en toelichtingspaletten zijn meegenomen.

De regels gebruiken voldoende specificiteit en expliciete tekstvulling om latere algemene Homey-themaregels te overtreffen. In `forced-colors` worden de bij elkaar horende systeemkleuren voor tekst, formulieren, knoppen en selectie gebruikt. De bewust transparante native input onder de bestaande custom checkboxindicator blijft behouden.

Het stylesheet heeft een nieuwe cacheverwijzing binnen 1.5.12 zodat de aangepaste CSS opnieuw kan worden opgehaald. Er is geen nieuwe gebruikersinstelling of themakeuze toegevoegd. De ingestelde kleurwaarden van widgetprofielen, hun zichtbaarheid en volgorde zijn niet aangepast.

### Contrastcontrole

De CSS-cascadecontrole bevat de daadwerkelijk opgebouwde widgetprofielen, alle instellingenlabels en nagebootste algemene Homey-themaregels die later worden geladen. De controle houdt rekening met `!important`, selectorspecificiteit, overerving, achtergronden en vijf themastanden. Dit is een controle van de CSS-cascade en kleurparen, geen fysieke smartphone- of browserrenderingstest.

| Stand | Tekstelementen gecontroleerd | Laagste contrast | Afwijkingen onder 7:1 |
|---|---:|---:|---:|
| dark | 3121 | 10.60:1 | 0 |
| light preference | 3121 | 10.60:1 | 0 |
| more contrast | 3121 | 10.60:1 | 0 |
| forced dark | 3121 | 16.82:1 | 0 |
| forced light | 3121 | 10.86:1 | 0 |

Er zijn 1.297 labels in de actuele instellingenpagina meegenomen. Een afzonderlijke functionele test controleert 108 werkelijk opgebouwde widget-vinkjeslabels over Compact, Medium en Full, plus gekoppelde achtergronden en behoud van profielwaarden. Deze test doet één bestaande profiel-GET en geen writes of extra requests.

## 6. Prestaties en beschermde sturing

De volledige `lib/ems-engine.js` is byte voor byte gelijk aan de aangeleverde v1.5.11 en aan de eerder geleverde v1.5.12. Alle engine-defaults zijn gelijk. Ook de overige batterij-, tarief-, forecast-, EV- en HVAC-stuurfuncties zijn niet aangepast. De wijzigingen zijn diagnostiek en presentatie.

In `app.js` blijven 6 `setInterval`-registraties, 22 `setTimeout`-registraties, 0 `addEventListener`-registraties en 1 `.on`-registratie aanwezig, exact zoals in v1.5.11. Ook alle andere gewijzigde runtimebestanden hebben geen extra timer-, listener- of Flow-registraties. Er zijn geen Modbus-verzoeken, apparaatpolling of permanente achtergrondprocessen toegevoegd.

De bestaande V8-fast-properties-regressietest voor de grote instellingencache slaagt. De monitor maakt gebruik van de bestaande instellingenmomentopname en ontvangsttijdstempels; ongewijzigde SOC vraagt geen EMS-herberekening aan. Widgetcontrast kost geen nieuwe JavaScript-cyclus.

## 7. Validatie

Uitgevoerd met Node.js 22.22.0 volgens de bestaande minimum-runtimevereiste; gerichte tests zijn ook met de beschikbare Node.js 24-runtime uitgevoerd. Dependencies en appversie zijn niet aanvullend verhoogd.

| Controle | Resultaat |
|---|---|
| Homey CLI-validatie op `publish`-niveau | Geslaagd |
| Brede syntax/JSON-controle | 377 JavaScript-bestanden, 5 inline scripts en 355 JSON-bestanden geldig |
| Permanente SOC-monitor | 23 scenariogroepen geslaagd |
| Vier batterijen, één ontbrekende SOC | Iedere slotpositie, normale/geoptimaliseerde verdeling, andere drie werken, herstel en onderscheid met oude SOC geslaagd |
| Ontbrekende-batterijtekst in beide widgets | 40 vergelijkingen in 5 talen geslaagd |
| Algemene widgetwaarschuwingenpariteit | 230 vertaalde tekst-/prioriteitscontroles geslaagd |
| Drie widgetprofielen en alle eigen vinkjeslabels | 108 controles geslaagd, profielwaarden behouden |
| Bestaande instellingen laden/opslaan | Geslaagd, geen nieuwe instellingen |
| Instellingencache, app-control en bestaande inputwaarschuwingen | Geslaagd |
| Timer-/listeneraudit en ongewijzigde engine | Geslaagd |
| ZIP-integriteit en afgebakende bestandswijzigingen | Geslaagd bij packaging |

De SOC-test bevat expliciet jouw combinatie van vier geldige SOC’s, een bij herstart al bestaande constante spreiding van exact 4 procentpunten, een oude verslechteringswaarde van 20 en een wachttijd van 60 minuten. Er volgt niets vóór het uur, precies één waarschuwing zodra het uur verstreken is en geen herhaling bij de volgende dertig minuutcontroles.

De ontbrekende-batterijtest controleert alle vier mogelijke ontbrekende slots, laden en ontladen en normale/geoptimaliseerde verdeling. Het ontbrekende slot krijgt 0 W en de som voor de andere drie blijft het gevraagde vermogen. De melding verdwijnt bij SOC-herstel. Verouderde maar eerder ontvangen SOC krijgt de aparte oude-SOC-melding.

### Brede regressieset

Release tests: 217/246 passed; 29 failed.

Eén van deze 29 fouten was een testassertie die de Nederlandse tekst “60 minuten” verwachtte terwijl de test-Homey op Engels staat en de nieuwe volledige vertaling “60 minutes” teruggeeft. De assertie is taalonafhankelijk gemaakt en de volledige SOC-suite is opnieuw geslaagd. Het resultaat inclusief deze gerichte hertest is **218 van 246 suites geslaagd**, met de onderstaande **28 bekende baselinefouten**.

Alle 28 resterende fouten komen ook voor in de ongewijzigde aangeleverde v1.5.11. Dezelfde baselinefouten zijn eerder afzonderlijk bevestigd met Node.js 22.22.0. Er zijn na deze gerichte hertest geen resterende nieuwe fouten vastgesteld. De volledige set is dus niet geheel groen; bestaande fouten zijn buiten deze gerichte opdracht niet aangepast.

Bestaande falende suites:

- `ev-recording-audit-1.2.4.test.js`
- `flow-keepalive-ui-1.2.39.test.js`
- `high-pv-settings-1.3.2.test.js`
- `injection-economics-ui-1.3.1.test.js`
- `injection-mode-1.3.1.test.js`
- `injection-target-status-1.3.1.test.js`
- `injection-ui-1.3.1.test.js`
- `localization-1.2.18.test.js`
- `night-options-ui-1.2.37.test.js`
- `performance-split-loop.test.js`
- `phase-reception-1.3.1.test.js`
- `savings-p1-fallback-1.5.4.test.js`
- `settings-help-1.2.37.test.js`
- `settings-startup.test.js`
- `strategy-settings-1.2.41.test.js`
- `visual-compact-header-1.5.4.test.js`
- `visual-look-1.5.4.test.js`
- `visual-look-light-dark-1.5.4.test.js`
- `visual-look-single-status-1.5.4.test.js`
- `visual-mobile-transparency-release-1.5.4.test.js`
- `visual-next-soc-goal-1.5.4.test.js`
- `visual-savings-all-history-noev-1.5.4.test.js`
- `visual-savings-rolling-1.5.4.test.js`
- `waf-peak-guard-1.2.40.test.js`
- `waf-presentation-ui-1.2.40.test.js`
- `widget-insights-lifecycle-1.2.1.test.js`
- `widget-translations-central-soc-1.5.9.test.js`
- `widget.test.js`

## 8. Gewijzigde bestanden en functies

| Bestand(en) | Gerichte wijziging |
|---|---|
| `app.js` | `updateBalanceHealth()`, gedeelde SOC-ontvangst, herstel/waarschuwingstekst, heartbeat/traag pad, diagnostische publicatie; blijvende ingestelde spreiding in plaats van verdere groei |
| `lib/input-warnings.js` | SOC-monitor als diagnostische gebruiker; directe ontbrekende-SOC-melding bij gedeeltelijk ontvangen batterij-inputs |
| `lib/ems-status-tags.js` | Algemene onbalanstekst zonder suggestie dat het verschil verder moet stijgen |
| `widgets/status/public/index.html` | Gedeelde waarschuwingsteksten en bestaande statusbridge naar Visual Look |
| `widgets/status/public/visual.html` | Leesbaar waarschuwingenvak en herstel zonder herbouw bij gelijke berichten |
| `settings/index.html` | Volledige contrastscope, cacheverwijzing, duidelijke bestaande tijd/drempellabels en behoud verborgen oude waarden |
| `settings/settings-contrast.css` | Contrast voor alle standaard en eigen instellingencontrols, inclusief systeemhoogcontrast |
| `settings/translations/{nl,en,de,fr,es}.json` | Monitorbeschrijving, bestaande instellingslabels en SOC-meldingtemplate |
| `locales/{nl,en,de,fr,es}.json` | Onbalans- en ontbrekende-batterijteksten |
| `.homeychangelog.json` | Geactualiseerde beschrijving 1.5.12 in vijf talen |
| Beide appmanifesten, package.json en package-lock.json | Reeds geautoriseerde versie 1.5.12; dependencies ongewijzigd |
| Vijf nieuwe `test/*1.5.12.test.js`-bestanden | SOC, instellingen, globale contrastdekking, algemene widgetwaarschuwingen en ontbrekende batterij |

## 9. Oplevering en beperkingen

De volledige bron-ZIP behoudt alle oorspronkelijke bestanden, de geautoriseerde correcties, de regressietests en dit verslag. Lokale onderzoeksbestanden, node_modules en tijdelijke buildmappen worden niet toegevoegd. De bestaande package-lock bepaalt de dependencies bij installatie/build via de gebruikelijke Homey CLI-werkwijze.

Geen fysieke Homey-installatie, publicatie of meting van een Homey-CPU-percentage is uitgevoerd. De uitvoeromgeving blokkeerde echte browserrendering; DOM, CSS-cascade, kleurparen en settingsopslag zijn functioneel en statisch gecontroleerd. Een praktijktest op de smartphone blijft de bevestiging van het werkelijke toestelthema.

De actuele SOC-ontvangst en bestaande widgetrefresh bepalen wanneer een fout zichtbaar wordt. De monitor gebruikt een minuutcadans; het alarm verschijnt bij de eerste evaluatie op of na de ingestelde duur, daarna in de widget bij haar gewone statusupdate. Er wordt geen afwezig tijdvak over een appherstart heen als betrouwbaar gemeten duur aangenomen.
