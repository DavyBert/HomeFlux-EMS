# HomeFlux EMS 1.5.15 — technisch verslag

Datum: 27–28 november 2026. Uitgangspunt: de laatst aangeleverde `HomeFlux-EMS-v1.5.14.zip`. Versie 1.5.15 volgt de laatste instructie over de aanvullende instellingenopslag. Node.js: **22.23.5**. Er is niets gepubliceerd of op een Homey geïnstalleerd.

## Resultaat

- **Netimport vermijden** toegevoegd voor Normaal en Piek, bij dynamische uur- en kwartierprijzen. Beide opties staan standaard uit, ook na een upgrade.
- De batterij gebruikt bij een geselecteerde prijscategorie de bestaande `avoid_import`-strategie, tot Safety SoC. Automatische reserves, batterijbesparing en nachtelijke doelhysterese blokkeren deze ontlading niet.
- Regulier gepland netladen wordt voor de geselecteerde categorie uitgesloten. Zonneoverschot en veiligheidsherstel blijven toegestaan.
- De aanvullende correctie is uitgevoerd: zonder Batterij sparen voor de actuele PV-situatie houdt de impliciete dynamische uitstelreserve de ontlading niet langer tegen. Daardoor is **lage PV: sparen / hoge PV: ontladen** mogelijk.
- Nieuwe instellingen staan in één aanvullende ManagerSettings-record per functionele categorie. De bestaande instellingen en hun platte RAM-object blijven intact.
- Klassieke widget, Visual Look en SoC-prognose volgen de effectieve strategie en ondergrens.

## 1. Afbakening en prioriteiten

De EV-, HVAC-, boiler-, Peak Guard- en Phase Guard-regelmethoden zijn met de aangeleverde 1.5.14 vergeleken. Alle gecontroleerde methoden en 20 bijbehorende modules zijn identiek. De EV-controle afzonderlijk bevestigt 175 identieke EV-methoden en 12 EV-modules. De bredere telling deelt methoden met een guardnaam bij de guardgroep in en komt daardoor op een ander EV-subtotaal.

Alle **238 Flow-kaarten**, inclusief deprecated kaarten, blijven behouden. Alle bestaande `DEFAULTS`-sleutels en waarden zijn exact gelijk aan het uitgangspunt. De slogan en appbeschrijvingen zijn behouden; release notes staan in README en changelog, niet in de websitetekst. Manifesten en packagebestanden verschillen inhoudelijk alleen in de toegestane versie 1.5.15.

De batterijopties wijzigen geen gedeelde tariefmetadata zoals `tariff.avoidGridImport`, omdat andere regelkringen die metadata gebruiken. Alleen de batterij ontvangt een gefilterde laadcurve. De gedeelde oorspronkelijke prijscurve blijft ongewijzigd.

Handmatige modi, bestaande injectiemodi, ontbrekende prijsdata, veiligheidsherstel, technische vermogensgrenzen, guardinterventies en bestaande EV-ontlaadbescherming houden hun bestaande prioriteit. Bij Safety SoC wordt gewone ontlading gestopt. Onder Safety SoC blijft het bestaande herstelgedrag gelden.

## 2. Aanvullende opslag en RAM

De implementatie staat in `settings/supplementary-settings.js`. Persistente sleutel: **`supplementarySettings`**, via Homey ManagerSettings. Er is geen eigen bestandsschrijver of afzonderlijke opslag per parameter.

```json
{
  "version": 1,
  "dynamic": {
    "avoidGridImportNormal": false,
    "avoidGridImportPeak": false
  },
  "battery": {},
  "ev": {},
  "hvac": {},
  "boiler": {},
  "pv": {}
}
```

Er is één centrale RAM-configuratie: `configurationCache.legacy` verwijst naar het bestaande `settingsCache`-object; `configurationCache.additional` bevat de geneste aanvullende categorieën. Dit zijn verwijzingen, geen duplicaten van de oude circa duizend instellingen. De oude `getSettings()`-interface en de betekenis van bestaande sleutels blijven behouden. Alleen de batterij-runtime krijgt de twee benodigde effectieve booleans mee; deze worden niet als losse settings opgeslagen.

De aanvullende opslag wordt bij initialisatie één keer gelezen en daarna via de bestaande settingswijzigingsmelding bijgewerkt. Een inhoudelijk identieke melding behoudt de bestaande RAM-referentie en veroorzaakt geen herplanning. De waarden zijn standaard uit als de aanvullende record nog niet bestaat. Er worden bij initialisatie geen oude instellingen gemigreerd en geen nieuwe flat keys aangemaakt. Onbekende categorieën en aanvullende velden worden bij normalisatie en opslaan behouden.

