# Smart Greenhouse — HTML-prototype

Dit is een klikbaar prototype voor het Smart Greenhouse Dashboard. Het project gebruikt alleen HTML, CSS en JavaScript voor de eigen functionaliteit. Bootstrap is lokaal opgenomen voor een deel van de layout en de mobiele navigatie; er is geen React-applicatie, backend of externe API-koppeling nodig.

## Starten

1. Pak de map `Mockups` uit of open deze map in een editor.
2. Start vanuit de projectmap een eenvoudige lokale webserver, bijvoorbeeld `python -m http.server 8000`.
3. Open `http://localhost:8000/Mockups/` als de server vanuit de map erboven draait, of open `index.html` via een lokale server.
4. Gebruik de rolkeuze in de navigatie om de verschillende demo-weergaven te bekijken.

Een lokale webserver wordt aanbevolen omdat de pagina's JavaScript-modules gebruiken. Er is geen buildstap nodig.

## Pagina's

- `index.html`: startpagina en kasoverzicht.
- `sensors.html`: sensormetingen, filters en een interactieve historische voorbeeldgrafiek.
- `alerts.html`: demo-waarschuwingen en afhandelstatus.
- `settings.html`: thema, meldingsvoorkeuren, demo-verversing, zones toevoegen/hernoemen/verwijderen en grenswaarden per zone.
- `management.html`: demo-gebruikersbeheer, zoeken, filteren, pagineren en rollen.

De navigatie bevat op iedere pagina een Dashboard-knop en een zonekeuze. Waarschuwingen linken rechtstreeks naar een lokaal sensordetail met de sensorwaarde en grenswaarden bij het waarschuwingstijdstip. Opslagacties tonen toastbevestigingen; deze functies gebruiken uitsluitend browseropslag en doen geen extra requests naar de backend.

## Wat is gesimuleerd?

Er staan direct 18 demo-sensoren, 4 voorbeeldgebruikers, 4 waarschuwingen (waaronder een afgehandelde melding) en 24 uur aan historische grafiekpunten klaar. Alle sensorwaarden, meetmomenten, historische grafiekpunten, meldingen en gebruikers zijn demo-data. Vernieuwen en de ingestelde automatische verversing berekenen nieuwe voorbeeldwaarden; waarden, grafiekhistorie, zones, gebruikers, voorkeuren en afhandelstatus worden lokaal in de browser bewaard. De rolkeuze is alleen bedoeld om schermen te demonstreren en is **geen authenticatie of beveiligingsmaatregel**. De rolbeperkingen zijn client-side en kunnen door een gebruiker worden omzeild. Gebruik dit prototype daarom niet met echte accounts of gevoelige gegevens.

De voorbeeldgrenswaarden zijn niet gevalideerd als teeltadvies. Er is geen opslag in PostgreSQL, geen SignalR-verbinding, geen API-key en geen Urban Sense-integratie in deze versie.

## Aansluiting op het onderzoeksdossier

| Onderwerp uit het dossier | In deze mock-up | Status |
|---|---|---|
| Temperatuur, relatieve luchtvochtigheid en luchtdruk met eenheden | Sensortabel en meetwaardekeuze in grafiek | Visueel uitgewerkt met demo-data |
| Actuele waarden per kaszone en sensorstatus | Zone- en statusfilters, verbinding en tijdstip | Gedeeltelijk; waarden zijn lokaal gesimuleerd |
| Historische metingen bekijken | Interactieve voorbeeldgrafiek | 24 uur aan gesimuleerde historie per meettype en zone; nieuwe punten worden lokaal opgeslagen |
| Waarschuwingen herkennen en afhandelen | Waarschuwingenlijst met statusacties | Werkt binnen de demo; regels zijn lokaal berekend |
| Grenswaarden per zone/gewastype | Instellingenformulier met volgordevalidatie | Werkt binnen de demo; waarden zijn voorbeeldwaarden |
| Gebruikersrollen | Owner-, beheerder- en gebruikersweergave | Alleen UI-demo, geen veilige autorisatie |
| Gebruikersbeheer | Zoeken, filteren, toevoegen, verwijderen en rollen | Werkt lokaal in de browser; niet server-side beveiligd |
| Responsive gebruik | Mobiele navigatie, flexibele panelen en tabellen | CSS-uitwerking; handmatig testen op echte apparaten aanbevolen |
| Authenticatie, sessiebeheer en rolgebaseerde autorisatie | Niet opgenomen | Buiten scope van HTML-mock-up; vereist backend voor echte beveiliging |
| Urban Sense, centrale polling, PostgreSQL en SignalR | Niet opgenomen | Bewust buiten scope van deze mock-up |

## Technische aandachtspunten

- Browseropslag wordt gebruikt om demo-instellingen te bewaren. De opslag is versiegebonden zodat oude prototypegegevens niet stilzwijgend de vernieuwde demo vullen.
- Gebruik bij een volgende iteratie echte, door de opdrachtgever bevestigde grenswaarden en testscenario's.
- Voor de uiteindelijke applicatie moeten authenticatie en autorisatie server-side worden afgedwongen; verbergen van navigatie-items is daarvoor onvoldoende.
- Test toetsenbordnavigatie, contrast, kleine schermen en foutscenario's bij de beoordeling. De code is syntactisch gecontroleerd, maar dit vervangt geen volledige browser- en gebruikerstest.
