import { STALE_AFTER_MS, TYPES, START_ZONES } from "../data/appDefaults.js";

export { TYPES, START_ZONES };
export const fmt = (value, decimals = 0) => value == null ? "—" : Number(value).toLocaleString("nl-NL", { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
export const canManage = role => role === "owner" || role === "admin";
export const clamp = (n, low = 0, high = 100) => Math.min(high, Math.max(low, Number(n) || 0));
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
