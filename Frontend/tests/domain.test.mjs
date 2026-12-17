import test from "node:test";
import assert from "node:assert/strict";

const { measurementStatus, deviceMeasurementStatus, canManage, START_ZONES } = await import("../src/lib/domain.js");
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

test("threshold transitions are inclusive at every configured boundary", () => {
  const now = Date.now();
  const zone = { limits: { temperature: [10, 15, 25, 30] } };
  const reading = value => ({
    measurementType: "temperature",
    value,
    timestampUtc: new Date(now).toISOString(),
    status: "current",
  });

  assert.equal(measurementStatus(reading(9.99), zone, now), "danger");
  assert.equal(measurementStatus(reading(10), zone, now), "warning");
  assert.equal(measurementStatus(reading(15), zone, now), "good");
  assert.equal(measurementStatus(reading(25), zone, now), "good");
  assert.equal(measurementStatus(reading(25.01), zone, now), "warning");
  assert.equal(measurementStatus(reading(30), zone, now), "warning");
  assert.equal(measurementStatus(reading(30.01), zone, now), "danger");
});

test("stale readings use the age threshold and missing zone limits remain good", () => {
  const now = Date.now();
  const timestampUtc = new Date(now - 60 * 60 * 1000).toISOString();
  const reading = { measurementType: "temperature", value: 22, timestampUtc, status: "current" };

  assert.equal(measurementStatus(reading, { limits: { temperature: [10, 15, 25, 30] } }, now), "stale");
  assert.equal(measurementStatus({ ...reading, timestampUtc: new Date(now).toISOString() }, {}, now), "good");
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

test("role checks deny missing, mixed-case, and unsupported roles", () => {
  assert.equal(canManage("owner"), true);
  assert.equal(canManage("admin"), true);
  assert.equal(canManage("Viewer"), false);
  assert.equal(canManage(undefined), false);
  assert.equal(canManage("superuser"), false);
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

test("isometric helpers reject unknown scenes and clamp or default invalid positions", () => {
  const scene = getIsometricScene({ greenhouse: "Glazen kas" });
  assert.equal(getIsometricScene({ greenhouse: "onbekend" }), null);
  assert.equal(projectSensorToIsometric({ x: 0, y: 100 }, null), null);
  assert.equal(unprojectSensorFromIsometric({ x: NaN, y: 0 }, scene), null);

  const center = projectSensorToIsometric({ x: "ongeldig", y: null }, scene);
  const expectedCenter = projectSensorToIsometric({ x: 50, y: 50 }, scene);
  assert.deepEqual(center, expectedCenter);
  assert.deepEqual(
    projectSensorToIsometric({ x: -20, y: 130 }, scene),
    projectSensorToIsometric({ x: 0, y: 100 }, scene)
  );
});
