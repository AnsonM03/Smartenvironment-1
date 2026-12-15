# Uitvoeringsplan: testplan realiseren

Dit document beschrijft hoe het bestaande testplan volledig wordt gerealiseerd.

## Besluiten

- End-to-end tool: Playwright in Chromium.
- Lokale en CI-database: SQLite in-memory voor geautomatiseerde backend- en database-integratietests.
- Productie-/ontwikkeldatabase: de bestaande SQL Server/Azure SQL-configuratie blijft ongewijzigd.
- Urban Sense: volledig gemockte HTTP-responses in geautomatiseerde tests.
- Testaccounts: automatisch aangemaakt in testfixtures.
- CI: GitHub Actions voor pushes naar `main` en pull requests naar `main`.
- CI blijft gericht op Chromium om runtime en onderhoudsduur beperkt te houden.
- Het testwachtwoord is uitsluitend een niet-geheim lokaal testgegeven.
- De hoofdtestdocumentatie blijft [TESTPLAN.md](TESTPLAN.md).

## Doel

Na uitvoering van dit plan bestaan er aantoonbare geautomatiseerde controles voor:

- alle frontend-unitfuncties,
- alle hoofdgebruikersroutes,
- authenticatie en sessiegedrag,
- accountbeheer,
- zones, sensorposities en grenswaarden,
- actuele en historische sensordata,
- waarschuwingen en lokale afhandeling,
- responsive gedrag,
- toegankelijkheidsbasics,
- backendendpointgedrag,
- databaseintegratie,
- continue uitvoering via GitHub Actions.

## Te gebruiken testsetup

### Frontend

- Playwright toevoegen aan `Frontend`.
- Playwright wordt in Chromium uitgevoerd.
- Webservertests starten de Vite-app op een vaste poort.
- De backend wordt apart gestart op een vaste testpoort.
- `VITE_BACKEND_TARGET` wijst in de testomgeving naar die backendpoort.
- Onverwachte browserconsolefouten worden als testfout geregistreerd.
- Playwright screenshots, traces en HTML-rapport worden alleen bij mislukte tests opgeslagen.

### Backendtests

- Een nieuw testproject wordt toegevoegd naast `Backend`:

```text
Backend.Tests/
  Backend.Tests.csproj
  TestAppFactory.cs
  TestDb.cs
  Fixtures/
  Accounts/
  Metingen/
  UrbanSense/
```

- ASP.NET Core test-hosting wordt gebruikt voor echte HTTP-verzoeken naar de endpoints.
- `Microsoft.AspNetCore.Identity` wordt met dezelfde productieconfiguratie getest.
- De testdatabase gebruikt SQLite in-memory via EF Core.
- Voor iedere test wordt een nieuwe databankcontext en nieuwe database aangemaakt.
- Tests gebruiken geen echte Urban Sense-key of echte externe Urban Sense-service.

### Urban Sense

- Alle Urban Sense HTTP-afhankelijkheden worden gemockt.
- Mock HTTP-resultaten bevatten ten minste:
  - succes,
  - lege device-lijst,
  - ongeldig JSON-formaat,
  - `400`,
  - `429`,
  - `502`,
  - `504`,
  - ontbrekende configuratie.
- De pollingservice wordt in HTTP-endpoint- en service-tests uitgeschakeld of voorzien van een vaste korte testconfiguratie.

## Testdata en accounts

Voor iedere test-run wordt automatisch een vaste dataset aangemaakt:

- één Owner:
  - naam: `Test Eigenaar`
  - lokaal wachtwoord: `TestPassword123!`
- één Admin,
- één Viewer,
- één tijdelijke Viewer die verplicht het wachtwoord moet wijzigen,
- minimaal twee zones,
- minimaal twee meetpunten,
- drie meettypen per meetpunt:
  - temperatuur,
  - luchtvochtigheid,
  - luchtdruk.

De dataset bevat expliciet:

- één actuele meting,
- één verouderde meting,
- één ontbrekende meting,
- twee zones met verschillende grenswaarden,
- één gekoppeld en één niet-gekoppeld meetpunt.

Alle mockwaarden krijgen vaste UTC-tijdstempels. Weergavetijd wordt apart getest in de Nederlandse tijdzone.

## Frontend unit- en domeintests

De bestaande vier bestanden onder `Frontend/tests/` blijven behouden en worden uitgebreid.

### `domain.test.mjs`

Toevoegen:

