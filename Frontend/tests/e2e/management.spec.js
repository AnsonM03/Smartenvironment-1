import { expect, loginAsOwner, test } from "./fixtures/base.js";

async function requestJson(page, path, method, body) {
  return page.evaluate(async ({ path, method, body }) => {
    const response = await fetch(path, {
      method,
      headers: { "Content-Type": "application/json", "X-Dashboard-Request": "1" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    return { status: response.status, text: await response.text() };
  }, { path, method, body });
}

test("Owner zoekt, filtert, voegt toe, wijzigt en verwijdert een gebruiker", async ({ page }) => {
  const token = `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  const email = `e2e-${token}@example.invalid`;
  const userName = `E2E Viewer ${token}`;
  await loginAsOwner(page);
  await page.goto("/management");

  const ownerRow = page.getByRole("row").filter({ hasText: "Test Eigenaar" });
  await expect(ownerRow.getByRole("button", { name: /wijzigen|verwijderen/ })).toHaveCount(0);

  await page.getByRole("button", { name: "+ Nieuwe gebruiker" }).click();
  await page.getByLabel("Tijdelijk wachtwoord").fill("TempPassword123!");
  await page.getByLabel("Naam").fill(userName);
  await page.getByLabel("E-mail").fill(email);
  await page.getByRole("button", { name: "Toevoegen" }).click();
  await expect(page.getByRole("row").filter({ hasText: userName })).toBeVisible();

  await page.getByLabel("Zoek gebruikers").fill(email);
  await expect(page.getByRole("row").filter({ hasText: email })).toBeVisible();
  await page.getByLabel("Filter op rol").selectOption("Viewer");
  await expect(page.getByRole("row").filter({ hasText: email })).toBeVisible();

  await page.getByRole("button", { name: `Gebruiker ${userName} wijzigen` }).click();
  await page.getByLabel("Naam").fill(`${userName} bijgewerkt`);
  await page.getByRole("button", { name: "Opslaan" }).click();
  await expect(page.getByRole("row").filter({ hasText: `${userName} bijgewerkt` })).toBeVisible();

  page.once("dialog", dialog => dialog.accept());
  await page.getByRole("button", { name: `Gebruiker ${userName} bijgewerkt verwijderen` }).click();
  await expect(page.getByRole("row").filter({ hasText: email })).toHaveCount(0);
});

test("beheer pagineert en bulkacties beperken zich tot de huidige zoekselectie", async ({ page }) => {
  const token = `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  const prefix = `Paging-${token}`;
  const createdEmails = [];
  await loginAsOwner(page);
  await page.goto("/management");

  try {
    for (let index = 0; index < 8; index += 1) {
      const email = `${prefix}-${index}@example.invalid`;
      createdEmails.push(email);
      const result = await requestJson(page, "/api/management/users", "POST", {
        name: `${prefix} user ${index}`,
        email,
        role: "Viewer",
        password: "PagingPassword123!",
      });
      expect(result.status).toBe(204);
    }

    await page.reload();
    await page.getByLabel("Zoek gebruikers").fill(prefix);
    await expect(page.getByText("1 / 2", { exact: true })).toBeVisible();
    await expect(page.getByRole("row").filter({ hasText: `${prefix} user 0` })).toBeVisible();
    await page.getByRole("button", { name: "Volgende →" }).click();
    await expect(page.getByRole("row").filter({ hasText: `${prefix} user 7` })).toBeVisible();
    await page.getByRole("button", { name: "← Vorige" }).click();

    await page.getByRole("button", { name: "Alles selecteren" }).click();
    await expect(page.getByText("8 gebruikers geselecteerd")).toBeVisible();
    await page.getByRole("button", { name: "Wissen" }).click();
    await expect(page.getByText("0 gebruikers geselecteerd")).toBeVisible();

    await page.getByRole("button", { name: "Alles selecteren" }).click();
    page.once("dialog", dialog => dialog.accept());
    await page.getByRole("button", { name: "Verwijder geselecteerde" }).click();
    await expect(page.getByText("0 gebruikers geselecteerd")).toBeVisible();
    await expect(page.getByText("0 gebruiker(s) in dit filter")).toBeVisible();
  } finally {
    const usersResponse = await page.evaluate(async () => {
      const response = await fetch("/api/management/users");
      return response.ok ? response.json() : [];
    });
    for (const user of usersResponse.filter(item => createdEmails.includes(item.email))) {
      await requestJson(page, `/api/management/users/${encodeURIComponent(user.id)}`, "DELETE");
    }
  }
});
