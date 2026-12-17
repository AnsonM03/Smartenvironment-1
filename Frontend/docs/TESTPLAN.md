# Smart Environment Dashboard — fase 4 en 5

Dit document beschrijft de uitvoering van fase 4 en 5 uit het [uitvoeringsplan](TESTPLAN-IMPLEMENTATION.md). De controles gelden voor de aanwezige tests. De overige scenario’s uit fase 2 en 3 blijven open totdat daarvoor tests bestaan.

## Fase 4 — Stabilisatie

We willen dat een test ook slaagt wanneer we hem afzonderlijk, na een andere test of op een andere machine uitvoeren.

| Risico | Maatregel | Controle |
| --- | --- | --- |
| De frontend start voordat de database gereed is | Playwright wacht op de melding E2E_DATABASE_READY na het aanmaken van de testgebruiker. Vite gebruikt een vaste testpoort. | Start zonder vooraf draaiende servers. |
| De test controleert het scherm te vroeg | Playwright wacht op het inlogformulier, de dashboardtitel, twee actieve zones en een geladen waarschuwingenteller. | Controleer dezelfde gegevens opnieuw na herladen. |
| Gegevens lekken tussen tests | Elke backendtest gebruikt een eigen SQLite-database in het geheugen. Beide hosts krijgen dezelfde startgegevens. De test slaat een unieke extra zone op in de eerste database. | De extra zone is alleen in de eerste database terug te vinden. |
| Testverkeer bereikt Azure of Urban Sense | De testhost vervangt SQL Server door SQLite en Urban Sense door een mock. De achtergrondservice voor polling staat uit. | Draai de suite zonder Azure-aanmelding en zonder API-sleutel. |
| Een oude testdatum geeft alleen verouderde metingen | De HTTP-test gebruikt het startmoment van de dataset en zes uur daarvoor. | Controleer drie actuele en drie verouderde meetregels. |
| Een fout blijft onopgemerkt | De browsertests controleren paginafouten, consolefouten en HTTP-fouten. Een 401 bij de sessiecontrole voor inloggen is verwacht. | Bekijk bij een fout de trace en schermafbeelding. Er zijn geen automatische herkansingen. |

De huidige Playwright-tests gebruiken per uitvoering één tijdelijke Viewer en één database. Ze lezen dezelfde dataset met een eigen cookiecontext per test. Ze wijzigen geen gedeelde zones of accounts. Geef toekomstige schrijftests een eigen dataset of herstel die vóór elke test.

### Lokaal uitvoeren

Gebruik Node.js 22 en .NET 10. Voer dit vanuit de projectmap uit met een vrije poort 5190 voor Vite en 5191 voor de testbackend. De testconfiguratie start en stopt beide servers zelf.

~~~bash
export DOTNET_HOSTBUILDER__RELOADCONFIGONCHANGE=false
dotnet test Backend.Tests -c Release
cd Frontend
npm ci
npx playwright install chromium --only-shell
npm test
npm run lint
npm run build
npm run test:e2e
~~~

Herhaal een test om wisselende resultaten op te sporen. Vanuit Frontend voert het volgende commando de sessietest driemaal uit zonder een browservenster te openen.

~~~bash
npm run test:e2e -- session.spec.js --repeat-each=3
~~~

### Testverslag van 17 december 2026

| Controle | Resultaat | Duur van deze uitvoering |
| --- | --- | --- |
| Frontend-unittests | 10 van 10 geslaagd | 39 ms |
| Backend en database-isolatie | 2 van 2 geslaagd | 593 ms |
| Sessie via Vite, Identity en SQLite | 3 van 3 herhalingen geslaagd | 3,4 s inclusief opstarten |
| Productiebuild frontend | Geslaagd | 479 ms |
| ESLint | 0 fouten, 2 waarschuwingen over React-hooks in Sensors.jsx | Niet gemeten |
| Chromium met twee schermtests | Geblokkeerd bij het starten van Chromium door de lokale macOS-sandbox. De schermcontroles zijn nog niet uitgevoerd. | Geen geldige meting |

Dit zijn lokale metingen met Node 20.20.2 en de lokaal aanwezige Identity-versie 10.0.16. Ze gelden niet als prestatie-eis voor de live website. Bij de mislukte browserstart maakte Playwright een trace aan. Controle van een screenshot bij een fout in een geladen pagina staat nog open.

### Hercontrole na pull request #41

De samengevoegde testhost vult beide databases bij het opstarten. De oorspronkelijke controle op een lege tweede database faalde daardoor. Na aanpassing slaagden lokaal alle zeven backendtests (858 ms) en de HTTP-sessietest (2,5 s inclusief opstarten). De E2E-host geeft de actuele UTC-tijd bij de eerste initialisatie door. De overige backendtests behouden hun vaste referentietijd.

## Fase 5 — GitHub Actions

De [testworkflow](../../.github/workflows/tests.yml) start bij iedere push naar main en bij pull requests met main als doelbranch. De workflow heeft alleen leesrechten op de repository. De bestaande Azure-deployment blijft apart.

1. De runner haalt de code op, installeert Node.js 22 en .NET 10 en herstelt de dependencies met npm ci en dotnet restore.
2. De runner installeert Chromium en voert de frontend-unittests, ESLint en de productiebuild uit.
3. De runner bouwt de testhost met de backend en het testproject en voert de .NET-tests uit.
4. Playwright start de geïsoleerde servers en voert de HTTP-test en beide schermtests uit.
5. Bij een fout wordt de job rood. Beschikbare TRX-resultaten, Playwright-rapporten, traces en screenshots blijven zeven dagen beschikbaar onder Artifacts. Als een eerdere stap faalt, kunnen latere rapporten ontbreken.

### Vrijgave en foutanalyse

Open het pull request en controleer onder Checks de job **Dashboard checks**. Noteer de commit, de link naar de run en de duur. Download bij een fout het artifact testfouten en open het HTML-rapport. Reproduceer de fout lokaal, herstel de oorzaak en voer dezelfde controle opnieuw uit. Voor een lokale trace gebruik je vanuit Frontend het commando npx playwright show-trace met het pad naar trace.zip.

Na de eerste geslaagde run kan een repositorybeheerder onder Settings → Rules → Rulesets voor main de optie Require status checks to pass inschakelen en Dashboard checks selecteren. Dit is nog niet geactiveerd. De testworkflow blokkeert de aparte deployment bij een directe push niet.

Fase 5 is pas bevestigd als de run op GitHub slaagt en de foutdiagnostiek bij een gecontroleerde mislukking zichtbaar is. Leg de runlinks hier vast zodra ze beschikbaar zijn.