Een echte wijziging maakt de batterijcontext en planning ongeldig, heft de bestaande planningswachttijd voor deze structurele wijziging op en vernieuwt de widgetinstellingenrevisie. De volgende normale berekening verwerkt de nieuwe keuze. Er zijn geen nieuwe timers, periodieke opslagreads of achtergrondtaken. Een actieve batterijreactietest wordt bij een externe wijziging volgens de bestaande veiligheidsprocedure gestopt. De laadtest-signature blijft gelijk.

**Node.js 22-controle:** een eerste platte toevoeging van twee velden liet deze specifieke startup-cache van 1020 naar 1022 eigen velden groeien en deed de bestaande `%HasFastProperties`-regressietest mislukken. Dat ontwerp is verwijderd vóór levering. De uiteindelijke platte cache blijft op **1020 velden**, met snelle eigenschappen, ook na een rebuild. Dit is een objectvormprobleem; het is geen limiet op de bestandsgrootte. De test is behouden en slaagt.

## 3. Beslislogica

`lib/dynamic-import-policy.js` bundelt de batterijkeuze en het filteren van laadvensters. De batterij-engine en de widgetprognose gebruiken dezelfde helperbron; een test controleert die bronovereenkomst. Het filterresultaat wordt per curve, publieke tariefindeling en instellingen gememoiseerd. Geen herberekening per widgetaanvraag of nieuwe regelinterval.

| Situatie | Effectieve ontlaadstrategie |
|---|---|
| Normaal/Piek, Netimport vermijden aan | `avoid_import`, gewone ondergrens Safety SoC |
| Normaal, optie uit en Batterij sparen uit voor actuele PV | Geen impliciete uitstelreserve; bestaande expliciete reserves en andere prioriteiten blijven gelden |
| Normaal, optie uit en Batterij sparen aan voor actuele PV | Bestaande besparing en toepasselijke uitstelreserve blijven gelden |
| Goedkoop/dal | Bestaande laad- en spaarstrategie |
| Vast contract of vaste tijdstarieven | Bestaande strategie |

Bij Netimport vermijden worden de maandreserve, zonkansreserve, forecast-/planningsreserve en dynamische uitstelreserve voor de gewone ontlading gepasseerd. De effectieve zonkansstatus meldt dan Netimport vermijden. Een eerder bereikt nachtelijk laaddoel kan de gewone ontlading niet stilzetten. Normale en maximale laadplanningen sluiten de geblokkeerde publieke prijscategorieën uit, ook wanneer de nachtplanner zelf een groter voordelig blok zou samenstellen.

**Belangrijke nuance:** Batterij sparen uit is minder ruim dan Netimport vermijden aan. Zonder Netimport vermijden blijven expliciet ingestelde maand- en zonkansreserves, normale laadvensters, nachtelijke hysterese en veiligheidsprocedures van toepassing. De correctie verwijdert de onbedoelde impliciete uitstelblokkade; zij schakelt geen expliciete bescherming uit. Een vervallen uitstelreserve wordt niet meer als actieve spaarreserve in de beslisstatus gepresenteerd.

## 4. Instellingen en widgets

De nieuwe keuzes staan bovenaan Normaal en Piek. Er is geen keuze bij Goedkoop. Conflicterende instellingen binnen dezelfde prijscategorie worden visueel gedimd en uitgeschakeld; de opgeslagen waarden blijven behouden. De selectie van het aantal dure uren blijft bedienbaar. Uitschakelen van Netimport vermijden herstelt de oorspronkelijke bedienbaarheid en de bestaande onderlinge voorwaarden van Batterij sparen.

De gevraagde tooltip is letterlijk opgenomen in het Nederlands en vertaald in Engels, Duits, Frans en Spaans. De effectieve modus gebruikt de bestaande vertaling van Netimport vermijden. De ontlaadondergrens is eveneens in vijf talen beschikbaar. De klassieke widget vervangt bij deze modus het conflicterende doellabel door de effectieve ondergrens; Visual Look toont deze onder SoC. De relevante cachehandtekeningen bevatten de keuze.

De prognose blokkeert regulier netladen in de gekozen categorie, gebruikt Safety SoC en passeert dezelfde automatische reserves. Zonder deze optie is de prognoseregel voor de uitstelreserve eveneens gekoppeld aan de actuele PV-besparingskeuze. Er is geen extra polling toegevoegd.

## 5. Onderzoek vroegere optie Grote batterij

De beschikbare bronbundels 1.3.1, 1.5.4, 1.5.5 en de aangeleverde 1.5.14 zijn onderzocht en met dezelfde vereenvoudigde enginesituatie afgespeeld. Er is geen volledige gitgeschiedenis beschikbaar; het exacte verwijderingscommit is dus niet vastgesteld.

