import { expect, login, test } from "./fixtures/base.js";

test("dashboardaantallen komen uit de testdatabase en links openen de functies", async ({ page }) => {
  await login(page);
  await expect(page.getByRole("link", { name: /Actieve zones/ })).toHaveText(/2\s*Actieve zones/);
  await expect(page.getByRole("link", { name: /Open waarschuwingen/ })).toHaveText(/6\s*Open waarschuwingen/);
  await expect(page.getByRole("button", { name: /waarschuwingen bekijken/ })).toBeVisible();

  await page.getByRole("link", { name: /Sensordata/ }).first().click();
  await expect(page.getByRole("heading", { name: "Kies een zone" })).toBeVisible();
  await page.getByRole("link", { name: "Dashboard", exact: true }).click();
  await page.getByRole("link", { name: "03 Instellingen", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Instellingen" })).toBeVisible();
});

test("dashboard toont een foutstatus als waarschuwingen niet geladen kunnen worden", async ({ page }) => {
  await page.route("**/api/metingen/actueel", route => route.fulfill({
    status: 503,
    contentType: "application/problem+json",
    body: JSON.stringify({ title: "Testdatabase tijdelijk niet beschikbaar" }),
  }));
  await login(page);

  await expect(page.getByRole("alert")).toContainText("Testdatabase tijdelijk niet beschikbaar");
  await expect(page.getByRole("link", { name: /Onbekend Open waarschuwingen/ })).toBeVisible();
});
