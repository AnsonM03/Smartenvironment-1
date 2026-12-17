import { test, expect } from "@playwright/test";

test("Vite stuurt een echte Identity-sessie door naar de testdatabase", async ({ request }) => {
  expect((await request.get("/api/auth/me")).status()).toBe(401);
  const login = await request.post("/api/auth/login", {
    headers: { "X-Dashboard-Request": "1" },
    data: { email: process.env.E2E_EMAIL, password: process.env.E2E_PASSWORD },
  });
  expect(login.status()).toBe(204);
  const me = await request.get("/api/auth/me");
  expect(me.status()).toBe(200);
  expect(await me.json()).toMatchObject({ role: "Viewer", email: process.env.E2E_EMAIL });
  const catalog = await request.get("/api/metingen/catalogus");
  expect(catalog.status()).toBe(200);
  expect((await catalog.json()).zones).toHaveLength(2);
  const readings = await request.get("/api/metingen/actueel");
  expect(readings.status()).toBe(200);
  const rows = await readings.json();
  expect(rows).toHaveLength(9);
  expect(rows.filter(row => row.status === "current")).toHaveLength(3);
  expect(rows.filter(row => row.status === "stale")).toHaveLength(3);
  expect(rows.filter(row => row.status === "missing")).toHaveLength(3);
});