In de onderzochte 1.3.1 heette de sleutel `dynamicUseBatteryNormalHours`. De instellingstekst was “Batterij ook tijdens normale prijsuren gebruiken”, met een toelichting voor grotere batterijen. Na de toenmalige spaar- en laadprioriteiten koos de optie tussen zonnestroom opvangen en zelfverbruik tijdens Normaal. Zij schakelde toen niet alle veiligheids- en reserveringsregels uit.

In 1.5.4, 1.5.5 en 1.5.14 gebruikt de runtime deze oude sleutel niet meer. De hoge-PV-keuzes staan in 1.5.4 al standaard aan; standaard Batterij sparen kan dus afzonderlijk ander gedrag verklaren. De aangeleverde 1.5.14 bevat geen zichtbare Grote batterij-optie en geen operationeel gebruik van deze sleutel.

Vanaf de onderzochte 1.5.5 wordt de uitstelreserve tijdens Normaal echter toegepast zonder de actuele Battery Save-keuze te controleren. Dat is reproduceerbaar en is de hier gecorrigeerde regressie.

Historische replay: 50% SoC, 1500 W huisafname, Safety SoC 20%, impliciete uitstelreserve 65%, gewone laadkeuze en besparing uit, geen expliciete reserve. Zowel lage als hoge PV-voorspelling zijn getest.

| Onderzochte bron | Oude optie uit | Oude optie aan |
|---|---|---|
| 1.3.1 | 0 W, ondergrens 100% | 1500 W, ondergrens 20% |
| 1.5.4 | 1500 W, ondergrens 20% | 1500 W, ondergrens 20% |
| 1.5.5 Smart Dynamic Charging | 0 W, ondergrens 65% | 0 W, ondergrens 65% |
| Aangeleverde 1.5.14 | 0 W, ondergrens 65% | 0 W, ondergrens 65% |
| Gecorrigeerde 1.5.15 | 1500 W, ondergrens 20% | 1500 W, ondergrens 20% |

De oude sleutel wordt niet opnieuw ingevoerd, niet gemigreerd naar Netimport vermijden en niet automatisch gewist uit eventueel aanwezige opslag. Een upgrade met deze oude sleutel op true laat beide nieuwe keuzes nog steeds uit. **De fout kan het gemelde soort gedrag verklaren, maar Gerrits specifieke installatie is zonder zijn instellingen en logs niet als oorzaak bevestigd.**

## 6. Simulaties en regressies

De simulaties gebruiken de werkelijke `lib/ems-engine.js`. In de app-integratietest worden Homey-I/O en tijd gemodelleerd; planning, batterijbeslissing, publicatie en widget-API zijn productiecode.

| Controle | Resultaat |
|---|---|
| Volledige release-run, inclusief alle 255 bestaande suites en 5 nieuwe | 260/260, 0 mislukt |
| Brede dynamische matrix | 9 groepen, 1134 vergelijkingen, inclusief 1000 deterministische baselinevergelijkingen |
| Verplichte 50% / 70% / 1500 W-situatie | Normaal, uur en kwartier: 1500 W ontladen, gewone ondergrens 20%, ondanks actief nachtelijk doel en uitstelreserve |
| Safety SoC bereikt / onderschreden | Geen gewone ontlading op de grens; bestaand veiligheidsherstel eronder |
| Zonneoverschot | -1200 W batterijcommando bij 1200 W overschot, terwijl Netimport vermijden actief is |
| Technische vermogensgrens | 1000 W begrenzing blijft gelden bij 1500 W huisafname |
| Lage/hoge PV en actieve besparing | Netimport vermijden passeert beide; zonder deze optie werkt lage PV sparen / hoge PV ontladen |
| Maand-, zonkans-, forecast- en uitstelreserve | Ingeschakeld in de matrix; Netimport vermijden gebruikt Safety SoC |
| Nachtelijk bereikt doel / hysterese | Ontlading blijft toegestaan met Netimport vermijden |
| Categorieovergangen en onafhankelijke schakelaars | Goedkoop, normaal en duur; beide opties afzonderlijk en samen |
| Oude Grote batterij true/false | Geen invloed in nieuwe runtime; geen automatische activering |
| Migratie en restart | Bestaande waarden behouden, defaults uit, nieuwe keuze herstelt na herstart |
| Bestaande fixed/TOU-regressie | 360 TOU-vergelijkingen, 16 dynamische vergelijkingen en 8 echte apptraces; identieke vaste strategie |
| Laadstrategiecontrole | 18 groepen, 270 baselinevergelijkingen |
| Prognose | 8 volledige trajecten tegen de engine, uur/kwartier, normaal/piek, maandreserve aan/uit; afwijking <0,01 procentpunt SoC |
| Aanvullende prognoseregel | 4 lage-/hoge-PV-gevallen met automatische uitstelreserve |
| Nieuwe instellingen-UI | Load/save en waardebehoud, vijf talen, uur en kwartier |
| Nieuwe appintegratie | 8 echte context-/Flow-/API-ketens, plus effectieve widgetondergrens in vijf talen |
| Cache-invalidation | 8 externe wijzigingen, beide widgets direct bijgewerkt, identieke meldingen genegeerd |
| Signature en compatibiliteit | Laadtest-signature ongewijzigd; oude defaults en Flow-kaarten behouden |
| Homey-validatie | CLI 4.4.0, Node 22, `app validate --level=publish`: geslaagd |

