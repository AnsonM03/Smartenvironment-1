# Handoff voor de backendgroep

## Huidige koppeling

React Router regelt `/`, `/sensors`, `/alerts`, `/management` en `/settings` in één SPA. Zones, meetpunten, actuele metingen, meetgeschiedenis en waarschuwingen worden uit de ASP.NET Core-backend opgehaald. Zone-instellingen en sensorposities worden via de API opgeslagen. Beheeraccounts en de rolkeuze worden nog lokaal in de browser bewaard.

## Samen afspreken vóór koppelen

1. Welke API-base-URL en HTTPS-poort? Voor development kan `VITE_BACKEND_TARGET` met een Vite-proxy gebruikt worden.
2. Welke GET/POST/PUT/DELETE-routes en DTO-velden voor sensoren, zones, meetgeschiedenis, waarschuwingen en gebruikers? Leg JSON-voorbeelden vast.
3. Welke rollen en rechten gelden er *op de server*? De huidige selectbox simuleert alleen de weergave.
4. Zijn er Identity-cookies, tokens, CSRF, CORS of SignalR? Geen geheimen in de frontend.
5. Tijdstempels in UTC of lokale tijd? Sensorstatus en historische gegevens moeten overeenkomen.
6. Hoe worden loading, empty, error en unauthorized responses getoond? Gebruik AbortController bij datafetches.

## Resterende afstemming

Stem eventuele wijzigingen aan API-routes en DTO's af met het backendteam. Voeg echte authenticatie en server-side autorisatie toe voordat beheeraccounts of rolchecks als productiebeveiliging worden gebruikt. Gebruik `AbortController` voor nieuwe datarequests en toon laad-, lege- en foutstatussen expliciet.
