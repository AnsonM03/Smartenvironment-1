import { expect, login, test } from "./fixtures/base.js";

test("meldingen kunnen gefilterd, afgehandeld en na herladen heropend worden", async ({ page }) => {
  await login(page);
  await page.goto("/alerts");
  await expect(page.locator(".warning-card").first()).toBeVisible();
  const initialCount = await page.locator(".warning-card").count();
  expect(initialCount).toBeGreaterThan(0);

  await page.getByRole("button", { name: "Details" }).first().click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect(page).toHaveURL(/melding=/);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page).not.toHaveURL(/melding=/);

  page.once("dialog", dialog => dialog.accept());
  await page.locator(".warning-card").first().getByRole("button", { name: "Afhandelen" }).click();
  await expect(page.getByText("Afhandelstatus opgeslagen in deze browser.")).toBeVisible();
  await page.reload();
  await expect(page.locator(".warning-card")).toHaveCount(initialCount - 1);

  await page.getByLabel("Toon meldingen").selectOption("resolved");
  await expect(page.locator(".warning-card")).toHaveCount(1);
  await page.getByRole("button", { name: "Heropenen" }).click();
  await expect(page.locator(".warning-card")).toHaveCount(0);
  await page.getByLabel("Toon meldingen").selectOption("all");
  await expect(page.locator(".warning-card")).toHaveCount(initialCount);
});

test("backendfout bij waarschuwingen geeft een zichtbare foutstatus", async ({ page }) => {
  await page.route("**/api/metingen/actueel", route => route.fulfill({
    status: 503,
    contentType: "application/problem+json",
    body: JSON.stringify({ title: "Testdatabase offline" }),
  }));
  await login(page);
  await page.goto("/alerts");

  await expect(page.getByRole("alert")).toContainText("Testdatabase offline");
  await expect(page.locator(".warning-card")).toHaveCount(0);
});

test("twaalf meldingen worden newest-first op pagina's van maximaal tien getoond", async ({ page }) => {
  const timestamp = Date.now();
  const rows = Array.from({ length: 12 }, (_, index) => ({
    deviceId: `alert-device-${index}`,
    sensorName: `Test sensor ${index}`,
    measurementType: "temperature",
    value: 40,
    unit: "°C",
    timestampUtc: new Date(timestamp - index * 60_000).toISOString(),
    greenhouseName: "Noordkas",
    zoneName: "Kas A",
    status: "current",
    staleAfterMinutes: 15,
  }));
  await page.route("**/api/metingen/actueel", route => route.fulfill({
    status: 200,
    contentType: "application/json",
    body: JSON.stringify(rows),
  }));
  await login(page);
  await page.goto("/alerts");

  await expect(page.locator(".warning-card")).toHaveCount(10);
  await expect(page.locator(".warning-card").first()).toContainText("Test sensor 0");
  await page.getByRole("button", { name: "Volgende →" }).click();
  await expect(page.locator(".warning-card")).toHaveCount(2);
  await expect(page.locator(".warning-card").first()).toContainText("Test sensor 10");
});
