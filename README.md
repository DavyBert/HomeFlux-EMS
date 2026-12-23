# HomeFlux EMS

**Your energy, managed differently**

HomeFlux EMS manages home batteries around your tariff, PV forecast, self-consumption and grid limits. Connect your hardware through Homey Flow cards. EV charging, HVAC and boiler control are optional.

1. Configure battery capacity, power limits, energy contract and Peak Guard in Settings.
2. Supply grid power, PV power, battery SoC and PV forecasts through Flow. Select and connect your price sources for dynamic contracts.
3. Connect the battery output Flows, complete the charge test and enable EMS output.

Use the ⓘ icons in Settings for explanations. Existing and deprecated Flow cards remain supported.

[Configuration and Flow cards](https://github.com/DavyBert/HomeFlux-EMS/discussions/3)

### EMS-widget · Visual Look-profielen (1.5.4)

De EMS-statuswidget heeft een keuze **Visual Look aan/uit** en **Profiel: Compact, Medium of Full**. Bewerk de drie profielen via **HomeFlux EMS → Instellingen → EMS-widget**: positie (pijlen), tonen/verbergen, standaard inklappen, achtergrond, kaarten en optionele onderdeelkleuren, apart voor licht/donker. Standaardkleuren, een kleurkiezer en eigen HEX zijn beschikbaar. Klik **Profiel opslaan**; open daarna het dashboard opnieuw.

De drie profielen worden gezamenlijk opgeslagen onder de afzonderlijke private Homey-sleutel `_emsVisualWidgetProfilesV1`. Dit is **niet** onderdeel van `getSettings()` en triggert geen EMS-regel- of planningsupdate. Alle dashboardwidgets die hetzelfde profiel selecteren, gebruiken dezelfde configuratie. Klassieke tekstwidgetinstellingen blijven beschikbaar en ongewijzigd; de oudere afzonderlijke Visual Look-widget blijft voor bestaande dashboards bestaan. Bestaande per-widget opgeslagen Visual Look-indelingen worden niet automatisch overgenomen.

Tik op een HVAC- of EV-kaart voor alle status-, planning- en bevestigingsdetails. De compacte kaarten behouden hun bestaande indeling. Een gestreept accent toont een nog niet bevestigde HVAC-opdracht of een afwijking tussen EV-laadrecht en gemeten activiteit. Alleen bevestigde PV-werking krijgt een groen accent. De EV-regelkring is ongewijzigd.

## Release notes — 1.5.13

**NL** — Handmatige nominale elektrische HVAC-vermogens voor verwarmen en koelen, met behoud van aangeleerde waarden. HVAC-leren kan ook bij directe sturing en geeft sneller een betrouwbare voorlopige schatting. Gedeelde HVAC-zones verstoren geen bronmeting en tellen eenmaal. Duidelijkere leerdiagnostiek. EV-metingen ongewijzigd. De EMS-statuswidget deelt een centrale statuscache tussen de klassieke en Visual Look-weergaven. Dit beperkt herhaalde statusberekeningen op meerdere dashboards, met afzonderlijke historie- en planningsupdates per widget.

**EN** — Manual nominal electrical HVAC power for heating and cooling, retaining learned values. HVAC learning also works with direct control and provides a safe provisional estimate sooner. Shared HVAC zones do not reset source measurements and count once. Clearer learning diagnostics. EV measurements unchanged. The EMS Status widget shares a central status cache between classic and Visual Look views, reducing repeated status calculations across dashboards while retaining per-widget history and planning updates.

**FR** — Puissances électriques nominales HVAC manuelles en chauffage et refroidissement, avec conservation des valeurs apprises. Apprentissage HVAC aussi en commande directe et estimation provisoire fiable plus rapide. Les zones HVAC partagées ne réinitialisent pas la mesure de la source et comptent une seule fois. Diagnostic d’apprentissage plus précis. Mesures EV inchangées. Le widget EMS Status partage un cache d’état central entre les vues classique et Visual Look, ce qui réduit les calculs répétés sur plusieurs tableaux de bord tout en conservant les mises à jour d’historique et de planification propres à chaque widget.

**DE** — Manuelle elektrische HVAC-Nennleistungen für Heizen und Kühlen bei Erhalt gelernter Werte. HVAC-Lernen auch bei direkter Steuerung mit schnellerer zuverlässiger vorläufiger Schätzung. Gemeinsame HVAC-Zonen setzen die Quellenmessung nicht zurück und zählen einmal. Klarere Lerndiagnostik. EV-Messungen unverändert. Das EMS-Status-Widget nutzt einen zentralen Statuscache für die klassische und die Visual-Look-Ansicht. Dadurch werden wiederholte Statusberechnungen auf mehreren Dashboards reduziert, während Verlaufs- und Planungsupdates je Widget erhalten bleiben.

**ES** — Potencias eléctricas nominales HVAC manuales para calefacción y refrigeración, conservando los valores aprendidos. Aprendizaje HVAC también con control directo y estimación provisional fiable más rápida. Las zonas HVAC compartidas no reinician la medición de la fuente y cuentan una sola vez. Diagnóstico de aprendizaje más claro. Mediciones EV sin cambios. El widget EMS Status comparte una caché de estado central entre las vistas clásica y Visual Look, lo que reduce los cálculos repetidos en varios paneles y mantiene las actualizaciones de historial y planificación de cada widget.

## Release notes — 1.5.10

**NL** — De SOC-prognose van de EMS Status-widget volgt het actieve EMS-laadplan correct tijdens normaal, maximaal en geforceerd laden en berekent daarna het verdere verloop volgens de tariefregels.

**EN** — The EMS Status widget SoC forecast correctly follows the active EMS charging plan during standard, maximum-power and forced charging, then projects the subsequent course according to the tariff rules.

**FR** — La prévision du SoC du widget EMS Status suit correctement le plan EMS actif pendant la charge standard, à puissance maximale et forcée, puis calcule la suite selon les règles tarifaires.

**DE** — Die SoC-Prognose des EMS-Status-Widgets folgt beim normalen, maximalen und erzwungenen Laden korrekt dem aktiven EMS-Ladeplan und berechnet den weiteren Verlauf anhand der Tarifregeln.

**ES** — La previsión del SoC del widget EMS Status sigue correctamente el plan EMS activo durante la carga normal, a potencia máxima y forzada, y calcula después su evolución según las reglas tarifarias.

## Release notes — 1.5.9

**NL** — Volledige meertalige ondersteuning voor de nieuwe EMS Status-widget.
Centrale batterij-SOC-historiek, gedeeld tussen alle widgets.
Optionele brede grafiek met schaalbadges en WAF-waarde groot in bijpassende kleur (standaard aan). PV-balken beginnen per dag opnieuw; bevestigde EMS-laadstroken blijven zichtbaar boven widgetschattingen.
Brede grafiek standaard aan na upgrade. Compacte tijdlabels met een vaste kleinere lettergrootte, om de drie uur voor een dagweergave en om de zes uur voor langere tijdlijnen, instelbaar op 24 uur of AM/PM en zonder M bij het eindlabel.

**EN** — Full multilingual support for the new EMS Status widget.
Central battery SoC history shared by all widgets.
Optional full-width chart with scale badges and a prominent WAF value in its matching color (enabled by default). PV bars restart each day; confirmed EMS charging strips remain visible above widget estimates.
Full-width chart enabled after upgrading. Compact labels with a fixed smaller font, every three hours for a daily view and every six hours for longer timelines, with 24-hour or AM/PM format and no M at the final label.

**FR** — Prise en charge multilingue complète du nouveau widget EMS Status.
Historique central du SoC de la batterie, partagé par tous les widgets.
Graphique pleine largeur optionnel avec échelles et valeur WAF en grand dans sa couleur correspondante (activée par défaut). Les barres PV repartent chaque jour ; les plages EMS confirmées restent visibles au-dessus des estimations du widget.
Graphique pleine largeur activé après la mise à jour. Repères compacts avec une police fixe plus petite, toutes les trois heures pour une journée et toutes les six heures pour les périodes plus longues, au format 24 heures ou AM/PM, sans M au dernier repère.

**DE** — Vollständige mehrsprachige Unterstützung für das neue EMS-Status-Widget.
Zentraler Batterie-SoC-Verlauf, gemeinsam für alle Widgets.
Optionales Diagramm in voller Breite mit Skalenanzeigen und großem WAF-Wert in passender Farbe (standardmäßig aktiviert). PV-Balken beginnen jeden Tag neu; bestätigte EMS-Ladezeiten bleiben über Widget-Schätzungen sichtbar.
Diagramm in voller Breite nach dem Upgrade aktiviert. Kompakte Zeitangaben mit fester kleinerer Schriftgröße, alle drei Stunden in der Tagesansicht und alle sechs Stunden bei längeren Zeiträumen, wahlweise 24 Stunden oder AM/PM und ohne M am letzten Zeitwert.

**ES** — Soporte multilingüe completo para el nuevo widget EMS Status.
Historial central del SoC de la batería, compartido por todos los widgets.
Gráfico opcional a todo el ancho con escalas y valor WAF destacado con su color correspondiente (activado por defecto). Las barras FV se reinician cada día; las franjas EMS confirmadas permanecen visibles sobre las estimaciones del widget.
Gráfico a todo el ancho activado tras actualizar. Etiquetas compactas con una fuente fija más pequeña, cada tres horas en la vista diaria y cada seis horas en periodos más largos, en formato de 24 horas o AM/PM y sin M en la etiqueta final.

## Release notes — 1.5.8

**NL** — De SOC-widgetprognose berekent toekomstige laadbehoefte opnieuw met de voorspelde SOC; een klein actueel laadplan begrenst de voorspelling niet meer.
Dag- en nachtdoelen, beschikbare laadcapaciteit en de bestaande dynamische uitstelvoorwaarden worden in de prognose gevolgd.
Verbeterde voorspelling rond 07:00/17:00, ontbrekende prijsgegevens en zomer- en wintertijd. De werkelijke EMS-regeling blijft ongewijzigd.

**EN** — The SoC widget forecast recalculates future charging needs from the predicted SoC; a small current charging plan no longer caps the forecast.
The projection follows day/night targets, available charging capacity and the existing dynamic charging deferral conditions.
Improved forecasts around 07:00/17:00, missing price data and daylight-saving transitions. Actual EMS control remains unchanged.

**FR** — La prévision SoC du widget recalcule les besoins futurs à partir du SoC prévu ; un petit plan actuel ne limite plus la prévision.
La projection respecte les objectifs jour/nuit, la capacité de recharge disponible et les conditions existantes de report dynamique.
Prévision améliorée autour de 07:00/17:00, des prix manquants et des changements d’heure. La régulation EMS réelle reste inchangée.

**DE** — Die SoC-Widget-Prognose berechnet den künftigen Ladebedarf aus dem vorhergesagten SoC neu; ein kleiner aktueller Ladeplan begrenzt die Prognose nicht mehr.
Die Vorschau berücksichtigt Tages- und Nachtziele, verfügbare Ladeleistung und die bestehenden Bedingungen für dynamischen Ladeaufschub.
Verbesserte Prognose bei 07:00/17:00, fehlenden Preisen und Zeitumstellungen. Die tatsächliche EMS-Regelung bleibt unverändert.

**ES** — La previsión SoC del widget recalcula la carga futura a partir del SoC previsto; un pequeño plan actual ya no limita la previsión.
La proyección sigue los objetivos de día/noche, la capacidad de carga disponible y las condiciones existentes de aplazamiento dinámico.
Previsión mejorada alrededor de las 07:00/17:00, con precios ausentes y cambios de hora. El control EMS real no cambia.

## Release notes — 1.5.7

**NL** — Zelfstandige SoC-prognose op basis van energiestromen, met toekomstige laadvensters en onderscheid tussen bestaande EMS-plannen en widgetschattingen.
Compact uitgelijnd dagoverzicht en laadplan, met contractafhankelijke tarieflegenda.
Gedeelde P1-huisverbruikshistoriek met tijdgewogen vijfminutenmetingen en incrementele updates.
Hergebruik van prognosegegevens en compacte planningssnapshots vermindert herhaalde widgetverwerking.

**EN** — Independent energy-based SoC forecast with future charging windows and a clear distinction between existing EMS plans and widget estimates.
Compact aligned daily overview and charging values, with contract-specific tariff legends.
Shared P1 house-load history with time-weighted five-minute samples and incremental updates.
Cached forecast inputs and compact planning snapshots reduce repeated widget processing.

**FR** — Prévision SoC indépendante fondée sur les flux d’énergie, avec fenêtres de charge futures et distinction entre plans EMS existants et estimations du widget.
Vue journalière et valeurs de charge compactes et alignées, avec légende tarifaire adaptée au contrat.
Historique partagé de consommation P1, moyennes pondérées sur cinq minutes et mises à jour incrémentales.
Réutilisation des données de prévision et instantanés de planification compacts pour réduire les traitements répétés.

**DE** — Eigenständige SoC-Prognose aus Energieflüssen mit zukünftigen Ladefenstern und klarer Unterscheidung zwischen EMS-Plänen und Widget-Schätzungen.
Kompakte, ausgerichtete Tagesübersicht und Ladewerte mit vertragsabhängiger Tariflegende.
Gemeinsamer P1-Hausverbrauchsverlauf mit zeitgewichteten Fünf-Minuten-Mittelwerten und inkrementellen Updates.
Zwischengespeicherte Prognosedaten und kompakte Planungsschnappschüsse reduzieren wiederholte Widget-Verarbeitung.

**ES** — Previsión SoC independiente basada en flujos de energía, con futuras ventanas de carga y distinción entre planes EMS y estimaciones del widget.
Resumen diario y valores de carga compactos y alineados, con leyenda de tarifas según el contrato.
Historial compartido de consumo P1 con medias ponderadas de cinco minutos y actualizaciones incrementales.
Reutilización de datos de previsión e instantáneas de planificación compactas para reducir el procesamiento repetido.

## Release notes — 1.5.6

**NL** — Visual Look-widget: volledige EV-historiek komt mee in hetzelfde statuspakket als de woningsavings, voor alle periodes en ingestelde EV’s. Zonnevoordeel, netkosten en laadenergie worden rechtstreeks ingelezen, zonder aparte EV-opvraging.

**EN** — Visual Look widget: complete EV history is included in the same status snapshot as house Savings, for all periods and configured EVs. Solar savings, grid costs and charging energy are read directly without a separate EV request.

**FR** — Widget Visual Look : l’historique complet des VE est inclus dans le même statut que les économies de la maison, pour toutes les périodes et tous les VE configurés. Valeurs solaires, coûts réseau et énergie sont lus directement, sans requête VE séparée.

**DE** — Visual-Look-Widget: Der vollständige EV-Verlauf wird für alle Zeiträume und eingerichteten Fahrzeuge im selben Statuspaket wie die Hauseinsparungen geliefert. Solarvorteil, Netzkosten und Ladeenergie werden ohne separate EV-Abfrage direkt eingelesen.

**ES** — Widget Visual Look: el historial completo de los VE llega en la misma instantánea de estado que el ahorro del hogar, para todos los periodos y vehículos configurados. El ahorro solar, los costes de red y la energía se leen directamente sin otra solicitud de VE.

## Release notes — 1.5.5

**NL** — Dynamische uur- en kwartierprijzen: netladen voor het ochtend- en avonddoel kan worden uitgesteld naar aantoonbaar goedkopere uren.
Bij dure tussenliggende uren blijft batterijreserve voorzien. Alle contracttypes starten de dagplanning op het ingestelde ochtenddoelmoment, ook zonder ontvangen PV-productie. De veiligheidsregeling blijft behouden. De resterende minuten van het actuele goedkope uur of kwartier blijven meetellen voor de laadspreiding.

**EN** — Dynamic hourly and 15-minute tariffs: grid charging for morning and evening targets may be deferred to demonstrably cheaper hours.
Battery reserve is provided for intervening expensive periods. All contract types start daytime planning at the configured morning target time, even without received PV production. Safety controls remain unchanged. The remaining minutes of the current cheap hour or quarter-hour stay available for charge spreading.

**FR** — Tarifs dynamiques horaires et au quart d’heure : la recharge réseau peut être reportée après les objectifs matin et soir si les heures suivantes sont moins chères.
Une réserve batterie est prévue pour les périodes chères intermédiaires. Tous les contrats démarrent la planification de jour à l’heure cible du matin, même sans production photovoltaïque reçue. Les sécurités sont conservées. Les minutes restantes de l’heure ou du quart d’heure bon marché en cours restent disponibles pour répartir la recharge.

**DE** — Dynamische Stunden- und Viertelstundenpreise: Netzladen für Morgen- und Abendziele kann auf nachweislich günstigere Zeitfenster verschoben werden.
Für teure Zwischenzeiten wird Batteriereserve vorgesehen. Alle Vertragsarten starten die Tagesplanung zur eingestellten Morgenzielzeit, auch ohne empfangene PV-Produktion. Schutzfunktionen bleiben erhalten. Die verbleibenden Minuten der aktuellen günstigen Stunde oder Viertelstunde werden weiter für die Ladeverteilung berücksichtigt.

**ES** — Tarifas dinámicas por hora y cuarto de hora: la carga de red para los objetivos de mañana y tarde puede aplazarse a horas más baratas.
Se prevé una reserva de batería para los periodos caros intermedios. Todos los contratos inician la planificación diurna a la hora objetivo de la mañana, incluso sin datos de producción fotovoltaica. Se mantienen los controles de seguridad. Los minutos restantes de la hora o cuarto de hora barato actual siguen contando para distribuir la carga.

## Release notes — 1.5.4

**NL** — Nieuwe Visual Look in de EMS Status-widget: live energieoverzicht met SOC-prognose, tarieven, WAF en Savings.
Instelbare kleuren en transparantie per thema, met indicatie ‘Externe EMS’.

**EN** — New Visual Look in the EMS Status widget: live energy overview with SoC forecast, tariffs, WAF and Savings.
Custom colors and transparency for both themes, with an “Externe EMS” indicator.

**FR** — Nouveau Visual Look dans le widget EMS Status : bilan en direct, prévision SoC, tarifs et économies.
Couleurs et transparence par thème, avec indication « Externe EMS ».

**DE** — Neuer Visual Look im EMS Status Widget: Live-Energieübersicht, SoC-Prognose, Tarife und Einsparungen.
Farben und Transparenz je Design anpassbar, mit „Externe EMS“-Hinweis.

**ES** — Nuevo Visual Look en el widget EMS Status: energía en directo, previsión de SoC, tarifas y ahorros.
Colores y transparencia por tema, con indicador «Externe EMS».

## Release notes — 1.5.3

**NL** — Dynamische tarieven: de volgende tariefwisseling gebruikt de echte, datumgebonden prijzen van morgen. De actuele en volgende tarieven worden consistent weergegeven; zonder morgenprijzen wordt geen onjuiste volgende prijs getoond.

**EN** — Dynamic tariffs: the next tariff transition uses actual date-stamped prices for tomorrow. Current and upcoming tariffs are displayed consistently; no incorrect future price is shown when tomorrow prices are unavailable.

**FR** — Tarifs dynamiques : la prochaine transition utilise les prix réels datés de demain. Les tarifs actuels et suivants sont affichés de manière cohérente ; aucun prix futur incorrect ne s’affiche si ceux de demain sont indisponibles.

**DE** — Dynamische Tarife: Der nächste Tarifwechsel verwendet die tatsächlichen datierten Preise von morgen. Aktuelle und folgende Tarife werden konsistent angezeigt; wenn die Preise für morgen fehlen, wird kein falscher Folgepreis angezeigt.

**ES** — Tarifas dinámicas: el siguiente cambio de tarifa utiliza los precios reales fechados de mañana. Los precios actuales y siguientes se muestran de forma coherente; si faltan los precios de mañana, no se muestra un precio futuro incorrecto.

## Release notes — 1.5.2

**NL** — HVAC-prioriteit volgt de ingestelde controle-interval. Alleen een nieuwe, daadwerkelijke verwarmings- of koelstart kan één eerdere controle aanvragen zodra de laatste start oud genoeg is. Een reeds draaiende HVAC, PV-overschot zonder warmtevraag of een ongewijzigde wachtende aanvraag veroorzaakt geen extra controles. Het HVAC-regelinterval geldt nu per toestel. Na een werkelijk verzonden wijziging zijn vervolgacties gedurende 10 seconden direct mogelijk. Pas na 10 seconden zonder wijziging begint de ingestelde wachttijd. Identieke opdrachten herstarten die tijd niet en veiligheidsstops blijven onmiddellijk. Dynamische tarieven: de volgende tariefwisseling gebruikt de werkelijke, gedateerde prijzen van morgen in plaats van de prijzen van het begin van vandaag. De bestaande dagelijkse indeling, EV- en batterijplanning blijven behouden. Zonder morgenprijzen wordt geen volgende prijs verzonnen.

**EN** — HVAC priority follows the configured evaluation interval. Only a genuine new heating or cooling start can request one early check once the last start is old enough. Already running HVACs, PV surplus without heating demand and unchanged pending requests do not trigger repeated checks. The HVAC control interval now applies per device. After a successfully published change, follow-up actions are allowed immediately for 10 seconds. The configured wait starts only after 10 seconds without a change. Identical commands do not restart it, and safety stops remain immediate. Dynamic tariffs: the next tariff transition now uses actual date-stamped prices for tomorrow instead of repeating the start of today. Existing daily classification, EV and battery planning remain unchanged. Missing tomorrow prices are never invented.

**FR** — La priorité HVAC respecte l’intervalle de contrôle configuré. Seul un nouveau démarrage réel de chauffage ou de refroidissement peut demander un contrôle anticipé après le délai depuis le dernier démarrage. Les unités déjà actives, le surplus photovoltaïque sans demande et les demandes en attente inchangées ne relancent pas les contrôles. L’intervalle de réglage HVAC s’applique désormais à chaque appareil. Après une modification réellement envoyée, les actions suivantes sont immédiates pendant 10 secondes. L’attente configurée ne commence qu’après 10 secondes sans modification. Les commandes identiques ne relancent pas ce délai et les arrêts de sécurité restent immédiats. Tarifs dynamiques : la prochaine transition utilise les prix réels datés de demain, au lieu de répéter les premiers prix d’aujourd’hui. Le classement quotidien et la planification VE/batterie restent inchangés. Aucun prix futur n’est inventé si ceux de demain manquent.

**DE** — Die HVAC-Priorität folgt dem eingestellten Prüfintervall. Nur ein tatsächlicher neuer Heiz- oder Kühlstart darf nach Ablauf der Wartezeit seit dem letzten Start eine vorzeitige Prüfung auslösen. Laufende HVACs, PV-Überschuss ohne Wärmebedarf und unveränderte wartende Anfragen lösen keine wiederholten Prüfungen aus. Das HVAC-Regelintervall gilt nun je Gerät. Nach einer tatsächlich gesendeten Änderung sind Folgeaktionen 10 Sekunden lang sofort möglich. Erst nach 10 Sekunden ohne Änderung beginnt die eingestellte Wartezeit. Identische Befehle starten sie nicht neu; Sicherheitsabschaltungen bleiben sofort wirksam. Dynamische Tarife: Der nächste Tarifwechsel nutzt die tatsächlichen datierten Preise von morgen, statt den Tagesanfang von heute zu wiederholen. Die tägliche Einstufung sowie EV- und Batterieplanung bleiben unverändert. Fehlende Preise für morgen werden nicht erfunden.

**ES** — La prioridad HVAC sigue el intervalo de evaluación configurado. Solo un nuevo arranque real de calefacción o refrigeración puede solicitar una comprobación anticipada si ha transcurrido el plazo desde el último arranque. Las unidades ya activas, el excedente fotovoltaico sin demanda y las solicitudes pendientes sin cambios no provocan comprobaciones repetidas. El intervalo de control HVAC se aplica ahora por dispositivo. Tras un cambio realmente enviado, se permiten acciones posteriores inmediatas durante 10 segundos. La espera configurada comienza solo después de 10 segundos sin cambios. Los comandos idénticos no la reinician y las paradas de seguridad siguen siendo inmediatas. Tarifas dinámicas: el siguiente cambio usa los precios reales fechados de mañana, en lugar de repetir los del comienzo de hoy. Se mantienen la clasificación diaria y la planificación de VE y batería. Si faltan precios de mañana, no se inventan.

## Release notes — 1.5.1

**NL** — HVAC-prioriteit: een nieuwe startvraag wordt meteen beoordeeld als er sinds de appstart nog geen prioriteitsstart was of de ingestelde wachttijd sinds de laatste echte start verstreken is. Een controle zonder start verlengt de wachttijd niet.

**EN** — HVAC priority: a new start request is assessed immediately if no priority start has occurred since app startup or the configured interval since the last actual start has elapsed. A check without a start does not extend the wait.

**FR** — Priorité HVAC : une nouvelle demande de démarrage est évaluée immédiatement si aucun démarrage prioritaire n’a eu lieu depuis le lancement ou si l’intervalle configuré depuis le dernier démarrage effectif est écoulé. Un contrôle sans démarrage ne prolonge pas l’attente.

**DE** — HVAC-Priorität: Eine neue Startanforderung wird sofort geprüft, wenn seit dem App-Start noch kein priorisierter Start erfolgt ist oder das eingestellte Intervall seit dem letzten tatsächlichen Start abgelaufen ist. Prüfungen ohne Start verlängern die Wartezeit nicht.

**ES** — Prioridad HVAC: una nueva solicitud de arranque se evalúa de inmediato si no se ha producido un arranque prioritario desde el inicio o si ha transcurrido el intervalo configurado desde el último arranque real. Las comprobaciones sin arranque no prolongan la espera.

## Release notes — 1.3.6

**NL** — HVAC-vermogensleren gebruikt nu het actuele HomeFlux-batterijcommando of de laatst gerapporteerde externe EMS-waarde. Een aparte batterijvermogensmeting is niet langer vereist; wijzigingen tijdens het leren worden meegenomen.

**EN** — HVAC power learning now uses the current HomeFlux battery command or the latest external EMS report. A separate battery power measurement is no longer required; changes during learning are taken into account.

**FR** — L'apprentissage de la puissance HVAC utilise désormais la commande batterie HomeFlux actuelle ou la dernière valeur transmise par l’EMS externe. Une mesure de puissance batterie distincte n’est plus nécessaire ; les changements pendant l’apprentissage sont pris en compte.

**DE** — Das HVAC-Leistungslernen verwendet jetzt den aktuellen HomeFlux-Batteriebefehl oder den zuletzt gemeldeten Wert des externen EMS. Eine separate Batterieleistungsmessung ist nicht mehr erforderlich; Änderungen während des Lernens werden berücksichtigt.

**ES** — El aprendizaje de potencia HVAC utiliza ahora la orden actual de batería de HomeFlux o el último valor comunicado por el EMS externo. Ya no requiere una medición independiente de potencia de batería; los cambios durante el aprendizaje se tienen en cuenta.

## Release notes — 1.4.5

**NL** — AutoTune: alle voorstellen ondersteunen nu automatisch beheren, nu toepassen of niet meer controleren. Beheerde parameters blijven zichtbaar en kunnen opnieuw handmatig worden gezet.

**EN** — AutoTune: every recommendation now supports auto-manage, apply now or do not check again. Managed parameters stay visible and can be switched back to manual.

**FR** — AutoTune : toutes les recommandations proposent désormais la gestion automatique, l’application immédiate ou l’arrêt du contrôle. Les paramètres gérés restent visibles et peuvent repasser en mode manuel.

**DE** — AutoTune: Alle Empfehlungen bieten jetzt automatische Verwaltung, sofortiges Anwenden oder keine weitere Prüfung. Verwaltete Parameter bleiben sichtbar und können wieder auf manuell gestellt werden.

**ES** — AutoTune: todas las recomendaciones permiten gestión automática, aplicar ahora o dejar de comprobar. Los parámetros gestionados permanecen visibles y pueden volver al modo manual.

## Release notes — 1.5.14

**NL** — HVAC-status volgt toestelfeedback en onderscheidt gevraagde, uitgestuurde en bevestigde toestand. Begrensde herhaalcommando’s bij niet-bevestigde HVAC-aan/uit-sturing; actieve HVAC-reservering blijft behouden tijdens uitschakeling. Visual Look toont permanente sturing, PV-voeding en extra HVAC-/EV-details. EV-laadstatus volgt gemeten activiteit; EV-regeling ongewijzigd. Betekenisvolle statuswijzigingen vernieuwen de gedeelde widgetcache.

**EN** — HVAC status follows device feedback and distinguishes desired, sent and confirmed states. Bounded retries for unconfirmed HVAC power commands retain active reservations during stopping. Visual Look shows permanent control, solar operation and expanded HVAC/EV details. EV charging status follows measured activity; EV control unchanged. Meaningful status changes refresh the shared widget cache.

**DE** — HVAC-Status folgt Geräterückmeldungen und unterscheidet gewünschte, gesendete und bestätigte Zustände. Begrenzte Wiederholungen unbestätigter HVAC-Schaltbefehle mit Lastreservierung beim Abschalten. Visual Look zeigt permanente Steuerung, Solarbetrieb und weitere HVAC-/EV-Details. EV-Ladeanzeige folgt gemessener Aktivität; EV-Regelung unverändert. Relevante Statusänderungen aktualisieren den gemeinsamen Widget-Cache.

**FR** — L’état HVAC suit le retour des appareils et distingue les états souhaités, envoyés et confirmés. Répétitions limitées des commandes HVAC non confirmées et maintien de la réservation pendant l’arrêt. Visual Look affiche la commande permanente, le fonctionnement solaire et davantage de détails HVAC/EV. L’état de charge EV suit l’activité mesurée ; régulation EV inchangée. Les changements significatifs actualisent le cache partagé.

**ES** — El estado HVAC sigue la respuesta del dispositivo y distingue los estados deseados, enviados y confirmados. Reintentos limitados de órdenes HVAC sin confirmar y reserva de potencia durante la parada. Visual Look muestra control permanente, funcionamiento solar y más detalles HVAC/EV. El estado de carga EV sigue la actividad medida; control EV sin cambios. Los cambios relevantes actualizan la caché compartida.

## Release notes — 1.5.15

**NL** — Nieuw: Netimport vermijden voor Normaal en Piek bij dynamische uur- en kwartierprijzen, standaard uit. De batterij compenseert netafname tot Safety SoC, zonder automatische reserves of regulier gepland netladen tijdens het gekozen tarief; laden op zonneoverschot blijft mogelijk. Instellingen, beide widgets en SoC-prognose tonen de effectieve strategie. Opgelost: de dynamische uitstelreserve blokkeert ontladen niet meer wanneer Batterij sparen voor de actuele PV-situatie uitstaat; expliciete reserves en veiligheidsgrenzen blijven gelden. Nieuwe instellingen worden per categorie opgeslagen in één aanvullende ManagerSettings-configuratie in dezelfde centrale RAM-configuratie; de bestaande instellingen-cache blijft ongewijzigd.

**EN** — Added: Avoid grid import for Normal and Peak dynamic hourly and quarter-hourly prices, disabled by default. The battery offsets grid import down to Safety SoC, bypassing automatic reserves and regular scheduled grid charging during the selected tariff; solar-surplus charging remains available. Settings, both widgets and the SoC forecast reflect the effective strategy. Fixed: the dynamic deferral reserve no longer blocks discharge when Battery saving is disabled for the current PV forecast; explicit reserves and safety limits still apply. New settings use one additional ManagerSettings configuration grouped by category, in the same central RAM configuration; the existing settings cache is unchanged.

**DE** — Neu: Netzbezug vermeiden für Normal- und Spitzentarif bei dynamischen Stunden- und Viertelstundenpreisen, standardmäßig ausgeschaltet. Die Batterie gleicht den Netzbezug bis zum Sicherheits-SoC aus; automatische Reserven und reguläres geplantes Netzladen werden im gewählten Tarif übergangen. Laden mit Solarüberschuss bleibt möglich. Einstellungen, beide Widgets und die SoC-Prognose zeigen die wirksame Strategie. Behoben: Die dynamische Aufschubreserve blockiert die Entladung nicht mehr, wenn Batteriesparen für die aktuelle PV-Prognose ausgeschaltet ist. Explizite Reserven und Sicherheitsgrenzen gelten weiterhin. Neue Einstellungen werden nach Kategorien in einer zusätzlichen ManagerSettings-Konfiguration in derselben zentralen RAM-Konfiguration gespeichert; der bestehende Cache bleibt unverändert.

**FR** — Ajout : Éviter le prélèvement réseau pour les tarifs Normal et Pointe avec les prix dynamiques horaires et au quart d’heure, désactivé par défaut. La batterie compense le prélèvement jusqu’au SoC de sécurité, sans réserves automatiques ni charge réseau planifiée ordinaire pendant le tarif choisi ; la charge sur surplus solaire reste possible. Les réglages, les deux widgets et la prévision du SoC reflètent la stratégie effective. Correction : la réserve dynamique de report ne bloque plus la décharge lorsque l’économie de batterie est désactivée pour la prévision PV actuelle ; les réserves explicites et les limites de sécurité restent applicables. Les nouveaux réglages sont regroupés par catégorie dans une configuration ManagerSettings supplémentaire dans la même configuration RAM centrale ; le cache existant reste inchangé.

**ES** — Añadido: Evitar consumo de red para las tarifas Normal y Punta con precios dinámicos horarios y de quince minutos, desactivado por defecto. La batería compensa el consumo de red hasta el SoC de seguridad, sin reservas automáticas ni carga de red programada habitual durante la tarifa elegida; se mantiene la carga con excedente solar. Los ajustes, ambos widgets y la previsión de SoC reflejan la estrategia efectiva. Corregido: la reserva dinámica de aplazamiento ya no bloquea la descarga cuando el ahorro de batería está desactivado para la previsión FV actual; se mantienen las reservas explícitas y los límites de seguridad. Los nuevos ajustes se agrupan por categoría en una configuración adicional de ManagerSettings en la misma configuración RAM central; la caché existente se mantiene.

### Dynamisch contract: ontladen en Netimport vermijden

Onder **Energiecontract** staat bij **Normaal** en **Piek** de optie **Netimport vermijden** bovenaan. Beide opties staan bij nieuwe installaties en upgrades uit. Wanneer ingeschakeld gebruikt de batterij de beschikbare capaciteit tot Safety SoC om huishoudelijke netafname te compenseren. Automatische forecast-, maand-, zonkans- en uitstelreserves, batterijbesparing en nachtelijke laaddoelen houden de ontlading dan niet tegen. Regulier gepland netladen is tijdens die prijscategorie geblokkeerd; zonneoverschot en veiligheidsherstel blijven beschikbaar. Technische grenzen en beschermingen blijven gelden. De conflicterende instellingen worden inactief weergegeven en behouden hun opgeslagen waarden.

Zonder deze optie volgt de batterij de bestaande strategie, met één gerichte correctie: een automatische dynamische uitstelreserve geldt alleen wanneer Batterij sparen voor de actuele lage of hoge PV-voorspelling actief is. Daardoor kan Batterij sparen bij lage PV aanstaan en bij hoge PV uit. Expliciet ingestelde maand- en zonkansreserves en geplande laadvensters blijven in dat geval van toepassing.

De vroegere optie voor grotere batterijen wordt niet gebruikt of opnieuw ingevoerd. De bestaande EV-, HVAC-, boiler-, Peak Guard- en Phase Guard-regelkringen blijven behouden. De twee nieuwe keuzes gelden uitsluitend voor dynamische batterijbesturing, niet voor goedkoop/daltarief of vaste tijdstarieven.


### Aanvullende instellingenopslag

Nieuwe instellingen staan per functionele categorie in één aanvullende Homey ManagerSettings-record `supplementarySettings`. `settings/supplementary-settings.js` beheert de schemawaarden en de geneste aanvullende groep in de centrale RAM-configuratie. De eerste opties staan onder `dynamic.avoidGridImportNormal` en `dynamic.avoidGridImportPeak`; `battery`, `ev`, `hvac`, `boiler` en `pv` zijn beschikbaar voor toekomstige aanvullingen. Bestaande instellingen en hun opslag blijven behouden. De aanvullende opslag wordt bij initialisatie en bij wijziging uitgelezen; de EMS-regelkring gebruikt uitsluitend de RAM-waarden. Ongewijzigde meldingen veroorzaken geen nieuwe planning. De laadtest-signature en bestaande Flow-kaarten behouden hun werking.


## Release notes — 1.5.16

**NL** — Opgelost: een verse PV-meting begrenst het zonneoverschot voor een nieuwe EV-laadstart. Vertraagde P1-injectie na batterijontlading kan daardoor bij gemeten 0 W PV geen onterechte PV-laadvrijgave meer veroorzaken. Houdt rekening met huisverbruik en een gedeeld EV-budget. Bestaande PV-sessies behouden hun hysterese. Zonder bruikbare PV-meting blijft de bestaande P1-regeling beschikbaar.

**EN** — Fixed: fresh PV measurements bound the solar surplus available for a new EV charging start. Delayed P1 export after battery discharge can no longer grant a PV start when measured PV is zero. Accounts for household use and a shared EV budget. Existing PV sessions retain their hysteresis. The existing P1 control remains available without usable PV telemetry.

**DE** — Behoben: Aktuelle PV-Messwerte begrenzen den Solarüberschuss für einen neuen EV-Ladestart. Verzögert gemeldete Netzeinspeisung nach Batterieentladung löst bei gemessenen 0 W PV keine PV-Ladefreigabe mehr aus. Hausverbrauch und gemeinsames EV-Budget werden berücksichtigt. Bestehende PV-Sitzungen behalten ihre Hysterese. Ohne nutzbare PV-Messung bleibt die bisherige P1-Regelung verfügbar.

**FR** — Correction : les mesures PV récentes limitent le surplus solaire disponible pour un nouveau démarrage de recharge EV. Une injection P1 retardée après décharge de batterie ne déclenche plus une recharge PV lorsque la production mesurée est nulle. Le calcul tient compte de la consommation domestique et du budget EV partagé. Les sessions PV actives conservent leur hystérésis. La régulation P1 existante reste disponible sans mesure PV exploitable.

**ES** — Corregido: las mediciones FV recientes limitan el excedente solar para un nuevo inicio de carga EV. La inyección P1 retrasada tras descargar la batería ya no autoriza una carga FV con producción medida de 0 W. Se consideran el consumo doméstico y el presupuesto EV compartido. Las sesiones FV activas conservan su histéresis. Sin mediciones FV utilizables se mantiene la regulación P1 existente.


## Release notes — 1.5.17

**NL** — Opgelost: tijdens geldige HVAC-stuurmomenten worden extern gewijzigde setpoints en vereiste verwarmings-/koelmodi opnieuw uitgevoerd, ook als het gewenste commando eerder al is verstuurd. Feedback alleen start geen stuurmoment. Afzonderlijke begrensde uitvoerregistratie per HVAC voorkomt herhaling terwijl feedback onderweg is.

**EN** — Fixed: valid HVAC control moments reapply externally changed setpoints and required heating/cooling modes, even when the desired command was sent before. Feedback alone does not start a control moment. Bounded execution receipts per HVAC prevent repeated commands while feedback is pending.

**DE** — Behoben: Bei gültigen HVAC-Steuerzeitpunkten werden extern geänderte Solltemperaturen und erforderliche Heiz-/Kühlmodi erneut gesetzt. Rückmeldungen allein lösen keine Steuerung aus. Begrenzte Befehlsbestätigungen je HVAC verhindern Wiederholungen bei ausstehender Rückmeldung.

**FR** — Correction : lors des commandes HVAC autorisées, les consignes et modes chauffage/climatisation modifiés extérieurement sont réappliqués. Un retour seul ne déclenche pas de commande. Un suivi limité par appareil évite les répétitions pendant l’attente du retour.

**ES** — Corregido: en los momentos de control HVAC autorizados se restablecen las consignas y los modos de calefacción/refrigeración modificados externamente. La respuesta por sí sola no inicia el control. Un registro limitado por equipo evita repeticiones mientras se espera la respuesta.


## Release notes — 1.5.18

**NL** — Opgelost: een SoC-meting van een vorige EV-aansluiting kan de nieuwe laadsessie niet meer beëindigen. De eerste geldige SoC-meting telt ook wanneer het percentage gelijk blijft.

**EN** — Fixed: an SoC reading from a previous EV connection can no longer end a new charging session. The first valid SoC reading counts even when the percentage is unchanged.

**DE** — Behoben: Ein Ladestand aus einer früheren Fahrzeugverbindung kann einen neuen Ladevorgang nicht mehr beenden. Der erste gültige Ladestand wird auch bei unverändertem Prozentwert berücksichtigt.

**FR** — Correction : une mesure du niveau de charge datant d’un précédent branchement du véhicule ne peut plus mettre fin à la nouvelle session de recharge. La première mesure valide est prise en compte même si le pourcentage reste identique.

**ES** — Corregido: una lectura del estado de carga de una conexión anterior del vehículo ya no puede finalizar la nueva sesión de carga. La primera lectura válida se tiene en cuenta aunque el porcentaje no haya cambiado.


## Release notes — 1.5.19

**NL** — Een geldige EV-SoC onder het standaarddoel heropent een automatisch afgesloten SoC-laadsessie. De bestaande laadvoorwaarden, Flow-stop en afgeronde kWh-planning blijven van toepassing.

**EN** — A valid EV SoC below the default target reopens an automatically completed SoC charging session. Existing charging conditions, explicit Flow stops and completed kWh plans remain in effect.

**DE** — Ein gültiger Fahrzeugladestand unter dem Standardziel öffnet eine automatisch abgeschlossene SoC-Ladesitzung erneut. Die bestehenden Ladebedingungen, explizite Flow-Stopps und abgeschlossene kWh-Pläne gelten weiterhin.

**FR** — Une mesure valide du niveau de charge sous l’objectif par défaut rouvre une session terminée automatiquement sur ce critère. Les conditions de recharge, les arrêts explicites par Flow et les plans en kWh terminés restent applicables.

**ES** — Una lectura válida del estado de carga inferior al objetivo predeterminado reabre una sesión completada automáticamente por ese criterio. Se mantienen las condiciones de carga, las paradas explícitas mediante Flow y los planes en kWh completados.