- status `good`, `warning`, `danger`, `stale` en `offline`,
- grenswaarden precies op alle overgangspunten,
- apparaatstatus met meerdere meettypen,
- isometrische projectie voor geldige en ongeldige punten,
- onbeveiligde/ongeldige rolwaarden,
- ontbreken van zone-instellingen.

### `latest-measurements.test.mjs`

Toevoegen:

- ongeldige of tegenstrijdige API-rijen,
- ontbrekende tijdstempel,
- status en meetwaarde zijn logisch consistent,
- meetregels worden gefilterd op zone,
- geen resultaten wanneer er geen zone is geselecteerd,
- API-uitval geeft een `ApiError` met status,
- `AbortController` voorkomt stale resultaten na navigatie,
- refresh blijft bestaande gegevens behouden tijdens een tijdelijke fout.

### `measurement-alerts.test.mjs`

Toevoegen:

- één meeting wordt maar één keer afgehandeld,
- afhandeling raakt alleen oudere versies van hetzelfde device en meettype,
- latere metingen blijven open,
- open/in behandeling/afgehandeld worden correct gefilterd,
- paginering bevat maximaal tien meldingen,
- lokale opslag kan worden hersteld,
- lokale opslag kan foutief of beschadigd zijn,
- browseropslag zonder toestemming/foute opslag geeft een zichtbare foutmelding.

### `zone-settings.test.mjs`

Toevoegen:

- databasezones worden naar het frontendmodel omgezet,
- lege zonecatalogus wordt een leeg object,
- ongeldige limieten worden geweigerd,
- ontbrekende kas-, gewas- of plattegrondgegevens worden geweigerd,
- dubbele devicekoppeling wordt gedetecteerd,
- leegkoppelen van een device wordt correct gemapt.

## Backend endpointtests

### Authenticatie

Te testen in `Backend.Tests/Accounts/`:

- correcte login geeft een geldige sessiecookie,
- ongeldige login geeft `401`,
- lege loginvelden geven `401`,
- `/api/auth/me` geeft gebruikersnaam, rol en wachtwoordstatus,
- zonder sessie geeft `/api/auth/me` `401`,
- uitloggen maakt de sessie ongeldig,
- tijdelijke Viewer kan alleen eerst het wachtwoord wijzigen,
- nieuw wachtwoord moet voldoen aan de Identity-wachtwoordeisen,
- nieuw wachtwoord moet verschillen van het tijdelijke wachtwoord,
- profielnaam en geldig e-mailadres kunnen worden gewijzigd,
- e-mailadres wijzigen vereist het huidige wachtwoord,
- dubbele e-mailadressen worden geweigerd.

### Beheeraccounts

Te testen in `Backend.Tests/Accounts/`:

- Owner, Admin en Viewer kunnen via serverregels worden gevalideerd,
- zonder sessie geeft accountbeheer `401`,
- Viewer krijgt `403`,
- Owner kan alle toegestane rollen beheren,
- Admin kan geen Admin of Owner aanmaken,
- Owner kan niet worden gewijzigd of verwijderd,
- Viewer kan Admin of Viewer wijzigen/verwijderen binnen geldige autorisatie,
- een Admin kan zichzelf niet als niet-gemachtigd bewerken,
- toevoegen, wijzigen en verwijderen geven juiste statuscodes,
- ongeldige naam, e-mail, rol of wachtwoord geeft `400`/`403`.

### Metingen en zones

Te testen in `Backend.Tests/Metingen/`:

- `/api/metingen/catalogus` geeft zones en devices,
- `/api/metingen/configuratie` combineert API-devices met databaseposities,
- `/api/metingen/actueel` geeft drie regels per bekend device,
- ontbrekende meetwaarde krijgt `status: missing`,
- verouderde meetwaarde krijgt `status: stale`,
- actuele meetwaarde krijgt `status: current`,
- tijdstempels blijven in UTC,
- een meetpunt dat niet aan een zone is gekoppeld krijgt geen kas/zone,
- ongeldige `limit` in historie geeft `400`,
- `limit` buiten `1–500` geeft `400`,
- `/api/metingen/{deviceId}` geeft opgeslagen meetgegevens,
- onbekend device geeft `404`.

### Zones en sensorposities

