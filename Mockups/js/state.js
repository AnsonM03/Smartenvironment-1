"use strict";

export const STORAGE = "smart-greenhouse-sprint2-demo-v1";
export const STALE_AFTER_MS = 15 * 60 * 1000;
export const TYPES = {
  temperature: { label: "Temperatuur", unit: "°C", decimals: 1 },
  humidity: { label: "Luchtvochtigheid", unit: "%", decimals: 0 },
  pressure: { label: "Luchtdruk", unit: "hPa", decimals: 0 }
};
export const START_ZONES = {
  Noord: { greenhouse: "Glazen kas", crop: "Tomaat", limits: { temperature: [15, 18, 28, 33], humidity: [40, 55, 80, 92], pressure: [970, 990, 1040, 1070] } },
  Zuid: { greenhouse: "Foliekas", crop: "Komkommer", limits: { temperature: [15, 18, 28, 33], humidity: [42, 52, 78, 90], pressure: [970, 990, 1040, 1070] } }
};
const sensorRows = [
  ["T-101", "Noord", "temperature", 22.8], ["T-102", "Noord", "temperature", 23.4], ["T-103", "Noord", "temperature", 24.1],
  ["H-101", "Noord", "humidity", 62], ["H-102", "Noord", "humidity", 85], ["H-103", "Noord", "humidity", 59],
  ["P-101", "Noord", "pressure", 1013], ["P-102", "Noord", "pressure", 1011],
  ["T-201", "Zuid", "temperature", 21.2], ["T-202", "Zuid", "temperature", 34.5], ["T-203", "Zuid", "temperature", 22.9],
  ["H-201", "Zuid", "humidity", 58], ["H-202", "Zuid", "humidity", 65], ["H-203", "Zuid", "humidity", 61],
  ["P-201", "Zuid", "pressure", 1009], ["P-202", "Zuid", "pressure", null]
];
export const sensors = sensorRows.map(([id, zone, type, value]) => ({ id, zone, type, value, online: value !== null, updated: new Date().toISOString() }));
export const START_USERS = [{ id: "admin-1", name: "Mark", email: "mark@example.com", role: "Admin", locked: true }, { id: "u-2", name: "Sanne", email: "sanne@example.com", role: "Viewer" }, ...["Liam", "Noor", "Fatima", "David", "Emma", "Milan", "Sarah", "Yara", "Adam", "Bram", "Eva"].map((name, i) => ({ id: `u-${i + 3}`, name, email: `${name.toLowerCase()}@example.com`, role: i % 3 === 0 ? "Operator" : "Viewer" }))];
function saved() { try { return JSON.parse(localStorage.getItem(STORAGE)) || {}; } catch { return {}; } }
const initial = saved();
export const store = {
  zones: initial.zones && initial.zones.Noord && initial.zones.Zuid ? initial.zones : structuredClone(START_ZONES),
  users: Array.isArray(initial.users) ? initial.users : structuredClone(START_USERS),
  alerts: Array.isArray(initial.alerts) ? initial.alerts : [],
  theme: initial.theme === "light" ? "light" : "dark",
  notifications: initial.notifications !== false,
  role: sessionStorage.getItem("smart-greenhouse-role") || "admin",
  metric: "temperature",
  userPage: 1,
  lastUpdated: new Date()
};
export function persist() { localStorage.setItem(STORAGE, JSON.stringify({ zones: store.zones, users: store.users, alerts: store.alerts, theme: store.theme, notifications: store.notifications })); }
export function fmt(value, decimals = 0) { return Number(value).toLocaleString("nl-NL", { minimumFractionDigits: decimals, maximumFractionDigits: decimals }); }
export function sensorState(sensor) {
  if (!sensor.online) return "offline";
  if (Date.now() - new Date(sensor.updated).getTime() > STALE_AFTER_MS) return "stale";
  const [dangerLow, goodLow, goodHigh, dangerHigh] = store.zones[sensor.zone].limits[sensor.type];
  if (sensor.value < dangerLow || sensor.value > dangerHigh) return "danger";
  if (sensor.value < goodLow || sensor.value > goodHigh) return "warning";
  return "good";
}
export const STATUS = { good: ["Optimaal", "good"], warning: ["Waarschuwing", "warning"], danger: ["Gevaar", "danger"], stale: ["Verouderd", "stale"], offline: ["Offline", "offline"] };
