import test from "node:test";
import assert from "node:assert/strict";
import {
  getMeasurementsForZone,
  normalizeLatestMeasurements
} from "../src/lib/latest-measurements.js";
import { fetchLatestMeasurements } from "../src/api/measurements.js";
import { ApiError } from "../src/api/client.js";

const currentReading = {
  deviceId: "device-01",
  sensorName: "Meetpunt 01",
  measurementType: "temperature",
  value: 22.04,
  unit: "°C",
  timestampUtc: "2026-11-29T10:00:00Z",
  greenhouseName: "Glazen kas",
  zoneName: "Noord",
  status: "current"
};

test("accepts current, stale, and missing readings from the database API", () => {
  const staleReading = {
    ...currentReading,
    measurementType: "pressure",
    value: 1018.2,
    unit: "hPa",
    timestampUtc: "2026-11-29T08:00:00Z",
    status: "stale"
  };
  const missingReading = {
    ...currentReading,
    measurementType: "humidity",
    value: null,
    timestampUtc: null,
    status: "missing"
  };

  assert.deepEqual(
    normalizeLatestMeasurements([currentReading, staleReading, missingReading]),
    [currentReading, staleReading, missingReading]
  );
});

test("rejects malformed or contradictory measurement rows", () => {
  assert.throws(
    () => normalizeLatestMeasurements({ readings: [currentReading] }),
    /geen lijst/
  );
  assert.throws(
    () => normalizeLatestMeasurements([{ ...currentReading, status: "missing" }]),
    /ongeldige meetregel/
  );
  assert.throws(
    () => normalizeLatestMeasurements([{ ...currentReading, timestampUtc: null }]),
    /ongeldige meetregel/
  );
  assert.throws(
    () => normalizeLatestMeasurements([{ ...currentReading, timestampUtc: "not-a-date" }]),
    /ongeldige meetregel/
  );
  assert.throws(
    () => normalizeLatestMeasurements([{ ...currentReading, value: Number.POSITIVE_INFINITY }]),
    /ongeldige meetregel/
  );
  assert.throws(
    () => normalizeLatestMeasurements([{ ...currentReading, measurementType: "unknown" }]),
    /ongeldige meetregel/
  );
});

test("returns no measurements until a zone is selected and scopes rows to that zone", () => {
  const otherZone = { ...currentReading, greenhouseName: "Andere kas", zoneName: "Zuid" };
  const selectedZone = { zoneName: currentReading.zoneName };

  assert.deepEqual(getMeasurementsForZone([currentReading, otherZone], null), []);
  assert.deepEqual(getMeasurementsForZone([currentReading, otherZone], selectedZone), [currentReading]);
});

test("surfaces backend outages instead of returning demo measurements", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => ({
    ok: false,
    status: 503,
    json: async () => ({ title: "Database unavailable" })
  });

  try {
    await assert.rejects(
      fetchLatestMeasurements(),
      error => error instanceof ApiError
        && error.status === 503
        && error.message === "Database unavailable"
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("passes an AbortSignal through to fetch and preserves cancellation", async () => {
  const originalFetch = globalThis.fetch;
  const controller = new AbortController();
  let receivedSignal;
  globalThis.fetch = async (_url, options) => {
    receivedSignal = options.signal;
    throw new DOMException("The operation was aborted", "AbortError");
  };

  try {
    await assert.rejects(fetchLatestMeasurements({ signal: controller.signal }), { name: "AbortError" });
    assert.equal(receivedSignal, controller.signal);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
