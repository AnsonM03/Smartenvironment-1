# API-koppeling

De sensordataweergave haalt de actuele metingen op via het bevestigde backend-endpoint `GET /api/metingen/actueel`. De API-client (`client.js`) regelt fetch, cookies en statusfouten; `measurements.js` valideert de response voordat de pagina die toont.

De backendresponse bevat per device temperatuur, luchtvochtigheid en druk, inclusief waarde, eenheid, UTC-meettijd, kas, zone en status (`current`, `stale` of `missing`). Beheeraccounts en de rolkeuze zijn lokaal; de rolkeuze is geen authenticatie.

Voor de aangepaste historieperiode haalt de pagina eerst beschikbare meetdagen op met `GET /metingen/{deviceId}/beschikbare-dagen?metric=...` en daarna de metingen in het gekozen bereik met `GET /metingen/{deviceId}/historie?startUtc=...&endUtc=...`. Beide komen uit de database. Bij backendstart worden waar nodig maximaal 500 telemetry-metingen per device idempotent aan de database toegevoegd; dit kan korte database-uitval aanvullen, maar de endpointdocumentatie garandeert geen verder teruggaande paginering.

De instellingenwizard haalt API-meetpunten op met `GET /metingen/configuratie` en koppelt ze vanuit de kaartstap met `PUT /metingen/devices/{deviceId}/zone`. De backend bewaart zone en X/Y-positie; de sensordataweergave gebruikt die velden om statusbolletjes op de kaskaart te tekenen. Per meetpunt worden alle meettypen samen beoordeeld met de grenswaarden van de zone.

Lokaal proxy't Vite `/api` standaard naar `http://localhost:5012`, de HTTP-poort van het backend-launchprofiel. Stel `VITE_BACKEND_TARGET` in als de backend op een andere URL draait. Start of herstart Vite nadat je deze instelling hebt gewijzigd. Zonder proxy moet de backend CORS expliciet de frontend-origin toestaan.

De sensordataweergave scheidt laad-, lege- en foutstatussen en annuleert requests met `AbortController` wanneer de pagina sluit of opnieuw laadt.
