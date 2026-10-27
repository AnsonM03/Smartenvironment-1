import { store, TYPES, STATUS, sensorState, persist, fmt } from "./state.js";
import { $, pageStart, tag, td, notify, createAlerts, applySharedUi } from "./common.js";
function fillZoneFilter() {
  const select = $("zone-filter"), selected = select.value || "all";
  select.replaceChildren(new Option("Alle zones", "all"));
  Object.keys(store.zones).forEach(zone => select.add(new Option(`Zone ${zone}`, zone)));
  select.value = store.zones[selected] ? selected : "all";
}
function render() {
  const zone = $("zone-filter").value, status = $("sensor-status-filter").value;
  Object.keys(TYPES).forEach(type => {
    const values = store.sensors.filter(s => s.online && s.type === type && (zone === "all" || s.zone === zone));
    const average = values.reduce((sum, s) => sum + s.value, 0) / (values.length || 1);
    $(`avg-${type}`).textContent = values.length ? `${fmt(average, TYPES[type].decimals)} ${TYPES[type].unit}` : "—";
  });
  $("last-updated").textContent = store.lastUpdated.toLocaleString("nl-NL");
  const target = $("sensor-rows"); target.replaceChildren();
  const filtered = store.sensors.filter(s => (zone === "all" || s.zone === zone) && (status === "all" || sensorState(s) === status));
  $("sensor-empty").hidden = filtered.length > 0;
  filtered.forEach(sensor => {
    const state = sensorState(sensor), row = document.createElement("tr");
    row.append(td(sensor.id), td(`Zone ${sensor.zone}`), td(store.zones[sensor.zone]?.crop || "Onbekend"), td(TYPES[sensor.type].label), td(sensor.online ? `${fmt(sensor.value, TYPES[sensor.type].decimals)} ${TYPES[sensor.type].unit}` : "—"));
    const statusCell = document.createElement("td"); statusCell.append(tag(STATUS[state][0], state));
    const connection = document.createElement("td"); connection.append(tag(sensor.online ? "Online" : "Offline", sensor.online ? "good" : "offline"));
    row.append(statusCell, connection, td(sensor.online ? new Date(sensor.updated).toLocaleTimeString("nl-NL", { hour: "2-digit", minute: "2-digit" }) : "Geen actuele data")); target.append(row);
  });
  drawChart();
}
function drawChart() {
  const svg = $("history-chart"), zone = $("zone-filter").value, type = store.metric, spec = TYPES[type];
  const history = (zone === "all" ? store.history[type] : store.historyByZone[zone]?.[type]) || [];
  const points = history.slice(-24);
  const values = points.map(p => p.value);
  if (!points.length) { svg.replaceChildren(); $("chart-detail").textContent = "Nog geen historische demo-metingen."; return; }
  const pad = { left: 66, right: 22, top: 25, bottom: 43 }, width = 900, height = 285;
  let min = Math.min(...values), max = Math.max(...values); const spread = max - min || (type === "pressure" ? 4 : 2); min -= spread * .18; max += spread * .18;
  const px = i => pad.left + i * (width - pad.left - pad.right) / Math.max(points.length - 1, 1);
  const py = v => pad.top + (max - v) / (max - min) * (height - pad.top - pad.bottom);
  const ns = "http://www.w3.org/2000/svg"; svg.replaceChildren();
  const node = (name, attrs = {}, text = "") => { const el = document.createElementNS(ns, name); Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, String(v))); if (text !== "") el.textContent = text; svg.append(el); return el; };
  const css = getComputedStyle(document.body), muted = css.getPropertyValue("--muted").trim() || "#aab4af", edge = css.getPropertyValue("--edge").trim() || "#405047";
  for (let i = 0; i < 5; i++) {
    const val = max - i * (max - min) / 4, y = py(val);
    node("line", { x1: pad.left, y1: y, x2: width - pad.right, y2: y, stroke: edge, "stroke-width": 1 });
    node("text", { x: pad.left - 10, y: y + 4, fill: muted, "font-size": 11, "text-anchor": "end" }, `${fmt(val, spec.decimals)}`);
  }
  const line = points.map((p, i) => `${px(i)},${py(p.value)}`).join(" ");
  const area = `${pad.left},${height - pad.bottom} ${line} ${px(points.length - 1)},${height - pad.bottom}`;
  node("polygon", { points: area, fill: spec.color, "fill-opacity": .12 });
  node("polyline", { points: line, fill: "none", stroke: spec.color, "stroke-width": 3, "stroke-linecap": "round", "stroke-linejoin": "round" });
  [0, Math.floor((points.length - 1) / 2), points.length - 1].forEach(i => {
    const date = new Date(points[i].time); node("text", { x: px(i), y: height - 14, fill: muted, "font-size": 11, "text-anchor": i === 0 ? "start" : i === points.length - 1 ? "end" : "middle" }, date.toLocaleTimeString("nl-NL", { hour: "2-digit", minute: "2-digit" }));
  });
  points.forEach((point, i) => {
    const circle = node("circle", { cx: px(i), cy: py(point.value), r: 4.5, fill: spec.color, stroke: css.getPropertyValue("--surface").trim() || "#202820", "stroke-width": 2, tabindex: 0, role: "button", "aria-label": `${new Date(point.time).toLocaleString("nl-NL")}: ${fmt(point.value, spec.decimals)} ${spec.unit}` });
    const detail = () => { $("chart-detail").textContent = `${new Date(point.time).toLocaleString("nl-NL", { weekday: "short", day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })} · ${spec.label}: ${fmt(point.value, spec.decimals)} ${spec.unit} · demo-historie`; };
    circle.addEventListener("mouseenter", detail); circle.addEventListener("focus", detail); circle.addEventListener("click", detail); circle.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); detail(); } });
  });
  $("chart-detail").textContent = `${spec.label} (${spec.unit}) · ${zone === "all" ? "alle zones gemiddeld" : `Zone ${zone}`} · laatste ${points.length} uur, gesimuleerd`;
}
function playAlertTone() {
  try {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;
    const context = new AudioContextClass(), oscillator = context.createOscillator(), gain = context.createGain();
    oscillator.type = "sine"; oscillator.frequency.value = 740; gain.gain.value = 0.035;
    oscillator.connect(gain); gain.connect(context.destination); oscillator.start(); oscillator.stop(context.currentTime + 0.13);
    oscillator.onended = () => context.close();
  } catch { /* Audio is optional in this demo. */ }
}
function refresh(silent = false) {
  store.sensors.forEach(s => {
    if (!s.online) return;
    const delta = s.type === "temperature" ? .9 : s.type === "humidity" ? 3 : 1.5;
    const [low, , , high] = store.zones[s.zone]?.limits?.[s.type] || [0, 0, 100, 110];
    s.value = Number(Math.max(low - 2, Math.min(high + 2, s.value + (Math.random() - .5) * delta)).toFixed(TYPES[s.type].decimals));
    s.updated = new Date().toISOString();
  });
  const now = new Date(); store.lastUpdated = now;
  Object.keys(TYPES).forEach(type => {
    const values = store.sensors.filter(s => s.online && s.type === type).map(s => s.value);
    if (values.length) {
      const average = values.reduce((a, b) => a + b, 0) / values.length;
      store.history[type].push({ time: now.toISOString(), value: Number(average.toFixed(TYPES[type].decimals)) });
      store.history[type] = store.history[type].slice(-48);
      Object.keys(store.zones).forEach(zone => {
        const zoneValues = store.sensors.filter(s => s.online && s.type === type && s.zone === zone).map(s => s.value);
        if (!zoneValues.length) return;
        const zoneAverage = zoneValues.reduce((a, b) => a + b, 0) / zoneValues.length;
        store.historyByZone[zone] ||= {};
        store.historyByZone[zone][type] ||= [];
        store.historyByZone[zone][type].push({ time: now.toISOString(), value: Number(zoneAverage.toFixed(TYPES[type].decimals)) });
        store.historyByZone[zone][type] = store.historyByZone[zone][type].slice(-48);
      });
    }
  });
  persist(); const newAlerts = createAlerts(); if (store.soundAlerts && newAlerts > 0) playAlertTone(); render(); applySharedUi(); if (!silent) notify("Demo-metingen bijgewerkt. Er zijn geen echte sensoren verbonden.");
}
document.addEventListener("DOMContentLoaded", () => {
  pageStart(); fillZoneFilter();
  const params = new URLSearchParams(location.search); if (params.has("status")) $("sensor-status-filter").value = params.get("status");
  $("zone-filter").addEventListener("change", render); $("sensor-status-filter").addEventListener("change", render); $("refresh-sensors").addEventListener("click", refresh);
  document.querySelectorAll("[data-metric]").forEach(button => button.addEventListener("click", () => { store.metric = button.dataset.metric; document.querySelectorAll("[data-metric]").forEach(item => item.classList.toggle("active", item === button)); drawChart(); }));
  render();
  const interval = store.refreshInterval === "manual" ? 0 : Number(store.refreshInterval) * 1000;
  if (interval > 0 && Number.isFinite(interval)) window.setInterval(() => refresh(true), interval);
});
