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

## Endpoints van onze backend

Alle routes hieronder gebruiken http://localhost:5000 als basisadres.

| Methode | Route | Functie |
| --- | --- | --- |
| GET | / | Controleren of de backend draait |
| GET | /api/devices | Beschikbare meetpunten ophalen |
| GET | /api/devices/{deviceId}/latest | Laatste meting van een meetpunt ophalen |
| GET | /api/devices/{deviceId}/telemetry?limit=100 | Historische metingen ophalen |

### Meetpunten

```http
GET http://localhost:5000/api/devices
```

Haal eerst de beschikbare devices op en gebruik een ID uit die response. Het aantal meetpunten kan wijzigen; hardcode daarom geen vaste lijst in de frontend.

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

De backend geeft de succesvolle JSON van Urban Sense ongewijzigd door. De precieze responsestructuur van /devices en /telemetry is niet opgenomen in de aangeleverde documentatie. Controleer deze responses voordat je de frontend erop aansluit.

## Frontend aansluiten

De huidige CORS-instelling staat aanvragen toe vanaf http://localhost:3000. Draait de frontend op een andere poort, pas dan WithOrigins in Program.cs aan en herstart de backend. Gebruik het exacte adres, inclusief protocol en poort.

Voorbeeld om devices op te halen:

```javascript
async function haalDevicesOp() {
  const response = await fetch("http://localhost:5000/api/devices");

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

Elke aanvraag aan een van onze drie data-endpoints veroorzaakt momenteel één externe aanvraag. Er is nog geen caching of automatische begrenzing in de backend.

Begin bijvoorbeeld met iedere 30 of 60 seconden verversen en bereken het totaal voor alle devices en gebruikers. Drie meetpunten iedere 10 seconden ophalen kost al 18 requests per minuut voor alleen /latest. Historie en de lijst met meetpunten kosten extra requests.

Vraag de lijst met devices bij het openen van het dashboard op. Haal historie op wanneer die nodig is. Vermijd overlappende polling-aanvragen en stop timers wanneer een pagina wordt gesloten. Probeer een mislukte aanvraag niet direct in een eindeloze loop opnieuw.

## Werking van de code

- Program.cs registreert de services, CORS en routes.
- De named HttpClient UrbanSense bevat de base URL, subscription header en timeout.
- De routes sturen aanvragen naar de bijbehorende Urban Sense-endpoints.
- HaalGegevensOp voert de externe aanvraag uit en handelt fouten gezamenlijk af.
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
- Caching en gedeelde requestbegrenzing toevoegen.
- Eigen datamodellen maken zodra de responsestructuren zijn gecontroleerd.
- Authenticatie en autorisatie toevoegen als gebruikersfuncties dat vereisen.
- Configuratie en HTTPS voor de uiteindelijke hosting instellen.

Deze eerste opzet heeft nog geen database, caching, authenticatie of automatische tests.

