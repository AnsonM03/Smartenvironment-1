import { expect, login, test } from "./fixtures/base.js";

test("hoofdroutes, browsergeschiedenis en onbekende route werken", async ({ page }) => {
  await login(page);

  await page.getByRole("link", { name: "Sensordata", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Kies een zone" })).toBeVisible();
  await page.getByRole("link", { name: "Waarschuwingen" }).click();
  await expect(page.getByRole("heading", { name: "Waarschuwingen" })).toBeVisible();
  await page.goBack();
  await expect(page.getByRole("heading", { name: "Kies een zone" })).toBeVisible();
  await page.goForward();
  await expect(page.getByRole("heading", { name: "Waarschuwingen" })).toBeVisible();

  await page.getByRole("link", { name: "Instellingen" }).click();
  await expect(page.getByRole("heading", { name: "Instellingen" })).toBeVisible();
  await page.getByRole("link", { name: /Mijn account/ }).click();
  await expect(page.getByRole("heading", { name: "Mijn account" })).toBeVisible();

  await page.goto("/onbekend-pad");
  await expect(page.getByRole("heading", { name: "Pagina niet gevonden" })).toBeVisible();
  await page.goto("/management");
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole("heading", { name: "Inzicht in het klimaat van de kas" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Beheer" })).toHaveCount(0);
});

test("Owner kan beheer direct openen", async ({ page }) => {
  await login(page, "owner@test.local", "TestPassword123!");
  await page.goto("/management");
  await expect(page.getByRole("heading", { name: "Beheer" })).toBeVisible();
});
