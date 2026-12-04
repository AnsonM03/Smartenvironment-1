# SmartEnvironment — Frontend (React)

React-app met Vite en React Router. Zones, meetpunten, metingen en waarschuwingen worden via de ASP.NET Core-backend opgehaald. Beheeraccounts zijn nog niet aan echte accounts gekoppeld en worden lokaal bewaard.

## Lokaal starten

Installeer Node.js 22.12 of nieuwer. Open deze `Frontend`-map in VS Code en voer uit:

```powershell
npm.cmd install
npm.cmd run dev
```

Open de Vite-URL die in de terminal verschijnt (meestal `http://localhost:5173`). Gebruik geen Live Server voor deze React-app.

## Tests en build

```powershell
npm.cmd test
npm.cmd run build
```

## Mappen

- `src/pages/`: Dashboard, Sensordata, Waarschuwingen, Beheer en Instellingen.
- `src/components/`: herbruikbare interface, grafieken en isometrische kaarten.
- `src/context/`: gedeelde browservoorkeuren, zoneconfiguratie en lokale beheeraccounts.
- `src/api/`: HTTP-client en requests voor de ASP.NET-backend.
- `src/styles/`: bestaande CSS en React-aanpassingen.
- `public/img/`: kasillustraties en afbeeldingen.

## Backend-afstemming

Beheeraccounts en de rolkeuze zijn lokaal en vervangen geen echte authenticatie. Rolchecks in React zijn geen vervanging voor autorisatie op de server. De app heeft één HTML-entrypoint (`index.html`); React Router verzorgt de overige pagina's. Zie `docs/HANDOFF-BACKEND.md`.

De oorspronkelijke HTML-frontend blijft in Git-geschiedenis beschikbaar. Deze map is bedoeld voor de aparte `Abed-react`-branch totdat de frontend en backend samen zijn getest.

`node_modules/`, `dist/` en lokale `.env`-bestanden worden uitgesloten door `.gitignore`.