- lege of langere dan 80 tekens zonenaam wordt geweigerd,
- nieuwe zone kan worden aangemaakt,
- bestaande zone kan worden gewijzigd,
- zone kan worden hernoemd,
- dubbele zonenaam wordt geweigerd,
- kasnaam en gewasnaam zijn verplicht,
- ongepaste map-URL wordt geweigerd,
- temperatuur, luchtvochtigheid en druk vereisen vier oplopende grenswaarden,
- niet-numerieke en niet-eindige waarden worden geweigerd,
- positie buiten `0–100` wordt geweigerd,
- device kan aan een zone worden gekoppeld,
- device kan zonder zone worden losgekoppeld,
- twee devices kunnen aan dezelfde zone worden gekoppeld,
- zone met gekoppelde devices kan niet worden verwijderd,
- losgekoppelde lege zone kan worden verwijderd,
- laatste zone mag niet worden verwijderd.

### Urban Sense-mockroutes

Te testen in `Backend.Tests/UrbanSense/`:

- `/api/devices` stuurt succesvol gemockte JSON door,
- `/api/devices/{id}/latest` werkt met geldig device,
- `/api/devices/{id}/telemetry` werkt met geldige limiet,
- ongeldig JSON wordt veilig afgewezen,
- `429` behoudt waar beschikbaar een `Retry-After`,
- `401` van Urban Sense wordt een backend `502`,
- timeout wordt een `504`,
- `400`/`404`/`502` krijgen de bedoelde backendrespons,
- poller gebruikt `/latest`, niet `/telemetry`,
- device-lijst en last-measurements worden in de database opgeslagen,
- requestlimiet voorkomt onnodige uitgaande aanvragen.

## Database-integratietests

Voor iedere test:

- SQLite in-memory aanmaken,
- EF Core migratiemodel laden,
- alle tabellen via `EnsureCreated()` aanmaken,
- data seeden,
- context verwijderen na afloop,
- nooit delen van testdatabase tussen tests.

Minimaal te testen:

- Identity-gebruiker en rolclaim worden opgeslagen,
- zone wordt opgeslagen met JSON-grenswaarden,
- device wordt gekoppeld aan zone,
- posities worden binnen geldige grenswaarden opgeslagen,
- meting wordt opgeslagen met statusinput,
- stale/missing-status wordt deterministisch berekend,
- verwijderen van zone met devices faalt,
- blokkering van Owner werkt op entiteitniveau,
- gelijktijdige testcontexten veroorzaken geen gedeelde staat.

## Playwright end-to-endtests

Nieuwe testmap:

```text
Frontend/tests/e2e/
  auth.spec.js
  dashboard.spec.js
  sensors.spec.js
  alerts.spec.js
  management.spec.js
  settings.spec.js
  navigation.spec.js
  responsive.spec.js
  accessibility.spec.js
  fixtures/
```

De tests gebruiken API-mocking alleen voor uitzonderingssituaties die niet deterministisch zijn. Normaal worden SQLite-backend en gemockte Urban Sense gebruikt als echte integratieketen.

### Navigatie

- alle hoofdroutes laden,
- browser Terug en Vooruit werken,
- onbekende route toont een 404-type scherm,
- direct bezoeken van `/management` als Viewer wordt omgeleid,
- direct bezoeken van `/management` als Owner/Admin werkt,
- sessieverval geeft de loginpagina,
- uitloggen verwijdert de browser-sessie.

### Authenticatie

- login met ongeldige gegevens toont fout,
- succesvolle login opent het dashboard,
- tijdelijke Viewer moet een eigen wachtwoord kiezen,
- onbevestigde nieuwe wachtwoorden worden geweigerd,
- sessie blijft na herladen actief,
- uitloggen werkt.

### Dashboard

- aantal actieve zones komt uit de databasecatalogus,
- aantal open waarschuwingen komt uit de actuele database,
- backendfout toont een duidelijke foutstatus,
- waarschuwingsbalk volgt de persoonlijke voorkeur,
- links naar sensordata, beheer en instellingen werken.

### Sensordata

- zone kiezen en meetregels tonen,
- temperatuur, luchtvochtigheid en luchtdruk worden apart weergegeven,
- `current`, `stale` en `missing` worden weergegeven,
- refresh haalt gegevens opnieuw op,
- refresh tijdens fout behoudt eerdere waarden,
- historie toont beschikbare periode,
- leeg tijdsbereik wordt geweigerd,
- buiten bereik liggende periode wordt geweigerd,
- link vanuit melding selecteert het juiste device en meettype,
- knoppen Terug naar zones werken,
- stationaire en lege data geven duidelijke statustekst.

### Waarschuwingen

