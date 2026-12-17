import test from "node:test";
import assert from "node:assert/strict";
import {
  paginateAlerts,
  sortAlertsNewestFirst,
  updateAlertHandling,
  withHandling,
  describeAlert,
} from "../src/lib/measurement-alerts.js";

function alert(id, timestampUtc, deviceId = "device-01", measurementType = "temperature") {
  return { id, timestampUtc, deviceId, measurementType, state: "open" };
}

test("resolving a warning closes older versions of the same sensor and measurement only", () => {
  const older = alert("older", "2026-12-04T10:00:00Z");
  const newer = alert("newer", "2026-12-04T11:00:00Z");
  const otherMeasurement = alert("humidity", "2026-12-04T09:00:00Z", "device-01", "humidity");
  const otherSensor = alert("other-sensor", "2026-12-04T09:00:00Z", "device-02");
  const alerts = [older, newer, otherMeasurement, otherSensor];

  const olderResolved = updateAlertHandling(
    alerts, {}, [older.id], "resolved", "2026-12-04T12:00:00Z"
  );
  const afterOlderResolution = withHandling(alerts, olderResolved);
  assert.equal(afterOlderResolution.find(item => item.id === older.id).state, "resolved");
  assert.equal(afterOlderResolution.find(item => item.id === newer.id).state, "open");
  assert.equal(afterOlderResolution.find(item => item.id === otherMeasurement.id).state, "open");
  assert.equal(afterOlderResolution.find(item => item.id === otherSensor.id).state, "open");

  const latestResolved = updateAlertHandling(
    alerts, olderResolved, [newer.id], "resolved", "2026-12-04T13:00:00Z"
  );
  const unseenOlder = alert("unseen-older", "2026-12-04T08:00:00Z");
  const laterWarning = alert("later", "2026-12-04T14:00:00Z");
  const afterLatestResolution = withHandling([unseenOlder, newer, laterWarning], latestResolved);
  assert.equal(afterLatestResolution.find(item => item.id === unseenOlder.id).state, "resolved");
  assert.equal(afterLatestResolution.find(item => item.id === newer.id).state, "resolved");
  assert.equal(afterLatestResolution.find(item => item.id === laterWarning.id).state, "open");
});

test("newest warnings appear first and pages contain at most ten", () => {
  const alerts = Array.from({ length: 12 }, (_, index) =>
    alert(`alert-${index}`, new Date(Date.UTC(2026, 11, 4, index)).toISOString())
  );
  const sorted = sortAlertsNewestFirst(alerts);
  const firstPage = paginateAlerts(sorted, 1);
  const secondPage = paginateAlerts(sorted, 2);

  assert.equal(firstPage.length, 10);
  assert.equal(firstPage[0].id, "alert-11");
  assert.equal(secondPage.length, 2);
  assert.equal(secondPage[0].id, "alert-1");
  assert.equal(secondPage[1].id, "alert-0");
});

test("working updates only selected alerts and unsupported states are ignored", () => {
  const first = alert("first", "2026-12-04T10:00:00Z");
  const second = alert("second", "2026-12-04T11:00:00Z");
  const alerts = [first, second];
  const handling = updateAlertHandling(alerts, {}, [first.id], "working", "2026-12-04T12:00:00Z");

  assert.equal(withHandling(alerts, handling)[0].state, "working");
  assert.equal(withHandling(alerts, handling)[1].state, "open");
  assert.equal(updateAlertHandling(alerts, handling, [second.id], "unsupported"), handling);
  assert.equal(updateAlertHandling(alerts, handling, ["unknown"], "resolved"), handling);
});

test("handling data restores valid states and ignores corrupt values", () => {
  const alerts = [
    alert("open", "2026-12-04T10:00:00Z"),
    alert("working", "2026-12-04T11:00:00Z"),
    alert("resolved", "2026-12-04T12:00:00Z"),
    alert("corrupt", "2026-12-04T13:00:00Z"),
  ];
  const restored = withHandling(alerts, {
    open: { state: "open" },
    working: { state: "working" },
    resolved: { state: "resolved", resolvedAt: "2026-12-04T14:00:00Z" },
    corrupt: { state: "broken" },
  });

  assert.deepEqual(restored.map(item => item.state), ["open", "working", "resolved", "open"]);
  assert.equal(restored[2].resolvedAt, "2026-12-04T14:00:00Z");
});

test("alert details explain threshold and stale measurement context", () => {
  const threshold = describeAlert({
    level: "danger",
    unit: "°C",
    limits: [10, 15, 25, 30],
  });
  const stale = describeAlert({ level: "stale", staleAfterMinutes: 45 });

  assert.match(threshold.cause, /minimum- of maximumgrens/);
  assert.equal(threshold.threshold, "Zonegrenzen: 10 °C tot 30 °C.");
  assert.equal(stale.threshold, "Maximale meetleeftijd: 45 minuten.");
});
