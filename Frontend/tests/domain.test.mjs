import test from "node:test";
import assert from "node:assert/strict";

const { measurementStatus, deviceMeasurementStatus, START_ZONES } = await import("../src/lib/domain.js");
const { getIsometricScene, projectSensorToIsometric, unprojectSensorFromIsometric } = await import("../src/lib/isometric.js");

test("API readings use zone thresholds and preserve stale or missing status", () => {
  const now = Date.now();
  const base = { measurementType: "temperature", timestampUtc: new Date(now).toISOString(), status: "current" };
  const zone = START_ZONES.Noord;
  assert.equal(measurementStatus({ ...base, value: 22 }, zone, now), "good");
  assert.equal(measurementStatus({ ...base, value: 30 }, zone, now), "warning");
  assert.equal(measurementStatus({ ...base, value: 36 }, zone, now), "danger");
  assert.equal(measurementStatus({ ...base, value: 22, status: "stale" }, zone, now), "stale");
  assert.equal(measurementStatus({ ...base, value: null, status: "missing", timestampUtc: null }, zone, now), "offline");
});

test("one device status reflects its most urgent reading", () => {
  const now = Date.now();
  const current = (measurementType, value) => ({ measurementType, value, status: "current", timestampUtc: new Date(now).toISOString() });
  const zone = START_ZONES.Noord;
  assert.equal(deviceMeasurementStatus([
    current("temperature", 22), current("humidity", 62), current("pressure", 1013)
  ], zone, now), "good");
  assert.equal(deviceMeasurementStatus([
    current("temperature", 22), current("humidity", 85), current("pressure", 1013)
  ], zone, now), "warning");
  assert.equal(deviceMeasurementStatus([
    current("temperature", 36), { ...current("humidity", 62), status: "stale" }, current("pressure", 1013)
  ], zone, now), "danger");
  assert.equal(deviceMeasurementStatus([], zone, now), "offline");
});

test("isometric projection round-trips valid points", () => {
  for (const zone of Object.values(START_ZONES)) {
    const scene = getIsometricScene(zone);
    assert.ok(scene);
    for (const point of [{ x: 12, y: 14 }, { x: 50, y: 50 }, { x: 90, y: 90 }]) {
      const projected = projectSensorToIsometric(point, scene);
      const recovered = unprojectSensorFromIsometric(projected, scene);
      assert.ok(Math.abs(recovered.x - point.x) < 1e-6);
      assert.ok(Math.abs(recovered.y - point.y) < 1e-6);
    }
  }
});
