import { expect, login, loginAsOwner, test } from "./fixtures/base.js";

const configuration = {
  devices: [
    { id: "sensor-001", name: "Sensor Noord 1", zoneId: 1, zoneName: "Kas A", positionX: 25, positionY: 50 },
    { id: "sensor-002", name: "Sensor Los", zoneId: null, zoneName: null, positionX: null, positionY: null },
  ],
};

async function mockConfiguration(page) {
  await page.route("**/api/metingen/configuratie", route => route.fulfill({
    status: 200,
    contentType: "application/json",
    body: JSON.stringify(configuration),
  }));
}

async function callApi(page, path, method, body) {
  return page.evaluate(async ({ path, method, body }) => {
    const response = await fetch(path, {
      method,
      headers: { "Content-Type": "application/json", "X-Dashboard-Request": "1" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    return response.status;
  }, { path, method, body });
}

test("algemene voorkeuren blijven na herladen in local storage", async ({ page }) => {
  await login(page);
  await page.goto("/settings");
  await page.getByLabel("Weergave").selectOption("dark");
  await page.getByLabel("Verversingsinterval").selectOption("manual");
  await page.getByLabel("Waarschuwingsbalk tonen").uncheck();
  await page.getByRole("button", { name: "Instellingen opslaan" }).click();

  await expect.poll(() => page.evaluate(() => JSON.parse(
    localStorage.getItem("smart-greenhouse-react-v2")
  ))).toMatchObject({ theme: "dark", refreshInterval: "manual", notifications: false });
  await page.reload();
  await expect(page.getByLabel("Weergave")).toHaveValue("dark");
  await expect(page.getByLabel("Verversingsinterval")).toHaveValue("manual");
  await expect(page.getByLabel("Waarschuwingsbalk tonen")).not.toBeChecked();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.goto("/");
  await expect(page.getByRole("button", { name: /waarschuwingen bekijken/ })).toHaveCount(0);
});

test("zone toevoegen, dubbele naam en ongeldige grenswaarden worden afgehandeld", async ({ page }) => {
  await mockConfiguration(page);
  await loginAsOwner(page);
  await page.goto("/settings?manage=zones");
  await expect(page.getByRole("tab", { name: "Zones en sensoren" })).toHaveAttribute("aria-selected", "true");

  await page.getByRole("button", { name: "Zone toevoegen", exact: true }).click();
  await page.getByLabel("Zonenaam").fill("Kas A");
  await page.getByRole("button", { name: "Volgende →" }).click();
  await expect(page.getByRole("alert")).toContainText("Er bestaat al een zone met deze naam");
  await page.getByRole("dialog", { name: "Zone toevoegen" }).getByRole("button", { name: "Sluiten" }).click();

  const zoneName = `E2E Kas ${Date.now()}`;
  await page.getByRole("button", { name: "Zone toevoegen", exact: true }).click();
  await page.getByLabel("Zonenaam").fill(zoneName);
  await page.getByRole("button", { name: "Volgende →" }).click();
  await page.getByRole("button", { name: "Volgende →" }).click();
  await page.getByRole("button", { name: "Zone opslaan" }).click();
  const zoneCard = page.locator(".settings-zone-card").filter({ hasText: zoneName });
  await expect(zoneCard).toBeVisible();

  await zoneCard.getByRole("button", { name: "Instellingen" }).click();
  page.once("dialog", dialog => dialog.accept());
  await page.getByRole("button", { name: "Kas verwijderen" }).click();
  await expect(zoneCard).toHaveCount(0);

  const kasA = page.locator(".settings-zone-card").filter({ hasText: "Kas A" });
  await kasA.getByRole("button", { name: "Instellingen" }).click();
  await page.getByRole("button", { name: "Volgende →" }).click();
  await page.getByRole("button", { name: "Volgende →" }).click();
  await page.getByLabel("Gevaar onder").first().fill("18");
  await page.getByRole("button", { name: "Instellingen opslaan" }).click();
  await expect(page.getByRole("alert")).toContainText("moeten oplopend zijn");
});

test("gekoppelde sensor blokkeert zoneverwijdering; de laatste zone blijft behouden", async ({ page }) => {
  await mockConfiguration(page);
  await loginAsOwner(page);
  await page.goto("/settings?manage=zones");

  const kasA = page.locator(".settings-zone-card").filter({ hasText: "Kas A" });
  await kasA.getByRole("button", { name: "Instellingen" }).click();
  await page.getByRole("button", { name: "Kas verwijderen" }).click();
  await expect(page.getByRole("alert")).toContainText("Koppel eerst alle meetpunten los");
  await expect(kasA).toBeVisible();
  await page.getByRole("dialog", { name: "Zone wijzigen" }).getByRole("button", { name: "Sluiten" }).click();

  await page.route("**/api/metingen/catalogus", route => route.fulfill({
    status: 200,
    contentType: "application/json",
    body: JSON.stringify({
      zones: [{ id: 1, name: "Kas A", greenhouseName: "Noordkas", cropName: "Tomaat", mapImage: "/img/glazen-kas-isometrisch.svg", limits: { temperature: [15, 18, 26, 30], humidity: [50, 60, 80, 90], pressure: [990, 1000, 1025, 1035] } }],
      devices: [],
    }),
  }));
  await page.route("**/api/metingen/configuratie", route => route.fulfill({
    status: 200,
    contentType: "application/json",
    body: JSON.stringify({ devices: [] }),
  }));
  await page.reload();
  await page.goto("/settings?manage=zones");
  const onlyZone = page.locator(".settings-zone-card").filter({ hasText: "Kas A" });
  await onlyZone.getByRole("button", { name: "Instellingen" }).click();
  await page.getByRole("button", { name: "Kas verwijderen" }).click();
  await expect(page.getByRole("alert")).toContainText("De laatste zone kan niet worden verwijderd");
  await expect(onlyZone).toBeVisible();
});

test("sensoren kunnen aan zones worden gekoppeld en posities met muis en toetsenbord aangepast", async ({ page }) => {
  await mockConfiguration(page);
  await loginAsOwner(page);
  try {
    await page.goto("/settings?manage=zones");
    await page.getByRole("button", { name: "Meetpunten koppelen" }).click();
    await page.getByRole("button", { name: "Sensor koppelen" }).click();

    const deviceSelectors = page.getByLabel("API-meetpunt");
    await expect(deviceSelectors).toHaveCount(2);
    await expect(deviceSelectors.nth(1).locator('option[value="sensor-001"]')).toBeDisabled();
    await deviceSelectors.nth(1).selectOption("sensor-002");

    const secondMarker = page.locator(".wizard-marker").nth(1);
    const positionBefore = await secondMarker.evaluate(element => element.style.left);
    await secondMarker.focus();
    await page.keyboard.press("Shift+ArrowRight");
    await expect.poll(() => secondMarker.evaluate(element => element.style.left)).not.toBe(positionBefore);

    await page.locator(".wizard-map").click({ position: { x: 70, y: 70 } });
    await expect(page.locator(".wizard-marker")).toHaveCount(3);
    await page.getByRole("button", { name: "Verwijderen" }).last().click();
    await page.getByRole("button", { name: "Sensoren opslaan" }).click();
    await expect(page.getByRole("status")).toContainText("Sensorposities van Zone Kas A opgeslagen");

    const linked = await page.locator(".settings-zone-card").filter({ hasText: "Kas A" }).textContent();
    expect(linked).toContain("Sensor Los");
  } finally {
    const resetStatus = await callApi(page, "/api/metingen/devices/sensor-002/zone", "PUT", { zoneName: null });
    expect(resetStatus).toBe(204);
  }
});
