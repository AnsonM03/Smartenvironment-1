import { expect, login, test } from "./fixtures/base.js";

test("sensorroute filtert actuele meettypen per zone en toont status", async ({ page }) => {
  await login(page);
  await page.goto("/sensors");
  await page.getByRole("button", { name: /Zone Kas A/ }).click();

  const table = page.getByRole("table");
  await expect(table.getByRole("row")).toHaveCount(4);
  await expect(table.getByText("Temperatuur")).toBeVisible();
  await expect(table.getByText("Luchtvochtigheid")).toBeVisible();
  await expect(table.getByText("Luchtdruk")).toBeVisible();
  await expect(table.getByText("Actueel", { exact: true })).toHaveCount(3);

  await page.getByLabel("Meetstatus").selectOption("stale");
  await expect(page.getByText("Geen metingen gevonden voor deze status.")).toBeVisible();
  await page.getByLabel("Meetstatus").selectOption("all");
  await page.getByRole("button", { name: "Terug naar zones" }).click();
  await page.getByRole("button", { name: /Zone Kas B/ }).click();
  await expect(page.getByText("Er zijn nog geen meetpunten aan deze zone gekoppeld")).toBeVisible();
});

test("historie biedt meetpunt-, meettype- en periodekeuze met periodevalidatie", async ({ page }) => {
  const now = new Date();
  const readings = [
    {
      timestamp: new Date(now.getTime() - 2 * 60 * 60 * 1000).toISOString(),
      temperature: 20,
      humidity: 68,
      pressure: 1012
    },
    {
      timestamp: new Date(now.getTime() - 60 * 60 * 1000).toISOString(),
      temperature: 20,
      humidity: 68,
      pressure: 1012
    }
  ];
  const dateParts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Amsterdam",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).formatToParts(now);
  const availableDate = `${dateParts.find(part => part.type === "year").value}-${dateParts.find(part => part.type === "month").value}-${dateParts.find(part => part.type === "day").value}`;
  await page.route("**/api/metingen/sensor-001/beschikbare-dagen**", route => route.fulfill({
    contentType: "application/json",
    body: JSON.stringify({ dates: [availableDate] })
  }));
  await page.route("**/api/metingen/sensor-001/historie**", route => route.fulfill({
    contentType: "application/json",
    body: JSON.stringify(readings.map((reading, index) => ({
      id: `history-${index}`,
      deviceId: "sensor-001",
      deviceName: "Sensor Noord 1",
      timestampUtc: reading.timestamp,
      temperature: reading.temperature,
      humidity: reading.humidity,
      pressure: reading.pressure
    })))
  }));

  await login(page);
  await page.goto("/sensors");
  await page.getByRole("button", { name: /Zone Kas A/ }).click();
  await expect(page.locator("#history-device")).toHaveValue("sensor-001");
  await page.getByRole("button", { name: "Luchtvochtigheid (%)" }).click();
  await page.getByLabel("Periode").selectOption("24");
  await expect(page.getByRole("heading", { name: "Historisch zone-overzicht" })).toBeVisible();

  await page.locator("#history-period").selectOption("custom");
  await expect(page.getByRole("dialog", { name: "Aangepaste periode kiezen" })).toBeVisible();
  const markedDay = page.locator(".availability-calendar-day.has-data");
  await expect(markedDay).toHaveCount(1);
  await markedDay.click();
  await page.getByLabel("Beginperiode").fill("2010-01-01T00:00");
  await page.getByLabel("Eindperiode").fill("2010-01-02T00:00");
  await page.getByRole("button", { name: "Toepassen" }).click();
  await expect(page.getByRole("alert")).toContainText("maximaal 6 maanden");

  const toLocalInput = date => {
    const offsetMs = date.getTimezoneOffset() * 60000;
    return new Date(date.getTime() - offsetMs).toISOString().slice(0, 16);
  };
  await page.getByLabel("Beginperiode").fill(toLocalInput(new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000)));
  await page.getByLabel("Eindperiode").fill(toLocalInput(now));
  await page.getByRole("button", { name: "Toepassen" }).click();

  const point = page.getByRole("button", { name: /68 %.*2 metingen/ });
  await expect(point).toBeVisible();
  await point.focus();
  await expect(page.locator(".chart-tooltip")).toContainText("2 metingen");
  await expect(page.locator(".chart-tooltip")).toContainText("Van:");
  await expect(page.locator(".chart-tooltip")).toContainText("Tot:");
});

test("refreshfout behoudt eerder geladen metingen en toont de fout", async ({ page }) => {
  let failNextRequest = false;
  await page.route("**/api/metingen/actueel", route => {
    if (!failNextRequest) return route.continue();
    failNextRequest = false;
    return route.fulfill({
      status: 503,
      contentType: "application/problem+json",
      body: JSON.stringify({ title: "Meetdatabase niet beschikbaar" }),
    });
  });
  await login(page);
  await page.goto("/sensors");
  await page.getByRole("button", { name: /Zone Kas A/ }).click();
  const table = page.getByRole("table");
  await expect(table.getByRole("row")).toHaveCount(4);
  failNextRequest = true;
  await page.getByRole("button", { name: "Vernieuwen" }).click();

  await expect(page.getByRole("alert")).toContainText("Meetdatabase niet beschikbaar");
  await expect(page.getByRole("alert")).toContainText("eerder opgehaalde waarden");
  await expect(table.getByRole("row")).toHaveCount(4);
});

test("meldinglink opent de juiste sensor en meetwaarde", async ({ page }) => {
  await login(page);
  await page.goto("/alerts");
  await page.getByRole("button", { name: "Details" }).first().click();
  await page.getByRole("link", { name: "Bijbehorende sensorgegevens" }).click();
  await expect(page).toHaveURL(/\/sensors\?device=/);
  await expect(page.getByRole("heading", { name: "Bijbehorende waarschuwing" })).toBeVisible();
  await expect(page.locator("#history-metric")).toHaveValue("temperature");
});
