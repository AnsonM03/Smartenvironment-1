import test from "node:test";
import assert from "node:assert/strict";
import { normalizeLatestMeasurements } from "../src/lib/latest-measurements.js";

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

test("accepts current and missing readings from the database API", () => {
  const missingReading = {
    ...currentReading,
    measurementType: "humidity",
    value: null,
    timestampUtc: null,
    status: "missing"
  };

  assert.deepEqual(
    normalizeLatestMeasurements([currentReading, missingReading]),
    [currentReading, missingReading]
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
});