- databasegegevens laden,
- backendfout toont laad-/foutstatus,
- open, in behandeling en afgehandeld filteren,
- bulk in behandeling en afhandelen werken,
- één melding afhandelen en heropenen werken,
- status blijft na herladen behouden,
- nieuwe meting maakt een oudere afgehandelde meldingsversie niet automatisch opnieuw open,
- sortering toont nieuwste melding bovenaan,
- pagina’s bevatten maximaal tien meldingen,
- details-modal bevat actuele grens/meetinformatie,
- detail-link opent sensordata voor het juiste meetpunt,
- queryparameter `melding` wordt verwerkt en verwijderd bij sluiten.

### Beheer

- zoeken op naam en e-mail werkt,
- filter op alle, Owner, Admin en Viewer werkt,
- paginering werkt vanaf meer dan zeven gebruikers,
- gebruiker toevoegen werkt,
- gebruiker wijzigen werkt,
- gebruiker verwijderen vereist bevestiging,
- bulkverwijderen werkt,
- geselecteerde gebruikers kunnen worden gewist,
- Owner wordt niet getoond als wijzig-/verwijderbaar,
- alleen toegestane bewerkknoppen worden getoond,
- foutmeldingen blijven in de modal of onder het formulier zichtbaar.

### Instellingen

- donker/licht thema wordt toegepast,
- waarschuwingsbalk kan worden aan/uitgezet,
- refreshinterval kan worden gekozen,
- algemene voorkeuren blijven na herladen,
- zone toevoegen werkt,
- zone wijzigen werkt,
- zone hernoemen werkt,
- zone verwijderen werkt,
- laatste zone kan niet worden verwijderd,
- zone met gekoppelde meetpunten kan niet direct worden verwijderd,
- grenswaarden moeten oplopend zijn,
- legale sensorposities worden geaccepteerd,
- posities buiten `0–100` worden geweigerd,
- API-meetpunt kan worden gekoppeld,
- hetzelfde API-meetpunt kan niet twee keer worden gekoppeld,
- sensorpositie kan met het toetsenbord en de muis worden bevestigd,
- losgekoppelde sensorpositie wordt verwijderd.

## Responsive en toegankelijkheid

Responsiviteitsvarianten:

- `390px` breed,
- `768px` breed,
- `1440px` breed.

Voor iedere hoofdroute controleren:

- geen horizontale ongewenste overflow,
- geen overlappende knoppen,
- tabellen zijn leesbaar of scrollbaar,
- modals blijven binnen het scherm,
- sensorplattegrond blijft bruikbaar,
- navigatie blijft bereikbaar,
- donkere en lichte modus werken.

Toegankelijkheid controleert ten minste:

- alle interactieve elementen zijn via Tab bereikbaar,
- zichtbare focus,
- labels voor invoervelden,
- toegankelijke namen voor iconen,
- hoofd- en sectiekoppen zijn logisch,
- modals hebben een titel,
- Escape sluit modals,
- status- en foutmeldingen gebruiken `role="status"`/`role="alert"`,
- kleur wordt niet als enige status weergegeven,
- contrast blijft voldoende.

## Commando’s na realisatie

Het project moet minimaal deze scripts/commando’s bieden:

```powershell
cd Frontend
npm.cmd install
npm.cmd test
npm.cmd run lint
npm.cmd run build
npm.cmd run test:e2e
```

Backend:

```powershell
cd Backend
dotnet restore
dotnet build
dotnet test ../Backend.Tests/Backend.Tests.csproj
```

Alle testcommando’s moeten zonder echte Urban Sense-configuratie, zonder echte Azure SQL-configuratie en zonder live beheerderscredentials uitvoerbaar zijn.

## Benodigde dependencies

### Frontend Playwright

In `Frontend/package.json` toevoegen:

- `@playwright/test`
- optioneel geen extra browser-framework.

Nodige Playwright-artifacts:

- `playwright.config.js`,
- lokale webserverconfiguratie,
- Chromium-installatie in CI,
- `test:e2e` script.

### Backend-tests

In `Backend.Tests.csproj` toevoegen:

- `Microsoft.AspNetCore.Mvc.Testing`,
- `Microsoft.EntityFrameworkCore.Sqlite`,
- `Microsoft.EntityFrameworkCore.InMemory` of uitsluitend SQLite in-memory,
- een testmockframework zoals `Moq`,
- `xUnit` plus Microsoft test SDK,
- een coveragetool indien coveragerapportage wordt opgenomen.

## CI-workflow

Nieuwe workflow:

```text
.github/workflows/test.yml
```

Workflowtriggers:

- push naar `main`,
- pull request naar `main`.

CI-taken:

