# Smart Environment – Backend

Deze backend is een ASP.NET Core Minimal API die sensorgegevens van Urban Sense beschikbaar maakt voor ons dashboard. De frontend communiceert met onze backend. Alleen de backend gebruikt de subscription key om Urban Sense aan te roepen.

Deze handleiding beschrijft de eerste backendopzet in Program.cs. De verbinding met de echte Urban Sense API moet na het invullen van de groepsgegevens nog worden getest.

## Benodigdheden

- .NET SDK die past bij de TargetFramework in Backend.csproj.
- VS Code met de C# Dev Kit-extensie, of een andere C#-editor.
- De Urban Sense base URL en subscription key van onze groep.

Controleer de installatie:

```bash
dotnet --version
```

## Lokaal starten

Open een terminal in de map Backend, waar Backend.csproj staat:

```bash
cd Backend
dotnet restore
```

Stel vervolgens de configuratie in. Vervang de voorbeeldwaarden door de gegevens van onze groep.

### macOS / Linux

```bash
export URBAN_SENSE_BASE_URL="https://jullie-echte-base-url"
export URBAN_SENSE_API_KEY="jullie-echte-api-key"
dotnet run --urls http://localhost:5000
```

### Windows – PowerShell

```powershell
$env:URBAN_SENSE_BASE_URL="https://jullie-echte-base-url"
$env:URBAN_SENSE_API_KEY="jullie-echte-api-key"
dotnet run --urls http://localhost:5000
```

Gebruik de base URL zonder /devices erachter. De base URL moet HTTPS gebruiken.

De variabelen gelden voor de huidige terminalsessie. Bij een nieuwe terminal moeten ze opnieuw worden ingesteld. Start de backend vanuit dezelfde terminal. Alleen een .env-bestand aanmaken is voor deze opzet niet voldoende: dat wordt niet automatisch ingelezen.

De backend draait op http://localhost:5000. Stoppen kan met Ctrl+C.

## Configuratie

| Variabele | Betekenis |
| --- | --- |
| URBAN_SENSE_BASE_URL | Base URL van de externe Urban Sense API |
| URBAN_SENSE_API_KEY | Subscription key van onze groep |
| DB_CONNECTION | Connection Sting van de database |

De backend stuurt de key naar Urban Sense via de header Ocp-Apim-Subscription-Key. De frontend hoeft deze header niet mee te sturen.

Zet de echte key niet in Program.cs, frontendcode, screenshots of Git. Deel toegang alleen binnen de groep via een afgesproken privé-kanaal.

## Databaseschema bijwerken

Voer na het instellen van de databaseverbinding vanuit de map `Backend` de EF-migraties uit:

```powershell
dotnet ef database update
```

Dit past ook het zoneschema aan. De kas, het gewas, de plattegrond en grenswaarden worden daarna centraal opgeslagen en gedeeld met alle frontend-clients.

## Endpoints van onze backend

Alle routes hieronder gebruiken http://localhost:5000 als basisadres.

| Methode | Route | Functie |
| --- | --- | --- |
| GET | / | Controleren of de backend draait |
| GET | /api/devices | Beschikbare meetpunten ophalen |
| GET | /api/devices/{deviceId}/latest | Laatste meting van een meetpunt ophalen |
| GET | /api/devices/{deviceId}/telemetry?limit=100 | Historische metingen ophalen |
| GET | /api/metingen/actueel | Laatste opgeslagen metingen van alle devices ophalen |
| GET | /api/metingen/catalogus | Gedeelde zones en meetpunten uit de database ophalen |
| GET | /api/metingen/{deviceId}/beschikbare-dagen?metric=temperature | Dagen met opgeslagen metingen voor een meetwaarde ophalen |
| GET | /api/metingen/{deviceId}/historie?startUtc=...&endUtc=... | Opgeslagen historie binnen maximaal zes maanden ophalen |
| GET | /api/metingen/configuratie | Actuele GET /devices-catalogus ophalen en combineren met sensorposities en zonekoppelingen |
| PUT | /api/metingen/zones/{zoneName} | Kas, gewas, plattegrond en grenswaarden centraal opslaan |
| PUT | /api/metingen/devices/{deviceId}/zone | Meetpunt aan zone, meettype en kaartpositie koppelen; lege `zoneName` maakt de koppeling ongedaan |
| DELETE | /api/metingen/zones/{zoneName} | Lege zone verwijderen na het loskoppelen van meetpunten |
| GET | /api/metingen/{deviceId} | Opgeslagen metingen uit de database ophalen |

Een sensorpositie wordt opgeslagen als `positionX` en `positionY` (0–100%). Eén API-meetpunt bevat alle meettypen; meerdere meetpunten mogen aan dezelfde zone gekoppeld zijn. Voer de EF-migraties uit na deze databasewijziging.

### Meetpunten

```http
GET http://localhost:5000/api/devices
```

De response bevat `count` en een `devices`-array. Elk device heeft een `deviceId` en links naar `latest` en `telemetry`. Het aantal meetpunten kan wijzigen; hardcode daarom geen vaste lijst in de frontend.

