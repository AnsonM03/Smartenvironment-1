import { store, TYPES, START_ZONES, persist } from "./state.js";
import { $, pageStart, notify, applySharedUi } from "./common.js";
function fillZoneSelect() {
  const select = $("edit-zone"), previous = select.value;
  select.replaceChildren();
  Object.keys(store.zones).forEach(zone => select.add(new Option(`Zone ${zone}`, zone)));
  if (store.zones[previous]) select.value = previous;
  if (select.options.length) loadZone();
}
function loadZone() {
  const key = $("edit-zone").value, zone = store.zones[key]; if (!zone) return;
  $("zone-name").value = key; $("greenhouse-type").value = zone.greenhouse; $("crop-type").value = zone.crop;
  $("threshold-fields").replaceChildren();
  Object.entries(TYPES).forEach(([type, details]) => {
    const block = document.createElement("div"); block.className = "mb-4";
    const title = document.createElement("h3"); title.className = "threshold-title"; title.textContent = `${details.label} (${details.unit})`;
    const row = document.createElement("div"); row.className = "row g-2";
    ["Gevaar onder", "Streefwaarde vanaf", "Streefwaarde t/m", "Gevaar boven"].forEach((label, index) => {
      const col = document.createElement("div"); col.className = "col-6 col-lg-3"; const id = `limit-${type}-${index}`;
      const lab = document.createElement("label"); lab.className = "form-label small"; lab.htmlFor = id; lab.textContent = label;
      const input = document.createElement("input"); input.id = id; input.className = "form-control"; input.type = "number"; input.step = type === "temperature" ? ".1" : "1"; input.required = true; input.value = zone.limits[type][index];
      col.append(lab, input); row.append(col);
    });
    block.append(title, row); $("threshold-fields").append(block);
  });
  $("delete-zone").disabled = Object.keys(store.zones).length <= 1;
}
function readLimits() {
  const limits = {};
  for (const type of Object.keys(TYPES)) {
    const values = [0, 1, 2, 3].map(i => Number($(`limit-${type}-${i}`).value));
    if (values.some(value => !Number.isFinite(value)) || !(values[0] < values[1] && values[1] < values[2] && values[2] < values[3])) {
      $("settings-error").textContent = `Ongeldige grenswaarden bij ${TYPES[type].label}. Vul vier oplopende getallen in.`; $("settings-error").hidden = false; return null;
    }
    limits[type] = values;
  }
  return limits;
}
function saveZone(event) {
  event.preventDefault(); const oldName = $("edit-zone").value, newName = $("zone-name").value.trim();
  if (!newName) { $("settings-error").textContent = "Vul een zonenaam in."; $("settings-error").hidden = false; return; }
  const duplicate = Object.keys(store.zones).some(name => name.toLowerCase() === newName.toLowerCase() && name !== oldName);
  if (duplicate) { $("settings-error").textContent = "Er bestaat al een zone met deze naam."; $("settings-error").hidden = false; return; }
  const limits = readLimits(); if (!limits) return;
  const zone = { greenhouse: $("greenhouse-type").value, crop: $("crop-type").value, limits };
  if (oldName !== newName) {
    const next = {}; Object.entries(store.zones).forEach(([name, value]) => { next[name === oldName ? newName : name] = value; }); store.zones = next;
    if (store.historyByZone[oldName]) { store.historyByZone[newName] = store.historyByZone[oldName]; delete store.historyByZone[oldName]; }
    store.sensors.forEach(sensor => { if (sensor.zone === oldName) sensor.zone = newName; });
    store.alerts.forEach(alert => { if (alert.zone === oldName) alert.zone = newName; });
  }
  store.zones[newName] = zone; persist(); fillZoneSelect(); $("edit-zone").value = newName; loadZone(); $("settings-error").hidden = true; notify(`Instellingen voor Zone ${newName} opgeslagen.`);
}
function addZone(event) {
  event.preventDefault(); const name = $("new-zone-name").value.trim();
  if (!name) return notify("Vul een zonenaam in.");
  if (Object.keys(store.zones).some(zone => zone.toLowerCase() === name.toLowerCase())) return notify("Er bestaat al een zone met deze naam.");
  const template = structuredClone(START_ZONES.Noord);
  template.greenhouse = $("new-greenhouse-type").value; template.crop = $("new-crop-type").value;
  store.zones[name] = template;
  store.historyByZone[name] = {};
  Object.entries(TYPES).forEach(([type]) => {
    const base = type === "temperature" ? 23.1 : type === "humidity" ? 64 : 1012;
    const amplitude = type === "temperature" ? 1.8 : type === "humidity" ? 5 : 2;
    store.historyByZone[name][type] = Array.from({ length: 24 }, (_, i) => ({ time: new Date(Date.now() - (23 - i) * 3600000).toISOString(), value: Number((base + Math.sin(i * .55) * amplitude).toFixed(TYPES[type].decimals)) }));
  });
  const slug = name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-zA-Z0-9]/g, "").slice(0, 8).toUpperCase() || "ZONE";
  const values = { temperature: 23.1, humidity: 64, pressure: 1012 };
  Object.entries(TYPES).forEach(([type]) => {
    const prefix = type === "temperature" ? "T" : type === "humidity" ? "H" : "P";
    store.sensors.push({ id: `${prefix}-${slug}-${Date.now().toString().slice(-4)}`, zone: name, type, value: values[type], online: true, updated: new Date().toISOString() });
  });
  persist(); $("add-zone-form").reset(); fillZoneSelect(); $("edit-zone").value = name; loadZone(); applySharedUi(); notify(`Zone ${name} toegevoegd met drie demo-sensoren.`);
}
function deleteZone() {
  const name = $("edit-zone").value; if (Object.keys(store.zones).length <= 1) return notify("Er moet minimaal één zone blijven bestaan.");
  if (!confirm(`Zone ${name}, de bijbehorende demo-sensoren en meldingen verwijderen?`)) return;
  delete store.zones[name]; delete store.historyByZone[name]; store.sensors = store.sensors.filter(sensor => sensor.zone !== name); store.alerts = store.alerts.filter(alert => alert.zone !== name);
  persist(); fillZoneSelect(); applySharedUi(); notify(`Zone ${name} verwijderd.`);
}
document.addEventListener("DOMContentLoaded", () => {
  pageStart(); $("theme").value = store.theme; $("notifications").checked = store.notifications; $("sound-alerts").checked = store.soundAlerts;
  $("refresh-interval").value = String(store.refreshInterval || 60); fillZoneSelect();
  $("save-general").addEventListener("click", () => {
    store.theme = $("theme").value; store.notifications = $("notifications").checked; store.soundAlerts = $("sound-alerts").checked; store.refreshInterval = $("refresh-interval").value;
    persist(); applySharedUi(); notify("Algemene instellingen opgeslagen.");
  });
  $("edit-zone").addEventListener("change", loadZone); $("zone-settings-form").addEventListener("submit", saveZone); $("add-zone-form").addEventListener("submit", addZone); $("delete-zone").addEventListener("click", deleteZone);
});
