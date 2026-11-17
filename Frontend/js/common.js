import { store, persist, STATUS, sensorState } from "./state.js";
export const $ = id => document.getElementById(id);
export function tag(text, type) { const el = document.createElement("span"); el.className = `status status-${type}`; el.textContent = text; return el; }
export function td(text) { const el = document.createElement("td"); el.textContent = text ?? "—"; return el; }
export function notify(message) {
  const target = $("toast-message"); if (!target) return;
  target.textContent = message;
  if (window.bootstrap && $("app-toast")) bootstrap.Toast.getOrCreateInstance($("app-toast"), { delay: 2800 }).show();
}
export function activeAlerts() { return store.alerts.filter(a => a.state !== "resolved"); }
export function createAlerts() {
  let created = 0;
  store.sensors.forEach(sensor => {
    const level = sensorState(sensor);
    if (level === "good") return;
    const key = `${sensor.id}-${level}`;
    const recent = store.alerts.some(a => a.key === key && Date.now() - new Date(a.created).getTime() < 4 * 60 * 60 * 1000);
    if (!recent) {
      store.alerts.push({ id: `alert-${Date.now()}-${sensor.id}`, key, sensorId: sensor.id, zone: sensor.zone, type: sensor.type, value: sensor.value, level, title: level === "danger" ? `${sensor.type === "temperature" ? "Temperatuur" : sensor.type === "humidity" ? "Luchtvochtigheid" : "Luchtdruk"} buiten grenswaarde` : level === "offline" ? "Sensor niet bereikbaar" : level === "stale" ? "Meting verouderd" : "Waarde buiten streefgebied", description: `Controleer sensor ${sensor.id} in zone ${sensor.zone}. Dit is een gesimuleerde melding.`, created: new Date().toISOString(), state: "open" });
      created++;
    }
  });
  persist();
  return created;
}
export function applySharedUi() {
  document.body.dataset.theme = store.theme;
  const roleSelect = $("demo-role");
  if (roleSelect) {
    roleSelect.value = store.role;
    if (!roleSelect.dataset.bound) {
      roleSelect.dataset.bound = "true";
      roleSelect.addEventListener("change", () => {
        store.role = roleSelect.value;
        persist();
        // Reload the current page so every page module recalculates role-specific controls.
        // The selected role is stored before reload and therefore survives navigation/refresh.
        location.reload();
      });
    }
  }
  document.querySelectorAll("[data-admin-only]").forEach(el => { el.hidden = !["owner", "admin"].includes(store.role); });
  const active = activeAlerts();
  if ($("nav-alert-count")) {
    $("nav-alert-count").textContent = active.length > 99 ? '99+' : active.length;
    $("nav-alert-count").classList.toggle('is-empty', active.length === 0);
    $("nav-alert-count").parentElement?.setAttribute('aria-label', `Waarschuwingen, ${active.length} actief`);
  }
  if ($("count-zones")) $("count-zones").textContent = Object.keys(store.zones).length;
  if ($("count-online")) $("count-online").textContent = store.sensors.filter(s => s.online).length;
  if ($("count-alerts")) $("count-alerts").textContent = active.length;
  if ($("banner-text")) $("banner-text").textContent = active.length ? `${active.length} open melding(en), ${active.filter(a => a.level === "danger").length} met gevaarstatus. Bekijk de meldingen.` : "Geen open meldingen";
  if ($("alert-banner")) { $("alert-banner").hidden = !store.notifications; $("alert-banner").onclick = () => { location.href = "alerts.html"; }; }
  if ($("home-sync")) $("home-sync").textContent = `Demo bijgewerkt: ${store.lastUpdated.toLocaleTimeString("nl-NL", { hour: "2-digit", minute: "2-digit" })}`;
  if ($("year")) $("year").textContent = new Date().getFullYear();
}
export function pageStart() {
  // Legacy version data is deliberately not mixed with the current demo model.
  createAlerts();
  applySharedUi();
}
