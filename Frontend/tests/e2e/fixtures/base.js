import { expect as baseExpect, test as baseTest } from "@playwright/test";

export const expect = baseExpect;

export const test = baseTest.extend({
  page: async ({ page }, runTest) => {
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    page.on("console", message => {
      if (message.type() === "error" && !message.text().startsWith("Failed to load resource:")) {
        errors.push(message.text());
      }
    });
    await runTest(page);
    expect(errors).toEqual([]);
  },
});

export async function login(page, email = process.env.E2E_EMAIL, password = process.env.E2E_PASSWORD) {
  await page.goto("/");
  await page.getByLabel("E-mailadres").fill(email);
  await page.getByLabel("Wachtwoord").fill(password);
  await page.getByRole("button", { name: "Inloggen" }).click();
  await expect(page.getByRole("heading", { name: "Inzicht in het klimaat van de kas" })).toBeVisible();
}

export async function loginAsOwner(page) {
  await login(page, "owner@test.local", "TestPassword123!");
}