```json
{
  "count": 1,
  "devices": [
    {
      "deviceId": "voorbeeld-device-01",
      "links": {
        "latest": "/api/devices/voorbeeld-device-01/latest",
        "telemetry": "/api/devices/voorbeeld-device-01/telemetry"
      }
    }
  ]
}
```

### Actuele meting

```http
GET http://localhost:5000/api/devices/urban-sense-rijswijk-01/latest
```

Voorbeeld van een response uit de aangeleverde Urban Sense-documentatie:

```json
{
  "deviceId": "urban-sense-rijswijk-01",
  "deviceName": "Meetpunt 01",
  "msgCount": 42,
  "timestamp": "2026-09-11T14:59:14.000Z",
  "temperature": 22.04,
  "temperatureUnit": "C",
  "pressure": 1021.32,
  "pressureUnit": "hPa",
  "humidity": 67.36,
  "humidityUnit": "percent"
}
```

| Veld | Betekenis |
| --- | --- |
| temperature | Temperatuur in °C |
| humidity | Relatieve luchtvochtigheid in % |
| pressure | Lokale luchtdruk in hPa |
| timestamp | Tijdstip van de meting in UTC |

Het device-ID hierboven is een voorbeeld. Gebruik een ID dat daadwerkelijk beschikbaar is.

### Historische metingen

```http
GET http://localhost:5000/api/devices/urban-sense-rijswijk-01/telemetry?limit=100
```

- Zonder limit worden 100 metingen aangevraagd.
- Toegestane waarden: 1 tot en met 500.
- Een ongeldige waarde geeft HTTP 400.

De succesvolle `/telemetry`-response bevat `deviceId`, `deviceName` en een `measurements`-array. Elk meetpunt bevat `timestamp` (UTC), `temperature`, `humidity` en `pressure`. Bij backendstart haalt de poller via de backend-proxy maximaal 500 telemetry-metingen op voor devices waarvan de opgeslagen historie een gat heeft. De database voorkomt dubbele metingen op basis van device en timestamp. De handleiding specificeert geen paginering, datumbereikfilters of bewaartermijn; hierdoor kan een groter gat dan de teruggestuurde 500 metingen niet volledig worden hersteld.

De frontend haalt actuele sensordata op via `/api/metingen/actueel`. Historische datadagen en grafiekmetingen komen uit de database; telemetry is alleen de aanvulling door de backendpoller.

### Actuele metingen uit de database

```http
GET http://localhost:5000/api/metingen/actueel
```

De response bevat drie regels per bekend device: temperatuur, luchtvochtigheid en luchtdruk. Per regel staan `deviceId`, `sensorName`, `measurementType`, `value`, `unit`, `timestampUtc`, `greenhouseName`, `zoneName` en `status`. `status` is `current`, `stale` of `missing`. Ontbrekende waarden hebben `value` en `timestampUtc` als `null`; verouderde waarden bevatten hun oorspronkelijke waarde en meettijd, maar hebben status `stale`.

Kas- en zonenamen zijn `null` totdat een device in de database aan een zone met kasnaam is gekoppeld. De verouderingsgrens staat in `SensorReadings:StaleAfterMinutes` (standaard 15 minuten).

```json
[
  {
    "deviceId": "voorbeeld-device-01",
    "sensorName": "Meetpunt 01",
    "measurementType": "temperature",
    "value": 22.04,
    "unit": "°C",
    "timestampUtc": "2026-09-11T14:59:14Z",
    "greenhouseName": "Glazen kas",
    "zoneName": "Noord",
    "status": "current"
  },
  {
    "deviceId": "voorbeeld-device-01",
    "sensorName": "Meetpunt 01",
    "measurementType": "humidity",
    "value": null,
    "unit": "%",
    "timestampUtc": null,
    "greenhouseName": "Glazen kas",
    "zoneName": "Noord",
    "status": "missing"
  }
]
```

## Frontend aansluiten

De huidige CORS-instelling staat aanvragen toe vanaf http://localhost:3000. Draait de frontend op een andere poort, pas dan WithOrigins in Program.cs aan en herstart de backend. Gebruik het exacte adres, inclusief protocol en poort.

Voorbeeld om de actuele databasewaarden voor de sensordataweergave op te halen:

```javascript
async function haalActueleMetingenOp() {
  const response = await fetch("http://localhost:5000/api/metingen/actueel");

  if (!response.ok) {
    if (response.status === 429) {
      throw new Error("Te veel aanvragen. Probeer het later opnieuw.");
    }

    throw new Error("Ophalen mislukt: HTTP " + response.status);
  }

  return await response.json();
}
```

De API-key wordt hier bewust niet meegestuurd: de backend voegt die toe aan de externe aanvraag.

## Timestamps

Urban Sense levert UTC-timestamps. De backend verandert deze niet. Zet de tijd alleen voor weergave om naar de Nederlandse tijdzone:

