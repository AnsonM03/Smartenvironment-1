import { store, TYPES, STATUS, persist } from "./state.js";
import { $, pageStart, tag, notify, applySharedUi } from "./common.js";
function render() {
  const filter = $("alert-filter").value;
  const list = store.alerts.filter(a => filter === "all" || (filter === "active" ? a.state !== "resolved" : a.state === "resolved"));
  const target = $("alert-list"); target.replaceChildren();
  if (!list.length) { const empty = document.createElement("p"); empty.className = "hint mb-0"; empty.textContent = "Geen meldingen in deze categorie."; target.append(empty); return; }
  list.slice().sort((a, b) => new Date(b.created) - new Date(a.created)).forEach(alert => {
    const card = document.createElement("article"); card.className = `warning-card severity-${alert.level}`;
    const detail = document.createElement("div"), title = document.createElement("h3"); title.textContent = alert.title || `${alert.sensorId} · Zone ${alert.zone}`;
    const description = document.createElement("p"); description.textContent = alert.description || `Controleer sensor ${alert.sensorId} in zone ${alert.zone}.`;
    const meta = document.createElement("div"); meta.className = "d-flex flex-wrap gap-2 align-items-center";
    meta.append(tag(STATUS[alert.level]?.[0] || "Melding", STATUS[alert.level] ? STATUS[alert.level][1] : "warning"));
    const stateLabel = alert.state === "resolved" ? "Afgehandeld" : alert.state === "working" ? "In behandeling" : "Open";
    meta.append(tag(stateLabel, alert.state === "resolved" ? "good" : "warning"));
    const date = document.createElement("small"); date.className = "hint"; date.textContent = `Gemeld: ${new Date(alert.created).toLocaleString("nl-NL")}`; meta.append(date);
    if (alert.resolved) { const resolved = document.createElement("small"); resolved.className = "hint"; resolved.textContent = `Afgehandeld: ${new Date(alert.resolved).toLocaleString("nl-NL")}`; meta.append(resolved); }
    detail.append(title, description, meta);
    const actions = document.createElement("div"); actions.className = "actions";
    actions.append(action("Details bekijken", "btn btn-choice small-action", () => {
      location.href = `sensors.html?zone=${encodeURIComponent(alert.zone)}&alert=${encodeURIComponent(alert.id)}`;
    }));
    if (alert.state === "open") actions.append(action("In behandeling", "btn btn-choice small-action", () => update(alert, "working")));
    if (alert.state !== "resolved") actions.append(action("Afhandelen", "btn btn-green small-action", () => update(alert, "resolved")));
    else actions.append(action("Heropenen", "btn btn-choice small-action", () => update(alert, "open")));
    card.append(detail, actions); target.append(card);
  });
}
function action(text, classes, callback) { const button = document.createElement("button"); button.type = "button"; button.className = classes; button.textContent = text; button.onclick = callback; return button; }
function update(alert, state) { alert.state = state; if (state === "resolved") alert.resolved = new Date().toISOString(); else delete alert.resolved; persist(); render(); applySharedUi(); notify(state === "resolved" ? "Melding afgehandeld." : state === "working" ? "Melding staat in behandeling." : "Melding heropend."); }
document.addEventListener("DOMContentLoaded", () => { pageStart(); $("alert-filter").addEventListener("change", render); render(); });
