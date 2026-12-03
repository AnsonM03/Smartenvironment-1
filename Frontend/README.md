# SmartEnvironment — Frontend (React)

React-app met Vite en React Router. De frontend gebruikt op dit moment demo-data; de ASP.NET Core-backend is nog niet aangesloten.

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
- `src/context/`: React-state en huidige demo-gegevens.
- `src/api/`: gedeelde HTTP-client voor de toekomstige ASP.NET-koppeling.
- `src/styles/`: bestaande CSS en React-aanpassingen.
- `public/img/`: kasillustraties en afbeeldingen.

## Backend-afstemming

De authenticatie, rechten en opslag zijn in deze versie **nog een demo**. De API-servicefuncties en controller-routes moeten met het backendteam worden afgestemd. Rolchecks in React zijn geen vervanging voor autorisatie op de server. Zie `docs/HANDOFF-BACKEND.md`.

De oorspronkelijke HTML-frontend blijft in Git-geschiedenis beschikbaar. Deze map is bedoeld voor de aparte `Abed-react`-branch totdat de frontend en backend samen zijn getest.

`node_modules/`, `dist/` en lokale `.env`-bestanden worden uitgesloten door `.gitignore`.
