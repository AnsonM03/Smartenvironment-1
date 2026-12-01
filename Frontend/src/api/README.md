# API-koppeling

De sensordataweergave haalt de actuele metingen op via het bevestigde backend-endpoint `GET /api/metingen/actueel`. De API-client (`client.js`) regelt fetch, cookies en statusfouten; `measurements.js` valideert de response voordat de pagina die toont.

De backendresponse bevat per device temperatuur, luchtvochtigheid en druk, inclusief waarde, eenheid, UTC-meettijd, kas, zone en status (`current`, `stale` of `missing`). Andere frontendonderdelen gebruiken nog demo-data; de demo-rolkeuze is geen authenticatie.

De instellingenwizard haalt API-meetpunten op met `GET /metingen/configuratie` en koppelt ze vanuit de kaartstap met `PUT /metingen/devices/{deviceId}/zone`. De backend bewaart zone en X/Y-positie; de sensordataweergave gebruikt die velden om statusbolletjes op de kaskaart te tekenen. Per meetpunt worden alle meettypen samen beoordeeld met de grenswaarden van de zone.

Lokaal proxy't Vite `/api` standaard naar `http://localhost:5012`, de HTTP-poort van het backend-launchprofiel. Stel `VITE_BACKEND_TARGET` in als de backend op een andere URL draait. Start of herstart Vite nadat je deze instelling hebt gewijzigd. Zonder proxy moet de backend CORS expliciet de frontend-origin toestaan.

De sensordataweergave scheidt laad-, lege- en foutstatussen en annuleert requests met `AbortController` wanneer de pagina sluit of opnieuw laadt.

`createResource.js` biedt optioneel een kleine CRUD-factory (`list`, `get`, `create`, `update`, `remove`), zodat de backendgroep per controller een **bevestigde** `collectionPath` en eventuele eigen `itemPath` kan doorgeven. Zet de werkelijke routes in één domeinspecifiek API-bestand; gebruik geen verzonnen routes in de UI.
