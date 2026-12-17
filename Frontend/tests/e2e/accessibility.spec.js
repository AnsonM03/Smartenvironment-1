import AxeBuilder from "@axe-core/playwright";
import { expect, login, loginAsOwner, test } from "./fixtures/base.js";

async function expectAccessible(page) {
  await page.addStyleTag({ content: "*, *::before, *::after { animation: none !important; transition: none !important; }" });
  const result = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  expect(result.violations.map(({ id, impact, description, nodes }) => ({
    id,
    impact,
    description,
    nodes: nodes.map(({ target, html, failureSummary }) => ({ target, html, failureSummary })),
  }))).toEqual([]);
}

test("login en hoofdschermen voldoen aan toegankelijkheidsbasics", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Inloggen" })).toBeVisible();
  await expectAccessible(page);
  await login(page);

  for (const route of ["/", "/sensors", "/alerts", "/settings", "/account"]) {
    await page.goto(route);
    await expectAccessible(page);
  }
});

test("Owner-beheer en modals hebben namen, focusbediening en Escape-sluiting", async ({ page }) => {
  await loginAsOwner(page);
  await page.goto("/management");
  await expectAccessible(page);

  await page.goto("/settings?manage=zones");
  await expect(page.getByRole("status")).toHaveCount(0);
  await page.getByRole("button", { name: "Zone toevoegen", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Zone toevoegen" });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole("button", { name: "Sluiten" })).toBeFocused();
  await expectAccessible(page);
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Zone toevoegen", exact: true })).toBeFocused();
});
