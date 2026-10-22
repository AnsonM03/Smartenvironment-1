"use strict";
import { store, sensors, sensorState, persist, STATUS } from "./state.js";
export const $ = id => document.getElementById(id);
export function tag(text, type) { const element = document.createElement("span"); element.className = `status status-${type}`; element.textContent = text; return element; }
export function td(text) { const element = document.createElement("td"); element.textContent = text; return element; }
export function notify(message) { const target = $("toast-message"); if (!target) return; target.textContent = message; if (window.bootstrap) bootstrap.Toast.getOrCreateInstance($("app-toast"), { delay: 2800 }).show(); }
export function activeAlerts() { return store.alerts.filter(alert => alert.state !== "resolved"); }
export function createAlerts() { sensors.forEach(sensor => { const level = sensorState(sensor); if (level === "good") return; const key = `${sensor.id}-${level}`; if (!store.alerts.some(alert => alert.key === key)) store.alerts.push({ key, id: sensor.id, zone: sensor.zone, level, created: new Date().toISOString(), state: "open" }); }); persist(); }
export function applySharedUi() {
  document.body.dataset.theme = store.theme;
  const roleSelect = $("demo-role");
  if (roleSelect) { roleSelect.value = store.role; roleSelect.addEventListener("change", () => { store.role = roleSelect.value; sessionStorage.setItem("smart-greenhouse-role", store.role); applySharedUi(); notify(store.role === "admin" ? "Admin-demo actief." : "Gebruikersdemo actief."); }); }
  document.querySelectorAll("[data-admin-only]").forEach(element => { element.hidden = store.role !== "admin"; });
  const active = activeAlerts();
  if ($("nav-alert-count")) $("nav-alert-count").textContent = active.length;
  if ($("count-zones")) $("count-zones").textContent = Object.keys(store.zones).length;
  if ($("count-online")) $("count-online").textContent = sensors.filter(sensor => sensor.online).length;
  if ($("count-alerts")) $("count-alerts").textContent = active.length;
  if ($("banner-text")) $("banner-text").textContent = active.length ? `${active.length} melding(en), waarvan ${active.filter(a => a.level === "danger").length} gevaarlijk. Bekijk en handel af.` : "Geen open meldingen";
  if ($("alert-banner")) { $("alert-banner").hidden = !store.notifications; $("alert-banner").onclick = () => { window.location.href = "alerts.html"; }; }
  if ($("home-sync")) $("home-sync").textContent = `Sync: ${store.lastUpdated.toLocaleTimeString("nl-NL", { hour: "2-digit", minute: "2-digit" })}`;
  if ($("year")) $("year").textContent = new Date().getFullYear();
}
export function pageStart() { createAlerts(); applySharedUi(); }