1. checkout,
2. Node.js installeren,
3. frontend dependencies installeren,
4. Playwright Chromium installeren,
5. frontend unit-tests uitvoeren,
6. frontend lint uitvoeren,
7. frontend build uitvoeren,
8. .NET SDK installeren,
9. backend build uitvoeren,
10. backend- en database-tests uitvoeren,
11. backend en frontend starten,
12. Playwright end-to-endtests uitvoeren,
13. Playwright-rapport en eventuele traces bij mislukking uploaden,
14. testmislukkingen als jobfout teruggeven.

De CI-testconfiguratie gebruikt uitsluitend:

- SQLite in-memory,
- gemockte Urban Sense HTTP-koppeling,
- gegenereerde testaccounts,
- geen echte secrets,
- geen productiebase URL,
- geen Azure SQL.

## Uitvoeringsfasering

### Fase 1 — Testinfrastructuur

- Backend-testproject aanmaken.
- SQLite in-memory testcontext aanmaken.
- test-host en Identity-fixture configureren.
- Urban Sense HTTP-mocks aanmaken.
- vaste testdata en accounts seeden.
- Playwright configureren.
- testscript in `package.json` toevoegen.
- testresultaatlocaties uitsluiten van Git indien nodig.

### Fase 2 — Eenheden en backend

- ontbrekende frontend unitgevallen toevoegen.
- auth-, account-, meting- en zone-endpointtests toevoegen.
- database-integratietests toevoegen.
- Urban Sense-mocktests toevoegen.
- eerst de kleinste testsuite per gebied laten slagen.

### Fase 3 — Browsertests

- authenticatie en routes implementeren.
- dashboard, sensordata en waarschuwingen implementeren.
- beheer en instellingen implementeren.
- responsive tests voor drie breedtes implementeren.
- toegankelijkheidstests implementeren.
- browserconsole en API-fouten registreren.

### Fase 4 — Stabilisatie

- wachten op nette UI-statussen,
- flaky timing en polling verwijderen,
- unieke testdata per test gebruiken,
- alle tests onafhankelijk maken,
- foutgegevens en traces controleren,
- testduur vastleggen.

### Fase 5 — CI

- GitHub Actions toevoegen,
- push naar `main` en PR naar `main` activeren,
- frontend/backend dependencies herstellen,
- Chromium installeren,
- alle testgroepen uitvoeren,
- rapporten uploaden,
- branchbeveiliging voorbereiden zodat CI als vereiste status kan worden ingesteld.

## Volgorde van realisatie

1. Playwright en backend-testproject vastleggen.
2. Testdatabase en testaccounts gereedmaken.
3. Urban Sense HTTP-mocking gereedmaken.
4. Backend endpointtests toevoegen.
5. Database-integratietests toevoegen.
6. Frontend domeintests uitbreiden.
7. Navigatie- en authenticatietests toevoegen.
8. Dashboard- en sensordatatests toevoegen.
9. Waarschuwings-, beheer- en instellingtests toevoegen.
10. Responsive en toegankelijkheidstests toevoegen.
11. CI-workflow toevoegen.
12. Complete uitvoering documenteren.
13. Lokale uitvoering en CI-uitvoering valideren.

## Acceptatiecriteria

Het testplan is gerealiseerd wanneer:

- `npm.cmd test` alle frontend-unittests uitvoert,
- `npm.cmd run lint` zonder fouten eindigt,
- `npm.cmd run build` een geldige productie-build maakt,
- `npm.cmd run test:e2e` op Chromium alle hoofdgebruikersflows uitvoert,
- `dotnet test` alle backend- en database-integratietests uitvoert,
- alle tests onafhankelijk van echte Urban Sense, Azure en live accounts draaien,
- CI op pushes naar `main` en pull requests naar `main` automatisch draait,
- CI mislukte Playwright-tests rapporteert met trace/screenshot,
- geen testaccount of testgeheim wordt gecommitteerd,
- alle drie de breedtes `390px`, `768px` en `1440px` worden gecontroleerd,
- donkere en lichte modus worden gecontroleerd,
- beheerrechten correct worden afgedwongen,
- laatste zone niet kan worden verwijderd,
- Owner niet kan worden verwijderd,
- alarmstatussen na herladen behouden blijven,
- zone- en meetgegevens na herladen uit de backend komen,
- voorkeuren na herladen in local storage bestaan,
- backendfouten worden zichtbaar afgehandeld,
- browserconsole geen onverwachte applicatiefout toont,
- het resultaat aantoonbaar gedocumenteerd wordt in het testplan en CI-rappport.