Voor het concrete nachtvoorbeeld is naast de basisreproductie met een nominale doelwaarde van 70% en een door SDC verlaagd effectief doel ook expliciet een enginegeval getest waarin het **effectieve** nachtelijke laaddoel én de uitstelreserve beide 70% zijn. De batterij op 50% compenseert ook dan 1500 W tot de geldende veiligheidsgrens.

De baselinevergelijkingen met uitgeschakelde nieuwe opties laten de bedoelde uitstelreserve-correctie bewust buiten hun gelijkheidsverwachting. Die correctie heeft afzonderlijke tests; er wordt dus niet beweerd dat fout gedrag uit 1.5.14 behouden blijft.

De enige aangepaste bestaande regressietest is de bronhash van het prognosegebied in `widget-translations-central-soc-1.5.9.test.js`: dat gebied is met toestemming functioneel gewijzigd en wordt aanvullend tegen de echte engine gecontroleerd. De cachetest en de bestaande key-count-test zijn ongewijzigd behouden. De eerste testfouten door de twee platte keys zijn opgelost door het ontwerp aan te passen, niet door de CPU-controle te verzwakken.

## 7. CPU-impact

Er zijn geen nieuwe periodieke taken, instellingenreads in de regelkring of afzonderlijke widgetberekeningen toegevoegd. De categoriekeuze is een constante vergelijking. Curvefiltering gebeurt bij de bestaande planningsvoorbereiding en hergebruikt een memo. De bestaande centrale widgetstatuscache blijft actief.

Hostbenchmark, Node 22.23.5, vier batterijen, voorbereide regelcontext, 12.000 engine-evaluaties per sample; mediaan van drie samples:

| Variant | CPU-tijd per 12.000 evaluaties |
|---|---:|
| Aangeleverde 1.5.14 | 956.269 ms |
| 1.5.15, nieuwe opties uit | 978.303 ms |
| 1.5.15, nieuwe opties aan | 1006.354 ms |

Alle samples produceren dezelfde vermogenschecksum. De meting loopt op een ontwikkelhost en bevat meetvariatie, mede door gelijktijdige regressietests. Dit is geen voorspelling van een exact Homey-CPU-percentage en geen onderbouwing voor een algemene snelheidswinst. Het gemeten verschil voor de uitstand is in deze steekproef +1.84 microseconden per evaluatie ten opzichte van de baseline. De structurele winst is dat de bestaande cache snel blijft en er geen extra periodieke werklast ontstaat.

Een aparte opslagcontrole doet 12.000 bestaande `getSettings()`-lezingen plus aanvullende RAM-toegang: **nul persistente reads, nul writes en nul extra timers**. De Node 22-cachevormtest is eveneens geslaagd.

## 8. Levering en grenzen van de controle

De ZIP bevat de volledige appbron met README, release notes in vijf talen, alle bestaande tests, de nieuwe tests en `validation/dynamic-import-1.5.15/` met logbestanden, historische replay en CPU-resultaten. Gegenereerde oude validatiebestanden die tests herschrijven zijn teruggezet; nieuwe resultaten staan in hun eigen map. `node_modules` en `.homeybuild` worden niet meegeleverd. Installeren en valideren kan via de normale Homey-werkwijze onder Node.js 22.

De Homey-validatie geeft uitsluitend de bestaande melding dat de API-permissie een uitgebreidere publicatiereview kan vragen. Er is geen fysieke batterij of Homey bestuurd en er is geen duurmeting op Homey uitgevoerd. Widget- en instellingencontroles zijn DOM-tests; pixelweergave op fysieke dashboards is niet handmatig gecontroleerd.

Bron-ZIP SHA-256: `401fded7888a40df13996efb7a271a1779cfcbc0740788d539b76347e3f8e5eb`.
