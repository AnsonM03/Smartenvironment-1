# Handoff voor de backendgroep

## Wat is React / wat nog niet

React Router regelt `/`, `/sensors`, `/alerts`, `/management` en `/settings` in één SPA. De datalaag is **demo** en gebruikt een React-context. De gedeelde `src/api/client.js` maakt echte requests mogelijk zodra de juiste routes bestaan.

## Samen afspreken vóór koppelen

1. Welke API-base-URL en HTTPS-poort? Voor development kan `VITE_BACKEND_TARGET` met een Vite-proxy gebruikt worden.
2. Welke GET/POST/PUT/DELETE-routes en DTO-velden voor sensoren, zones, meetgeschiedenis, waarschuwingen en gebruikers? Leg JSON-voorbeelden vast.
3. Welke rollen en rechten gelden er *op de server*? De huidige selectbox simuleert alleen de weergave.
4. Zijn er Identity-cookies, tokens, CSRF, CORS of SignalR? Geen geheimen in de frontend.
5. Tijdstempels in UTC of lokale tijd? Sensorstatus en historische gegevens moeten overeenkomen.
6. Hoe worden loading, empty, error en unauthorized responses getoond? Gebruik AbortController bij datafetches.

## Aanpak

Maak voor elke domeingroep `src/api/<domein>.js` met functions als `get...`, `save...`, `delete...` op basis van de **bevestigde** API-routes. Laat components niet rechtstreeks `fetch` gebruiken. Voeg hooks toe met `useEffect` en cleanup om data uit API op te halen. Gebruik voor CRUD lokale schermstate (`busy`, `error`, `success`) en laad daarna data opnieuw. Verwijder demo-data alleen voor domeinen met werkende server-implementatie.

**Belangrijk:** Er zit geen C# backend in de ontvangen `Frontend.zip`. Deze React-map is daarom geen werkende backendkoppeling.
