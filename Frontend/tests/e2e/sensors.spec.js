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
  await login(page);
  await page.goto("/sensors");
  await page.getByRole("button", { name: /Zone Kas A/ }).click();
  await expect(page.locator("#history-device")).toHaveValue("sensor-001");
  await page.getByRole("button", { name: "Luchtvochtigheid (%)" }).click();
  await page.getByLabel("Periode").selectOption("24");
  await expect(page.getByRole("heading", { name: "Historisch zone-overzicht" })).toBeVisible();

  await page.locator("#history-period").selectOption("custom");
  await expect(page.getByRole("dialog", { name: "Aangepaste periode kiezen" })).toBeVisible();
  await page.getByLabel("Beginperiode").fill("2010-01-01T00:00");
  await page.getByLabel("Eindperiode").fill("2010-01-02T00:00");
  await page.getByRole("button", { name: "Toepassen" }).click();
  await expect(page.getByRole("alert")).toContainText("Onrealistische periode");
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
