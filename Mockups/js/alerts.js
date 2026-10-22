import { store, sensors, TYPES, STATUS, persist } from "./state.js";
import { $, pageStart, tag, notify } from "./common.js";
function render() {
  const filter = $("alert-filter").value;
  const list = store.alerts.filter(a => filter === "all" || (filter === "active" ? a.state !== "resolved" : a.state === "resolved"));
  const target = $("alert-list"); target.replaceChildren();
  if (!list.length) { const empty = document.createElement("p"); empty.className = "hint mb-0"; empty.textContent = "Geen meldingen in deze categorie."; target.append(empty); return; }
  list.slice().reverse().forEach(alert => {
    const sensor = sensors.find(item => item.id === alert.id);
    const card = document.createElement("article"); card.className = "warning-card";
    const detail = document.createElement("div"); const title = document.createElement("h3"); title.textContent = `${alert.id} · Zone ${alert.zone}`;
    const description = document.createElement("p"); description.textContent = alert.level === "offline" ? "Geen actuele sensorverbinding" : alert.level === "stale" ? "De meting is ouder dan 15 minuten" : `${TYPES[sensor.type].label}: ${sensor.value} ${TYPES[sensor.type].unit} (demo)`;
    const meta = document.createElement("div"); meta.className = "d-flex flex-wrap gap-2 align-items-center"; meta.append(tag(STATUS[alert.level][0], alert.level), tag(alert.state === "resolved" ? "Afgehandeld" : alert.state === "working" ? "In behandeling" : "Open", alert.state === "resolved" ? "good" : "warning"));
    const date = document.createElement("small"); date.className = "hint"; date.textContent = new Date(alert.created).toLocaleString("nl-NL"); meta.append(date); detail.append(title, description, meta);
    const actions = document.createElement("div"); actions.className = "actions";
    if (alert.state === "open") actions.append(action("In behandeling", "btn btn-choice small-action", () => update(alert, "working")));
    if (alert.state !== "resolved") actions.append(action("Afhandelen", "btn btn-green small-action", () => update(alert, "resolved")));
    card.append(detail, actions); target.append(card);
  });
}
function action(text, classes, callback) { const button = document.createElement("button"); button.type = "button"; button.className = classes; button.textContent = text; button.onclick = callback; return button; }
function update(alert, state) { alert.state = state; persist(); render(); notify(state === "resolved" ? "Melding afgehandeld." : "Melding in behandeling."); }
document.addEventListener("DOMContentLoaded", () => { pageStart(); $("alert-filter").addEventListener("change", render); render(); });
