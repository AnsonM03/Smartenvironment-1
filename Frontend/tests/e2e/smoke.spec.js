import { test, expect } from "@playwright/test";

test("frontend shell loads", async ({ page }) => {
  await page.goto("/");

  await expect(page.getByRole("heading", { name: "Inloggen" })).toBeVisible();
});