```javascript
const lokaleTijd = new Date(meting.timestamp).toLocaleString("nl-NL", {
  timeZone: "Europe/Amsterdam"
});
```

## Foutafhandeling

| Status van onze backend | Betekenis / actie |
| --- | --- |
| 200 | Aanvraag gelukt |
| 400 | Ongeldige invoer, bijvoorbeeld limit buiten 1–500 |
| 404 | Meetpunt of metingen niet gevonden |
| 429 | Groepslimiet bereikt; wacht voordat je opnieuw aanvraagt |
| 502 | Urban Sense onbereikbaar, externe fout of ongeldige subscription key |
| 504 | Urban Sense reageert niet binnen de ingestelde timeout |

Fouten uit de externe aanvraag worden als een Problem Details-response teruggegeven. Een externe 401 wordt door onze backend vertaald naar 502, omdat de backend verantwoordelijk is voor de subscription key. Bij ontbrekende configuratie start de backend niet en verschijnt een fout in de terminal.

De timeout voor Urban Sense is 15 seconden. Als Urban Sense bij HTTP 429 een Retry-After-header meestuurt, geeft de backend deze door. Deze header is in de huidige CORS-configuratie nog niet expliciet leesbaar gemaakt voor frontend-JavaScript.

## Requestlimiet en verversen

Urban Sense staat 60 requests per 60 seconden per groep toe. Alle groepsleden en dashboardgebruikers delen deze limiet.

De backend haalt automatisch elke 60 seconden de laatste meting op voor ieder device. De device-lijst wordt elke 5 minuten bijgewerkt. Bij een nieuwe backendstart vult de poller de database waar nodig aan met maximaal 500 metingen van `/telemetry` per device; recente historie wordt overgeslagen en bestaande timestamps worden niet dubbel opgeslagen.

Alle uitgaande Urban Sense-aanvragen vanuit één backendproces delen een limiet van standaard 45 requests per minuut. Dit houdt 15 requests per minuut vrij ten opzichte van de groepslimiet. Pas de waarden aan via `UrbanSensePolling` in `appsettings.json`:

| Instelling | Standaard | Betekenis |
| --- | --- | --- |
| IntervalSeconds | 60 | Tijd tussen ophaalrondes |
| DeviceRefreshMinutes | 5 | Hoe vaak de device-lijst wordt vernieuwd |
| RequestsPerMinute | 45 | Maximale aanvragen per minuut vanuit dit backendproces |

Een HTTP 429 pauzeert de achtergrondophaler volgens `Retry-After`; ontbreekt die header, dan wacht de taak één interval. De backend rate limit geldt per proces, niet voor andere groepsleden die Urban Sense rechtstreeks aanroepen. Draai daarom één backendpoller en laat applicatiegebruikers via de backend/database werken. Meerdere backendinstanties of andere directe API-clients vragen om een gedeelde, externe rate limiter om de groepslimiet centraal af te dwingen.

## Werking van de code

- Program.cs registreert de services, CORS en routes.
- De named HttpClient UrbanSense bevat de base URL, subscription header en timeout.
- UrbanSensePollingService ververst de device-lijst, vult ontbrekende historie waar mogelijk aan en slaat actuele metingen op.
- UrbanSenseRequestLimiter begrenst alle uitgaande aanvragen binnen één backendproces.
- De Urban Sense-routes proxyen API-responses; `/api/metingen/{deviceId}` en de historie-endpoints lezen opgeslagen metingen uit de database.
- `VoerVerzoekUitAsync` handelt fouten van de proxy-routes af.
- Succesvolle JSON wordt ongewijzigd doorgestuurd.

## Handmatig controleren

1. Stel de echte groepsconfiguratie in en start de backend.
2. Open http://localhost:5000/ en controleer de bevestigingsmelding.
3. Open http://localhost:5000/api/devices en kies een beschikbaar device-ID.
4. Test /latest en /telemetry?limit=100 met dat ID.
5. Controleer dat /telemetry?limit=501 HTTP 400 geeft.
6. Controleer via de frontend of CORS werkt en fouten zichtbaar worden afgehandeld.

Het root-endpoint controleert alleen of onze backend draait. Het bewijst niet dat Urban Sense bereikbaar is of dat de key geldig is.

## Nog uit te werken

- Minimaal één extra databron integreren, zoals vereist in de projectopdracht.
- Een gedeelde requestlimiet toevoegen als de backend over meerdere instanties wordt geschaald.
- De frontend sensordataweergave op de database-route aansluiten.
- Kas- en zonekoppelingen voor devices in de database invullen.
- Authenticatie en autorisatie toevoegen als gebruikersfuncties dat vereisen.
- Configuratie en HTTPS voor de uiteindelijke hosting instellen.

De frontend haalt zones, meetpunten, metingen en waarschuwingen uit de backend. Beheeraccounts zijn nog niet aan echte accounts gekoppeld. De database bevat nog geen automatische kas- en zonekoppelingen voor de Urban Sense-devices.