import { test, expect } from "@playwright/test";

test("frontend shell loads", async ({ page }) => {
  const pageErrors = [];
  page.on("pageerror", error => pageErrors.push(error.message));
  const consoleErrors = [];
  page.on("console", message => {
    if (message.type() === "error") consoleErrors.push(message.text());
  });

  await page.route("**/api/metingen/catalogus", async route => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ devices: [], zones: [] }),
    });
  });
  await page.route("**/api/metingen/actueel", async route => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: "[]",
    });
  });

  await page.goto("/");

  expect(pageErrors).toEqual([]);
  expect(consoleErrors).toEqual([]);
  await expect(
    page.getByRole("heading", { name: "Inzicht in het klimaat van de kas" })
  ).toBeVisible();
  await expect(page.getByRole("alert")).toHaveCount(0);
});
