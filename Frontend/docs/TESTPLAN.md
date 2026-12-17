# Smart Environment Dashboard — testuitvoering

Dit document registreert de lokale uitvoering van de testgroepen uit het [uitvoeringsplan](TESTPLAN-IMPLEMENTATION.md). De suites dekken de hoofdflows en belangrijkste foutpaden; niet iedere afzonderlijke randvoorwaarde uit het uitvoeringsplan heeft een eigen test.

## Fase 4 — Stabilisatie

We willen dat een test ook slaagt wanneer we hem afzonderlijk, na een andere test of op een andere machine uitvoeren.

| Risico | Maatregel | Controle |
| --- | --- | --- |
| De frontend start voordat de database gereed is | Playwright wacht op de melding E2E_DATABASE_READY na het aanmaken van de testgebruiker. Vite gebruikt een vaste testpoort. | Start zonder vooraf draaiende servers. |
| De test controleert het scherm te vroeg | Playwright wacht op het inlogformulier, de dashboardtitel, twee actieve zones en een geladen waarschuwingenteller. | Controleer dezelfde gegevens opnieuw na herladen. |
| Gegevens lekken tussen tests | Elke backendtest gebruikt een eigen SQLite-database in het geheugen. Playwright gebruikt per uitvoering één tijdelijke database en geïsoleerde browsercontexten. Schrijftests gebruiken unieke accounts/zones of herstellen hun wijziging. | Draai de volledige suite en controleer de startdataset opnieuw. |
| Testverkeer bereikt Azure of Urban Sense | De testhost vervangt SQL Server door SQLite en Urban Sense door een mock. De achtergrondservice voor polling staat uit. | Draai de suite zonder Azure-aanmelding en zonder API-sleutel. |
| Een oude testdatum geeft alleen verouderde metingen | De HTTP-test gebruikt het startmoment van de dataset en zes uur daarvoor. | Controleer drie actuele en drie verouderde meetregels. |
| Een fout blijft onopgemerkt | De browsertests controleren paginafouten, consolefouten en HTTP-fouten. Een 401 bij de sessiecontrole voor inloggen is verwacht. | Bekijk bij een fout de trace en schermafbeelding. Er zijn geen automatische herkansingen. |

Playwright gebruikt per uitvoering één tijdelijke Viewer en één database. De tests delen de backenddataset, maar hebben een eigen cookiecontext. Schrijftests gebruiken unieke gegevens en ruimen die op; de sensor-koppelingstest herstelt de devicekoppeling.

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

### Lokaal testverslag — 17 december 2026

| Controle | Resultaat | Duur van deze uitvoering |
| --- | --- | --- |
| Frontend-unittests | 19 van 19 geslaagd | 0,42 s |
| Backend-, endpoint- en database-integratietests | 43 van 43 geslaagd | 13 s |
| Playwright / Chromium | 26 van 26 geslaagd | 44,3 s |
| Productiebuild frontend | Geslaagd | 2,7 s |
| ESLint | 0 fouten; 2 React-hookwaarschuwingen in Sensors.jsx | — |
| `git diff --check` | Geslaagd | — |

De E2E-suite controleert authenticatie, navigatie, dashboard, sensordata, meldingen, accountbeheer, instellingen, drie viewportbreedtes en axe-toegankelijkheidsregels. De twee ESLint-waarschuwingen zijn bestaande hook-waarschuwingen in Sensors.jsx. Tijden zijn lokale doorlooptijden en geen prestatie-eisen voor productie.

## Fase 5 — GitHub Actions

De [testworkflow](../../.github/workflows/tests.yml) draait bij pull requests naar main en kan als herbruikbare workflow worden aangeroepen. Bij een push naar main roept de [Azure-workflow](../../.github/workflows/main_smartenvironment-dashboard.yml) deze tests eerst aan; de build is afhankelijk van de geslaagde testjob en de deploy is afhankelijk van de build. De workflows gebruiken alleen leesrechten voor de test- en buildstappen. Een handmatige Azure-workflow voert dezelfde testjob ook eerst uit.

1. De runner haalt de code op, installeert Node.js 22 en .NET 10 en herstelt de dependencies met npm ci en dotnet restore.
2. De runner installeert Chromium en voert de frontend-unittests, ESLint en de productiebuild uit.
3. De runner bouwt de testhost met de backend en het testproject en voert de .NET-tests uit.
4. Playwright start de testservers en voert de volledige Chromium-suite uit.
5. Bij een fout wordt de job rood. Beschikbare TRX-resultaten, Playwright-rapporten, traces en screenshots blijven zeven dagen beschikbaar onder Artifacts. Als een eerdere stap faalt, kunnen latere rapporten ontbreken.

### Vrijgave en foutanalyse

Open het pull request en controleer onder Checks de job **Dashboard checks**. Noteer de commit, de link naar de run en de duur. Download bij een fout het artifact testfouten en open het HTML-rapport. Reproduceer de fout lokaal, herstel de oorzaak en voer dezelfde controle opnieuw uit. Voor een lokale trace gebruik je vanuit Frontend het commando npx playwright show-trace met het pad naar trace.zip.

Na de eerste geslaagde run kan een repositorybeheerder onder Settings → Rules → Rulesets voor main de optie Require status checks to pass inschakelen en Dashboard checks selecteren. Dit is nog niet geactiveerd. De testworkflow blokkeert de aparte deployment bij een directe push niet.

De lokale volledige set is groen. Een geslaagde GitHub Actions-run en foutdiagnostiek uit een CI-artifact zijn nog niet bevestigd; daarvoor moet deze wijziging naar GitHub worden gepusht en de run door een repositorybeheerder worden gecontroleerd.
