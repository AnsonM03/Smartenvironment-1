# API-koppeling (nog niet actief)

De frontend werkt zelfstandig met demo-data. De API-client (`client.js`) regelt fetch, cookies en statusfouten. Voeg pas endpoint-specifieke servicebestanden toe wanneer de backendgroep de echte routes en DTO's heeft bevestigd.

Af te stemmen: URL/poort, CORS of Vite-proxy, routes voor zones/sensoren/metingen/alerts/gebruikers, JSON DTO-vormen, paginering, tijdstempels en timezone, login/logout/me, server-side rechten, CSRF/cookiebeleid en SignalR als dat is afgesproken.

Voorbeeld bij bevestigde routes: `apiRequest('/sensors')`. Dit is **geen** claim dat `/api/sensors` al bestaat.

Schakel daarna bewust de demo-datalaag om naar een API-backed hook/service. Houd loading/empty/error/success states apart en gebruik AbortController voor actuele requests. De huidige demo-rolkeuze is **geen** authenticatie.

`createResource.js` biedt optioneel een kleine CRUD-factory (`list`, `get`, `create`, `update`, `remove`), zodat de backendgroep per controller een **bevestigde** `collectionPath` en eventuele eigen `itemPath` kan doorgeven. Zet de werkelijke routes in één domeinspecifiek API-bestand; gebruik geen verzonnen routes in de UI.
