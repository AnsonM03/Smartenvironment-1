import { STATUS, STALE_AFTER_MS, TYPES, START_ZONES } from "../data/legacySeed.js";

export { STATUS, TYPES, START_ZONES };
export const fmt = (value, decimals = 0) => value == null ? "—" : Number(value).toLocaleString("nl-NL", { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
export const canManage = role => role === "owner" || role === "admin";
export const canEditSensors = canManage;
export const activeAlerts = data => data.alerts.filter(alert => alert.state !== "resolved");
export const clamp = (n, low = 0, high = 100) => Math.min(high, Math.max(low, Number(n) || 0));
export function sensorStatus(sensor, zones, now = Date.now()) {
  if (!sensor.online || sensor.value == null) return "offline";
  if (now - new Date(sensor.updated).getTime() > STALE_AFTER_MS) return "stale";
  const limits = zones[sensor.zone]?.limits?.[sensor.type];
  if (!limits) return "good";
  const [dangerLow, goodLow, goodHigh, dangerHigh] = limits;
  if (sensor.value < dangerLow || sensor.value > dangerHigh) return "danger";
  if (sensor.value < goodLow || sensor.value > goodHigh) return "warning";
  return "good";
}
export function measurementStatus(reading, zone, now = Date.now()) {
  if (!reading || reading.status === "missing" || reading.value == null) return "offline";
  if (reading.status === "stale" || now - Date.parse(reading.timestampUtc) > STALE_AFTER_MS) return "stale";
  const limits = zone?.limits?.[reading.measurementType];
  if (!limits) return "good";
  const [dangerLow, goodLow, goodHigh, dangerHigh] = limits;
  if (reading.value < dangerLow || reading.value > dangerHigh) return "danger";
  if (reading.value < goodLow || reading.value > goodHigh) return "warning";
  return "good";
}
export function deviceMeasurementStatus(readings, zone, now = Date.now()) {
  if (!readings.length) return "offline";
  const states = readings.map(reading => measurementStatus(reading, zone, now));
  return ["danger", "warning", "stale", "offline", "good"].find(state => states.includes(state));
}
export function newAlerts(data) {
  const added = [];
  data.sensors.forEach(sensor => {
    const level = sensorStatus(sensor, data.zones);
    if (level === "good") return;
    const key = `${sensor.id}-${level}`;
    const recent = data.alerts.some(a => a.key === key && Date.now() - new Date(a.created).getTime() < 4 * 60 * 60 * 1000);
    if (recent) return;
    const title = level === "offline" ? "Sensor niet bereikbaar" : level === "stale" ? "Meting verouderd" : level === "danger" ? `${TYPES[sensor.type].label} buiten grenswaarde` : "Waarde buiten streefgebied";
    added.push({ id: `alert-${crypto.randomUUID?.() || Date.now()}`, key, sensorId: sensor.id, zone: sensor.zone, type: sensor.type, value: sensor.value, level, title, description: `Controleer sensor ${sensor.id} in zone ${sensor.zone}. Dit is een gesimuleerde melding.`, created: new Date().toISOString(), state: "open" });
  });
  return added;
}
export function refreshData(data) {
  const next = structuredClone(data);
  next.sensors.forEach(sensor => {
    if (!sensor.online || sensor.value == null) return;
    const delta = sensor.type === "temperature" ? 0.9 : sensor.type === "humidity" ? 3 : 1.5;
    const limits = next.zones[sensor.zone]?.limits?.[sensor.type] || [0, 0, 100, 110];
    sensor.value = Number(Math.max(limits[0] - 2, Math.min(limits[3] + 2, sensor.value + (Math.random() - .5) * delta)).toFixed(TYPES[sensor.type].decimals));
    sensor.updated = new Date().toISOString();
  });
  const now = new Date().toISOString();
  Object.keys(TYPES).forEach(type => {
    const values = next.sensors.filter(s => s.online && s.type === type).map(s => s.value);
    if (!values.length) return;
    const average = values.reduce((a, b) => a + b, 0) / values.length;
    next.history[type] ||= [];
    next.history[type].push({ time: now, value: Number(average.toFixed(TYPES[type].decimals)) });
    next.history[type] = next.history[type].slice(-48);
    for (const zone of Object.keys(next.zones)) {
      const zoneValues = next.sensors.filter(s => s.online && s.zone === zone && s.type === type).map(s => s.value);
      if (!zoneValues.length) continue;
      next.historyByZone[zone] ||= {};
      next.historyByZone[zone][type] ||= [];
      next.historyByZone[zone][type].push({ time: now, value: Number((zoneValues.reduce((a, b) => a + b, 0) / zoneValues.length).toFixed(TYPES[type].decimals)) });
      next.historyByZone[zone][type] = next.historyByZone[zone][type].slice(-48);
    }
  });
  next.alerts.push(...newAlerts(next));
  next.lastUpdated = now;
  return next;
}
