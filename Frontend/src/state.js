export const STORAGE = "smart-greenhouse-html-prototype-v4";
export const STALE_AFTER_MS = 15 * 60 * 1000;
export const TYPES = {
  temperature: { label: "Temperatuur", unit: "°C", decimals: 1, color: "#e58b48" },
  humidity: { label: "Luchtvochtigheid", unit: "%", decimals: 0, color: "#4b9bd4" },
  pressure: { label: "Luchtdruk", unit: "hPa", decimals: 0, color: "#9b83d5" }
};
export const STATUS = {
  good: ["Optimaal", "good"], warning: ["Waarschuwing", "warning"],
  danger: ["Gevaar", "danger"], stale: ["Verouderd", "stale"], offline: ["Offline", "offline"]
};
export const START_ZONES = {
  Noord: { greenhouse: "Glazen kas", crop: "Tomaat", limits: { temperature: [15, 18, 28, 33], humidity: [40, 55, 80, 92], pressure: [970, 990, 1040, 1070] } },
  Zuid: { greenhouse: "Foliekas", crop: "Komkommer", limits: { temperature: [15, 18, 28, 33], humidity: [42, 52, 78, 90], pressure: [970, 990, 1040, 1070] } }
};
const START_USERS = [
  { id: "owner-1", name: "Mark de Vries", email: "mark@example.com", role: "Owner", locked: true },
  { id: "u-2", name: "Sanne Bakker", email: "sanne@example.com", role: "Viewer" },
  { id: "u-3", name: "Liam Jansen", email: "liam@example.com", role: "Admin" },
  { id: "u-4", name: "Noor Visser", email: "noor@example.com", role: "Viewer" }
];
function makeSensors(zones) {
  const rows = [];
  const readings = {
    Noord: { temperature: [22.8, 23.4, 24.1], humidity: [62, 85, 59], pressure: [1013, 1011, 1008] },
    Zuid: { temperature: [21.2, 34.5, 22.9], humidity: [58, 65, 61], pressure: [1009, null, 1012] }
  };
  Object.keys(zones).forEach((zone, zi) => {
    Object.entries(readings[zi === 0 ? "Noord" : "Zuid"] || readings.Noord).forEach(([type, values]) => {
      values.forEach((value, i) => rows.push({
        id: `${type === "temperature" ? "T" : type === "humidity" ? "H" : "P"}-${zi + 1}0${i + 1}`,
        zone, type, value, online: value !== null,
        updated: new Date(Date.now() - (i === 2 ? 4 : 1) * 60_000).toISOString()
      }));
    });
  });
  return rows;
}
function seedHistory(zones) {
  const history = {};
  Object.keys(TYPES).forEach(type => {
    const base = type === "temperature" ? 23 : type === "humidity" ? 62 : 1012;
    const amplitude = type === "temperature" ? 2.4 : type === "humidity" ? 8 : 3;
    history[type] = Array.from({ length: 24 }, (_, i) => ({
      time: new Date(Date.now() - (23 - i) * 60 * 60 * 1000).toISOString(),
      value: Number((base + Math.sin(i * .55) * amplitude + Math.cos(i * .19) * amplitude * .35).toFixed(TYPES[type].decimals))
    }));
  });
  return history;
}
function seedZoneHistory(zones) {
  const result = {};
  Object.keys(zones).forEach((zone, index) => {
    result[zone] = {};
    Object.keys(TYPES).forEach(type => {
      const base = type === "temperature" ? (index === 0 ? 23.4 : 22.1) : type === "humidity" ? (index === 0 ? 63 : 60) : (index === 0 ? 1012 : 1010);
      const amplitude = type === "temperature" ? 2 : type === "humidity" ? 7 : 2.5;
      result[zone][type] = Array.from({ length: 24 }, (_, i) => ({
        time: new Date(Date.now() - (23 - i) * 60 * 60 * 1000).toISOString(),
        value: Number((base + Math.sin(i * .55 + index * .4) * amplitude + Math.cos(i * .19) * amplitude * .3).toFixed(TYPES[type].decimals))
      }));
    });
  });
  return result;
}
function syncHistoryWithSensors(historyByZone, sensors) {
  sensors.forEach(sensor => {
    if (!sensor.online || sensor.value === null) return;
    historyByZone[sensor.zone] ||= {};
    historyByZone[sensor.zone][sensor.type] ||= [];
    const series = historyByZone[sensor.zone][sensor.type];
    const alreadyPresent = series.some(point => point.time === sensor.updated && point.value === sensor.value);
    if (!alreadyPresent) series.push({ time: sensor.updated, value: sensor.value });
    historyByZone[sensor.zone][sensor.type] = series
      .sort((a, b) => new Date(a.time) - new Date(b.time))
      .slice(-48);
  });
  return historyByZone;
}
function readSaved() {
  try { return JSON.parse(localStorage.getItem(STORAGE) || "null") || {}; }
  catch { return {}; }
}
const initial = readSaved();
const zones = initial.zones && Object.keys(initial.zones).length ? initial.zones : structuredClone(START_ZONES);
const demoSensors = Array.isArray(initial.sensors) && initial.sensors.length ? initial.sensors : makeSensors(zones);
demoSensors.forEach((sensor, index) => {
  const column = index % 3;
  const row = Math.floor(index / 3) % 3;
  sensor.location = sensor.location && Number.isFinite(Number(sensor.location.x)) && Number.isFinite(Number(sensor.location.y))
    ? { x: Number(sensor.location.x), y: Number(sensor.location.y) }
    : { x: 18 + column * 30, y: 22 + row * 25 };
  sensor.displayName ||= "";
});
export const store = {
  zones,
  sensors: demoSensors,
  users: Array.isArray(initial.users) ? initial.users : structuredClone(START_USERS),
  alerts: Array.isArray(initial.alerts) && initial.alerts.length ? initial.alerts : [
    { id: "alert-demo-1", key: "T-202-danger", sensorId: "T-202", zone: "Zuid", type: "temperature", value: 34.5, level: "danger", title: "Temperatuur te hoog", description: "De temperatuur ligt boven de ingestelde bovengrens.", created: new Date(Date.now() - 18 * 60_000).toISOString(), state: "open" },
    { id: "alert-demo-2", key: "H-102-warning", sensorId: "H-102", zone: "Noord", type: "humidity", value: 85, level: "warning", title: "Luchtvochtigheid loopt op", description: "De luchtvochtigheid nadert de bovengrens voor deze zone.", created: new Date(Date.now() - 47 * 60_000).toISOString(), state: "working" },
    { id: "alert-demo-3", key: "P-202-offline", sensorId: "P-202", zone: "Zuid", type: "pressure", value: null, level: "offline", title: "Sensor niet bereikbaar", description: "Er is geen actuele luchtdrukmeting ontvangen.", created: new Date(Date.now() - 76 * 60_000).toISOString(), state: "open" },
    { id: "alert-demo-4", key: "T-102-resolved", sensorId: "T-102", zone: "Noord", type: "temperature", value: 29, level: "warning", title: "Temperatuur kort buiten streefwaarde", description: "De temperatuur is inmiddels terug binnen de streefwaarde.", created: new Date(Date.now() - 3 * 60 * 60_000).toISOString(), state: "resolved", resolved: new Date(Date.now() - 2 * 60 * 60_000).toISOString() }
  ],
  history: initial.history || seedHistory(zones),
  historyByZone: syncHistoryWithSensors(initial.historyByZone || seedZoneHistory(zones), demoSensors),
  theme: initial.theme === "dark" ? "dark" : "light",
  notifications: initial.notifications !== false,
  refreshInterval: initial.refreshInterval || "60",
  soundAlerts: Boolean(initial.soundAlerts),
  role: localStorage.getItem("smart-greenhouse-role") || "owner",
  metric: "temperature",
  userPage: 1,
  lastUpdated: new Date()
};
export function persist() {
  try {
    localStorage.setItem(STORAGE, JSON.stringify({
      zones: store.zones, sensors: store.sensors, users: store.users, alerts: store.alerts,
      history: store.history, historyByZone: store.historyByZone, theme: store.theme, notifications: store.notifications,
      refreshInterval: store.refreshInterval, soundAlerts: store.soundAlerts
    }));
    localStorage.setItem("smart-greenhouse-role", store.role);
  } catch (error) { console.warn("Demo-opslag niet beschikbaar:", error); }
}
export function fmt(value, decimals = 0) {
  return Number(value).toLocaleString("nl-NL", { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
}
export function sensorState(sensor) {
  if (!sensor.online || sensor.value === null) return "offline";
  if (Date.now() - new Date(sensor.updated).getTime() > STALE_AFTER_MS) return "stale";
  const limits = store.zones[sensor.zone]?.limits?.[sensor.type];
  if (!limits) return "good";
  const [dangerLow, goodLow, goodHigh, dangerHigh] = limits;
  if (sensor.value < dangerLow || sensor.value > dangerHigh) return "danger";
  if (sensor.value < goodLow || sensor.value > goodHigh) return "warning";
  return "good";
}
