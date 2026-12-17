import { expect, login, test } from "./fixtures/base.js";

test("ongeldige inloggegevens geven een zichtbare foutmelding", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("E-mailadres").fill(process.env.E2E_EMAIL);
  await page.getByLabel("Wachtwoord").fill("VerkeerdPassword123!");
  await page.getByRole("button", { name: "Inloggen" }).click();

  await expect(page.getByRole("alert")).toContainText("Inloggen mislukt");
  await expect(page.getByRole("heading", { name: "Inloggen" })).toBeVisible();
});

test("een sessie blijft na herladen actief en uitloggen maakt haar ongeldig", async ({ page }) => {
  await login(page);
  await page.reload();
  await expect(page.getByRole("heading", { name: "Inzicht in het klimaat van de kas" })).toBeVisible();

  await page.getByRole("button", { name: "Uitloggen" }).click();
  await expect(page.getByRole("heading", { name: "Inloggen" })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("heading", { name: "Inloggen" })).toBeVisible();
});

test("tijdelijke Viewer moet eerst een geldig eigen wachtwoord instellen", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("E-mailadres").fill("tempviewer@test.local");
  await page.getByLabel("Wachtwoord").fill("TestPassword123!");
  await page.getByRole("button", { name: "Inloggen" }).click();
  await expect(page.getByRole("dialog", { name: "Kies je eigen wachtwoord" })).toBeVisible();

  await page.getByLabel("Tijdelijk wachtwoord").fill("TestPassword123!");
  await page.getByLabel("Nieuw wachtwoord").fill("NieuwePass123!");
  await page.getByLabel("Herhaal het nieuwe wachtwoord").fill("AnderePass123!");
  await page.getByRole("button", { name: "Opslaan en doorgaan" }).click();
  await expect(page.getByRole("alert")).toContainText("komen niet overeen");

  await page.getByLabel("Herhaal het nieuwe wachtwoord").fill("NieuwePass123!");
  await page.getByRole("button", { name: "Opslaan en doorgaan" }).click();
  await expect(page.getByRole("heading", { name: "Inzicht in het klimaat van de kas" })).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
});
