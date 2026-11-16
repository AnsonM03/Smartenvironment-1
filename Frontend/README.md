# Smart Greenhouse in React

Deze frontend bevat Dashboard, Sensordata, Waarschuwingen, Instellingen en Beheer. De navigatie gebruikt routes zoals /#sensors.html.

Start de bestaande ASP.NET-backend op http://127.0.0.1:5080. Stop een eventuele Python-server op poort 3000 met Ctrl+C in de terminal waarin hij draait. Start daarna deze frontend:

```bash
npm install
npm run dev
```

Open http://localhost:3000. De backend staat deze origin toe. Gebruik bij een ander backendadres VITE_API_BASE_URL in een lokaal bestand .env.local.

De grafieken onder Opgeslagen metingen gebruiken /api/devices en /api/metingen/{deviceId}. De zonehistorie en beheerfuncties gebruiken de bestaande demo-opslag in de browser. De demorol is uitsluitend bedoeld voor het prototype.

Bouw de productieversie met npm run build. Deze genereert dist/.
