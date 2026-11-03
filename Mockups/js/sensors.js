import { store, TYPES, STATUS, sensorState, persist, fmt } from "./state.js";
import { $, pageStart, tag, td, notify, createAlerts, applySharedUi } from "./common.js";
function fillZoneFilter() {
  const select = $("zone-filter"), selected = select.value || "all";
  select.replaceChildren(new Option("Alle zones", "all"));
  Object.keys(store.zones).forEach(zone => select.add(new Option(`Zone ${zone}`, zone)));
  select.value = store.zones[selected] ? selected : (Object.keys(store.zones)[0] || "all");
}
function render() {
  const zone = $("zone-filter").value, status = $("sensor-status-filter").value;
  Object.keys(TYPES).forEach(type => {
    const values = store.sensors.filter(s => s.online && s.type === type && (zone === "all" || s.zone === zone));
    const average = values.reduce((sum, s) => sum + s.value, 0) / (values.length || 1);
    $(`avg-${type}`).textContent = values.length ? `${fmt(average, TYPES[type].decimals)} ${TYPES[type].unit}` : "â€”";
  });
  $("last-updated").textContent = store.lastUpdated.toLocaleString("nl-NL");
  const target = $("sensor-rows"); target.replaceChildren();
  const filtered = store.sensors.filter(s => (zone === "all" || s.zone === zone) && (status === "all" || sensorState(s) === status));
  $("sensor-empty").hidden = filtered.length > 0;
  filtered.forEach(sensor => {
    const state = sensorState(sensor), row = document.createElement("tr");
    row.append(td(sensor.id), td(`Zone ${sensor.zone}`), td(store.zones[sensor.zone]?.crop || "Onbekend"), td(TYPES[sensor.type].label), td(sensor.online ? `${fmt(sensor.value, TYPES[sensor.type].decimals)} ${TYPES[sensor.type].unit}` : "â€”"));
    const statusCell = document.createElement("td"); statusCell.append(tag(STATUS[state][0], state));
    const connection = document.createElement("td"); connection.append(tag(sensor.online ? "Online" : "Offline", sensor.online ? "good" : "offline"));
    row.append(statusCell, connection, td(sensor.online ? new Date(sensor.updated).toLocaleTimeString("nl-NL", { hour: "2-digit", minute: "2-digit" }) : "Geen actuele data")); target.append(row);
  });
  drawChart();
}
function drawChart() {
  const selectedZone = $("zone-filter").value;
  const zones = selectedZone === "all" ? ["all"] : [selectedZone];
  const wrap = document.querySelector(".chart-wrap"), tooltip = $("chart-tooltip");
  wrap.replaceChildren(); tooltip.setAttribute("aria-hidden", "true"); tooltip.textContent = "";
  const css = getComputedStyle(document.body);
  const colors = { good: css.getPropertyValue("--good").trim() || "#397346", warning: css.getPropertyValue("--warning").trim() || "#a96a16", danger: css.getPropertyValue("--danger").trim() || "#b13f35" };
  const ns = "http://www.w3.org/2000/svg";
  let rendered = 0;
  zones.forEach(zone => {
    const section = document.createElement("section"); section.className = "zone-chart";
    section.innerHTML = `<div class="zone-chart-heading"><h3>${zone === "all" ? "Alle zones" : `Zone ${zone}`}</h3><span class="hint">laatste 24 uur</span></div>`;
    const legend = document.createElement("div"); legend.className = "chart-legend";
    legend.innerHTML = `<span><i class="legend-swatch legend-good"></i>Optimaal</span><span><i class="legend-swatch legend-warning"></i>Waarschuwing</span><span><i class="legend-swatch legend-danger"></i>Gevaar</span><span><i class="legend-swatch legend-threshold"></i>Bovengrens</span>`;
    const chartGrid = document.createElement("div"); chartGrid.className = "metric-chart-grid"; section.append(legend, chartGrid); wrap.append(section);
    const isMobile = window.matchMedia("(max-width: 767.98px)").matches, width = isMobile ? 520 : 900, height = isMobile ? 255 : 290;
    let zoneRendered = false;
    Object.keys(TYPES).forEach(type => {
      const spec = TYPES[type], history = zone === "all" ? store.history[type] : store.historyByZone[zone]?.[type], points = (history || []).slice(-24);
      if (!points.length) return;
      zoneRendered = true; rendered += 1;
      const card = document.createElement("article"); card.className = "metric-chart";
      card.innerHTML = `<div class="metric-chart-title"><strong>${spec.label}</strong><span class="hint">${spec.unit}</span></div>`;
      const svg = document.createElementNS(ns, "svg"); svg.setAttribute("viewBox", `0 0 ${width} ${height}`); svg.setAttribute("role", "img"); svg.setAttribute("aria-label", `${spec.label} historische grafiek voor ${zone === "all" ? "alle zones" : `zone ${zone}`}`); svg.classList.add("history-chart"); card.append(svg); chartGrid.append(card);
      const values = points.map(point => point.value), limits = zone === "all" ? [0, 0, 100, type === "temperature" ? 33 : type === "humidity" ? 92 : 1070] : store.zones[zone]?.limits?.[type] || [0, 0, 100, 110];
      const dangerHigh = limits[3]; let min = Math.min(...values, dangerHigh), max = Math.max(...values, dangerHigh); const spread = max - min || (type === "pressure" ? 4 : 2); min -= spread * .18; max += spread * .18;
      const pad = isMobile ? { left: 62, right: 18, top: 30, bottom: 54 } : { left: 66, right: 22, top: 25, bottom: 43 }, labelSize = isMobile ? 13 : 11;
      const px = i => pad.left + i * (width - pad.left - pad.right) / Math.max(points.length - 1, 1), py = value => pad.top + (max - value) / (max - min) * (height - pad.top - pad.bottom);
      const node = (name, attrs = {}, text = "") => { const el = document.createElementNS(ns, name); Object.entries(attrs).forEach(([key, value]) => el.setAttribute(key, String(value))); if (text !== "") el.textContent = text; svg.append(el); return el; };
      const muted = css.getPropertyValue("--muted").trim() || "#aab4af", edge = css.getPropertyValue("--edge").trim() || "#405047", surface = css.getPropertyValue("--surface").trim() || "#202820";
      for (let i = 0; i < 5; i++) { const value = max - i * (max - min) / 4, y = py(value); node("line", { x1: pad.left, y1: y, x2: width - pad.right, y2: y, stroke: edge, "stroke-width": 1 }); node("text", { x: pad.left - 10, y: y + 4, fill: muted, "font-size": labelSize, "text-anchor": "end" }, fmt(value, spec.decimals)); }
      node("line", { x1: pad.left, y1: py(dangerHigh), x2: width - pad.right, y2: py(dangerHigh), stroke: colors.danger, "stroke-width": 2, "stroke-dasharray": "6 5" }); node("text", { x: width - pad.right, y: py(dangerHigh) - 9, fill: colors.danger, "font-size": isMobile ? 12 : 11, "text-anchor": "end" }, `bovengrens ${fmt(dangerHigh, spec.decimals)} ${spec.unit}`);
      node("polygon", { points: `${pad.left},${height - pad.bottom} ${points.map((point, i) => `${px(i)},${py(point.value)}`).join(" ")} ${px(points.length - 1)},${height - pad.bottom}`, fill: spec.color, "fill-opacity": .1 });
      points.slice(1).forEach((point, i) => { const previous = points[i], state = sensorState({ online: true, value: point.value, updated: new Date().toISOString(), zone: zone === "all" ? Object.keys(store.zones)[0] : zone, type }); node("line", { x1: px(i), y1: py(previous.value), x2: px(i + 1), y2: py(point.value), stroke: colors[state] || colors.good, "stroke-width": 3, "stroke-linecap": "round" }); });
      [0, Math.floor((points.length - 1) / 2), points.length - 1].forEach(i => { const date = new Date(points[i].time); node("text", { x: px(i), y: height - 16, fill: muted, "font-size": labelSize, "text-anchor": i === 0 ? "start" : i === points.length - 1 ? "end" : "middle" }, date.toLocaleTimeString("nl-NL", { hour: "2-digit", minute: "2-digit" })); });
      points.forEach((point, i) => {
        const statusZone = zone === "all" ? Object.keys(store.zones)[0] : zone, state = sensorState({ online: true, value: point.value, updated: new Date().toISOString(), zone: statusZone, type });
        const circle = node("circle", { cx: px(i), cy: py(point.value), r: 4.5, fill: colors[state] || colors.good, stroke: surface, "stroke-width": 2, tabindex: 0, role: "button", "aria-label": `${zone === "all" ? "Alle zones" : `Zone ${zone}`}, ${spec.label}, ${new Date(point.time).toLocaleString("nl-NL")}: ${fmt(point.value, spec.decimals)} ${spec.unit}, ${STATUS[state][0]}` });
        const detail = () => {
          const date = new Date(point.time), zoneLabel = zone === "all" ? "Alle zones" : `Zone ${zone}`;
          $("chart-detail").textContent = `${zoneLabel} | ${date.toLocaleString("nl-NL", { weekday: "short", day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })} | ${spec.label}: ${fmt(point.value, spec.decimals)} ${spec.unit} | ${STATUS[state][0]}`;
          tooltip.innerHTML = `<strong>${zoneLabel} | ${spec.label}</strong><span>${date.toLocaleString("nl-NL", { weekday: "short", day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })}</span><span class="chart-tooltip-value">${fmt(point.value, spec.decimals)} ${spec.unit} | ${STATUS[state][0]}</span>`;
          tooltip.setAttribute("aria-hidden", "false");
          const anchor = circle.getBoundingClientRect(), tip = tooltip.getBoundingClientRect(), gap = 10;
          const left = Math.max(8, Math.min(window.innerWidth - tip.width - 8, anchor.left + anchor.width / 2 - tip.width / 2));
          const above = anchor.top - tip.height - gap >= 8;
          const top = above ? anchor.top - tip.height - gap : Math.min(window.innerHeight - tip.height - 8, anchor.bottom + gap);
          tooltip.style.left = `${left}px`;
          tooltip.style.top = `${Math.max(8, top)}px`;
        };
        const hide = () => { if (document.activeElement !== circle) tooltip.setAttribute("aria-hidden", "true"); };
        circle.addEventListener("mouseenter", detail);
        circle.addEventListener("mouseleave", hide);
        circle.addEventListener("focus", () => { circle.scrollIntoView({ block: "center", inline: "nearest" }); detail(); });
        circle.addEventListener("blur", hide);
        circle.addEventListener("click", detail);
        circle.addEventListener("keydown", event => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); detail(); } });
      });
    });
    if (!zoneRendered) section.remove();
  });
  $("chart-detail").textContent = rendered ? `Historische metingen | ${selectedZone === "all" ? "alle zones" : `Zone ${selectedZone}`} | gesimuleerde demo-data` : "Nog geen historische demo-metingen.";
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
