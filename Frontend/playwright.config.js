import { defineConfig, devices } from "@playwright/test";
import { randomUUID } from "node:crypto";

const api = "http://127.0.0.1:5191";
const site = "http://127.0.0.1:5190";
process.env.E2E_EMAIL ||= `viewer-${randomUUID()}@example.invalid`;
process.env.E2E_PASSWORD ||= `T9!${randomUUID()}a`;

export default defineConfig({
  testDir: "./tests/e2e",
  outputDir: "./test-results",
  workers: 1,
  forbidOnly: true,
  retries: 0,
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: site,
    timezoneId: "Europe/Amsterdam",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: [
    {
      command: "dotnet build ../Backend.E2E -c Release -m:1 -p:UseSharedCompilation=false && dotnet ../Backend.E2E/bin/Release/net10.0/Backend.E2E.dll",
      wait: { stdout: /E2E_DATABASE_READY/ },
      env: {
        E2E_API: api,
        E2E_EMAIL: process.env.E2E_EMAIL,
        E2E_PASSWORD: process.env.E2E_PASSWORD,
        DOTNET_ENVIRONMENT: "Testing",
        DOTNET_HOSTBUILDER__RELOADCONFIGONCHANGE: "false",
        ASPNETCORE_ENVIRONMENT: "Testing",
      },
      timeout: 120_000,
    },
    {
      command: "npm run dev -- --host 127.0.0.1 --port 5190 --strictPort",
      url: site,
      env: { VITE_BACKEND_TARGET: api, VITE_API_BASE_URL: "/api" },
      timeout: 60_000,
    },
  ],
});
