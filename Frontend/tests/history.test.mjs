import test from "node:test";
import assert from "node:assert/strict";
import {
  fetchAvailableMeasurementDays,
  fetchMeasurementHistory
} from "../src/api/history.js";

test("loads and validates available measurement days", async () => {
  const originalFetch = globalThis.fetch;
  let requestUrl;
  globalThis.fetch = async url => {
    requestUrl = url;
    return {
      ok: true,
      status: 200,
      headers: { get: () => "application/json" },
      json: async () => ({ dates: ["2026-12-17", "2026-12-18", "2026-12-17"] })
    };
  };

  try {
    const dates = await fetchAvailableMeasurementDays("sensor / 1", "humidity");

    assert.equal(
      requestUrl,
      "/api/metingen/sensor%20%2F%201/beschikbare-dagen?metric=humidity"
    );
    assert.deepEqual(dates, ["2026-12-17", "2026-12-18"]);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("loads database measurements for a selected UTC range", async () => {
  const originalFetch = globalThis.fetch;
  let requestUrl;
  const row = { timestampUtc: "2026-12-18T10:00:00Z", temperature: 20 };
  globalThis.fetch = async url => {
    requestUrl = url;
    return {
      ok: true,
      status: 200,
      headers: { get: () => "application/json" },
      json: async () => [row]
    };
  };

  try {
    const history = await fetchMeasurementHistory("sensor-1", {
      start: Date.parse("2026-12-18T09:00:00Z"),
      end: Date.parse("2026-12-18T11:00:00Z")
    });

    assert.match(requestUrl, /^\/api\/metingen\/sensor-1\/historie\?/);
    assert.match(requestUrl, /startUtc=2026-12-18T09%3A00%3A00\.000Z/);
    assert.match(requestUrl, /endUtc=2026-12-18T11%3A00%3A00\.000Z/);
    assert.deepEqual(history, [row]);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
