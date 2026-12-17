import { expect, login, test } from "./fixtures/base.js";

const routes = [
  { path: "/", heading: "Inzicht in het klimaat van de kas" },
  { path: "/sensors", heading: "Kies een zone" },
  { path: "/alerts", heading: "Waarschuwingen" },
  { path: "/settings", heading: "Instellingen" },
  { path: "/account", heading: "Mijn account" },
];

test("hoofdschermen blijven bruikbaar zonder horizontale overflow op drie breedtes", async ({ page }) => {
  await login(page);

  for (const width of [390, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    for (const route of routes) {
      await page.goto(route.path);
      await expect(page.getByRole("heading", { name: route.heading })).toBeVisible();
      await expect.poll(() => page.evaluate(() =>
        document.documentElement.scrollWidth <= window.innerWidth
      )).toBe(true);
    }
  }
});
