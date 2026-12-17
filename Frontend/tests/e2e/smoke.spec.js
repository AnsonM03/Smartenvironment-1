import { test as base, expect } from "@playwright/test";

const test = base.extend({
  page: async ({ page }, runTest) => {
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    page.on("console", msg => {
      if (msg.type() !== "error") return;
      if (msg.text().includes("401") && msg.location().url.endsWith("/api/auth/me")) return;
      errors.push(msg.text());
    });
    page.on("response", response => {
      if (response.status() >= 400 && !(response.status() === 401 &&
        new URL(response.url()).pathname === "/api/auth/me")) {
        errors.push(`${response.status()} ${response.url()}`);
      }
    });
    await runTest(page);
    expect(errors).toEqual([]);
  },
});

test("Zonder sessie verschijnt het inlogformulier", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Inloggen" })).toBeVisible();
  await expect(page.getByRole("alert")).toHaveCount(0);
});

test("Viewer ziet na inloggen en herladen de twee testzones", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("E-mailadres").fill(process.env.E2E_EMAIL);
  await page.getByLabel("Wachtwoord").fill(process.env.E2E_PASSWORD);
  await page.getByRole("button", { name: "Inloggen" }).click();
  for (const reload of [false, true]) {
    if (reload) await page.reload();
    await expect(page.getByRole("heading", { name: "Inzicht in het klimaat van de kas" })).toBeVisible();
    await expect(page.getByRole("link", { name: /Actieve zones/ })).toHaveText(/2\s*Actieve zones/);
    await expect(page.getByLabel("Kasoverzicht")).not.toContainText(/Onbekend|…/);
    await expect(page.getByRole("alert")).toHaveCount(0);
  }
});
