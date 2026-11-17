import { store, TYPES, START_ZONES, persist } from "./state.js";
import { $, pageStart, notify, applySharedUi } from "./common.js";
import { getIsometricScene, projectSensorToIsometric, unprojectSensorFromIsometric } from "./isometric-map.js";

const modal = () => bootstrap.Modal.getOrCreateInstance($("zone-wizard"));
let mode = "new", step = 1, draft = null;
const typeOptions = Object.entries(TYPES).map(([key, spec]) => `<option value="${key}">${spec.label}</option>`).join("");
const slug = value => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const SCENE_OPTIONS = [
  { image: "img/glazen-kas-isometrisch.svg", label: "Glazen kas" },
  { image: "img/foliekas-isometrisch.svg", label: "Foliekas" }
];
const suggestedScene = greenhouse => String(greenhouse).toLowerCase().includes("folie")
  ? SCENE_OPTIONS[1].image : SCENE_OPTIONS[0].image;
const zoneImage = zone => getIsometricScene(store.zones[zone])?.image || store.zones[zone]?.mapImage || "";
const escapeHtml = text => String(text).replace(/[&<>"']/g, char => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[char]));


function limitsMarkup() {
  return Object.entries(TYPES).map(([type, spec]) => `<fieldset class="threshold-block"><legend>${spec.label} (${spec.unit})</legend><div class="row g-2">${["Gevaar onder", "Streefwaarde vanaf", "Streefwaarde t/m", "Gevaar boven"].map((label, i) => `<div class="col-6 col-lg-3"><label class="form-label small" for="wizard-${type}-${i}">${label}</label><input class="form-control wizard-limit" id="wizard-${type}-${i}" data-type="${type}" data-index="${i}" type="number" step="${type === "temperature" ? ".1" : "1"}" required></div>`).join("")}</div></fieldset>`).join("");
}
function setError(text = "") { const el = $("wizard-error"); el.textContent = text; el.hidden = !text; }
function renderStep() {
  $("wizard-progress").textContent = `Stap ${step} van 3`;
  $("wizard-back").hidden = step === 1;
  $("wizard-delete").hidden = mode !== "edit" || step !== 1;
  $("wizard-next").textContent = mode === "sensors" ? "Sensoren opslaan" : step === 3 ? (mode === "new" ? "Zone opslaan" : "Instellingen opslaan") : "Volgende →";
  const body = $("wizard-body"); body.replaceChildren();
  if (step === 1) {
    const zonePicker = mode === "edit" ? `<div class="col-12"><label class="form-label" for="wizard-zone">Zone kiezen</label><select class="form-select" id="wizard-zone">${Object.keys(store.zones).map(zone => `<option>${zone}</option>`).join("")}</select></div>` : "";
    body.innerHTML = `<div class="row g-3">${zonePicker}<div class="col-md-6"><label class="form-label" for="wizard-name">Zonenaam <span class="required">*</span></label><input class="form-control" id="wizard-name" maxlength="30" required value="${escapeHtml(draft.name || "")}"></div><div class="col-md-3"><label class="form-label" for="wizard-greenhouse">Type kas <span class="required">*</span></label><select class="form-select" id="wizard-greenhouse"><option>Glazen kas</option><option>Foliekas</option><option>Venlokas</option><option>Tunnelkas</option></select><p class="form-text mb-0">De bijbehorende isometrische weergave wordt automatisch gebruikt.</p></div><div class="col-md-3"><label class="form-label" for="wizard-crop">Gewas <span class="required">*</span></label><select class="form-select" id="wizard-crop"><option>Tomaat</option><option>Komkommer</option><option>Paprika</option><option>Sla</option><option>Aardbei</option><option>Kruiden</option></select></div></div>`;
    if (mode === "edit") { $("wizard-zone").value = draft.original; $("wizard-zone").addEventListener("change", event => { const name = event.target.value; const zone = store.zones[name]; draft.original = draft.name = name; draft.greenhouse = zone.greenhouse; draft.crop = zone.crop; draft.mapImage = SCENE_OPTIONS.some(option => option.image === zone.mapImage) ? zone.mapImage : suggestedScene(zone.greenhouse); draft.limits = structuredClone(zone.limits); draft.markers = store.sensors.filter(s => s.zone === name).map(s => ({ id: s.id, type: s.type, displayName: s.displayName || "", location: { ...(s.location || { x: 50, y: 50 }) } })); renderStep(); }); }
    $("wizard-greenhouse").value = draft.greenhouse; $("wizard-crop").value = draft.crop;
    $("wizard-greenhouse").addEventListener("change", event => { draft.greenhouse = event.target.value; draft.mapImage = suggestedScene(draft.greenhouse); });
  } else if (step === 2) renderMapEditor();
  else { body.innerHTML = `<p class="hint">Vul voor elk sensortype vier oplopende grenswaarden in.</p>${limitsMarkup()}`; Object.entries(draft.limits).forEach(([type, values]) => values.forEach((value, i) => { const input = $(`wizard-${type}-${i}`); if (input) input.value = value; })); }
}
function renderMapEditor() {
  const zonePicker = mode === "sensors" ? `<label class="form-label">Zone<select class="form-select" id="sensor-editor-zone">${Object.keys(store.zones).map(zone => `<option>${zone}</option>`).join("")}</select></label>` : "";
  const imageSource = draft.mapImage || (mode !== "new" && draft.name ? zoneImage(draft.name) : "");
  const scene = getIsometricScene({ greenhouse: draft.greenhouse, mapImage: imageSource });
  const hasImage = Boolean(imageSource);
  const imageMarkup = hasImage ? `<img src="${imageSource}" alt="Plattegrond voor ${draft.name || "nieuwe zone"}">` : "";
  $("wizard-body").innerHTML = `${zonePicker}<div class="wizard-map-actions"><p class="hint mb-0">Klik op de kaart om een sensor toe te voegen. Sleep markers om ze te verplaatsen.</p><button type="button" class="btn btn-choice" id="add-wizard-sensor">Sensor toevoegen</button></div><div class="wizard-map" id="wizard-map-editor">${imageMarkup}<div class="wizard-map-empty" ${hasImage ? "hidden" : ""}>Geen plattegrond. Je kunt toch sensoren plaatsen.</div><div class="wizard-markers" id="wizard-markers"></div></div><div class="wizard-sensor-list" id="wizard-sensor-list"></div>`;
  const map = $("wizard-map-editor");
  map.style.aspectRatio = scene ? "1000 / 760" : "694 / 823";
  const mapImage = map.querySelector("img");
  if (mapImage) {
    const syncAspectRatio = () => {
      if (mapImage.naturalWidth && mapImage.naturalHeight) map.style.aspectRatio = `${mapImage.naturalWidth} / ${mapImage.naturalHeight}`;
    };
    mapImage.addEventListener("load", syncAspectRatio);
    if (mapImage.complete) syncAspectRatio();
  }
  if (mode === "sensors") { $("sensor-editor-zone").value = draft.name; $("sensor-editor-zone").addEventListener("change", event => { const name = event.target.value; const zone = store.zones[name]; draft.name = draft.original = name; draft.mapImage = SCENE_OPTIONS.some(option => option.image === zone.mapImage) ? zone.mapImage : suggestedScene(zone.greenhouse); draft.markers = store.sensors.filter(s => s.zone === name).map(s => ({ id: s.id, type: s.type, displayName: s.displayName || "", location: { ...(s.location || { x: 50, y: 50 }) } })); renderMapEditor(); }); }
  const editor = $("wizard-map-editor"), markers = $("wizard-markers");
  $("add-wizard-sensor").addEventListener("click", () => {
    draft.markers.push({ id: "", type: "temperature", displayName: "", location: { x: 50, y: 50 } });
    renderMapEditor();
    document.querySelector(".sensor-display:last-of-type")?.focus();
  });
  draft.markers.forEach((sensor, index) => {
    const marker = document.createElement("button"); marker.type = "button"; marker.className = "wizard-marker";
    const projected = scene ? projectSensorToIsometric(sensor.location, scene) : null;
    marker.style.left = `${projected ? projected.x / 10 : sensor.location.x}%`;
    marker.style.top = `${projected ? projected.y / 7.6 : sensor.location.y}%`;
    marker.textContent = String(index + 1); marker.title = sensor.displayName || sensor.id || "Nieuwe sensor"; marker.setAttribute("aria-label", `Sensor ${index + 1}: ${marker.title}. Sleep om te verplaatsen`);
    marker.addEventListener("pointerdown", event => startDrag(event, marker, sensor, editor, scene)); markers.append(marker);
  });
  draft.markers.forEach((sensor, index) => {
    const row = document.createElement("div"); row.className = "wizard-sensor-row"; row.innerHTML = `<strong>Sensor ${index + 1}</strong><label>Type<select class="form-select sensor-type">${typeOptions}</select></label><label>Naam<input class="form-control sensor-display" maxlength="40" placeholder="${sensor.id || "Bijv. dak sensor"}"></label><button type="button" class="btn btn-outline-danger sensor-remove">Verwijderen</button>`;
    row.querySelector(".sensor-type").value = sensor.type || "temperature"; row.querySelector(".sensor-display").value = sensor.displayName || ""; row.querySelector(".sensor-type").addEventListener("change", e => sensor.type = e.target.value); row.querySelector(".sensor-display").addEventListener("input", e => sensor.displayName = e.target.value); row.querySelector(".sensor-remove").addEventListener("click", () => { draft.markers.splice(index, 1); renderMapEditor(); }); $("wizard-sensor-list").append(row);
  });
  editor.addEventListener("click", event => {
    if (event.target !== editor && event.target.tagName !== "IMG" && !event.target.classList.contains("wizard-map-empty")) return;
    const rect = editor.getBoundingClientRect();
    const px = (event.clientX - rect.left) / rect.width;
    const py = (event.clientY - rect.top) / rect.height;
    const position = scene
      ? unprojectSensorFromIsometric({ x: px * 1000, y: py * 760 }, scene)
      : { x: px * 100, y: py * 100 };
    if (!position) return;
    draft.markers.push({ id: "", type: "temperature", displayName: "", location: { x: Math.max(2, Math.min(98, position.x)), y: Math.max(3, Math.min(97, position.y)) } });
    renderMapEditor();
  });
}
function startDrag(event, marker, sensor, editor, scene) {
  event.preventDefault();
  marker.setPointerCapture(event.pointerId);
  const move = e => {
    const rect = editor.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    const location = scene ? unprojectSensorFromIsometric({ x: px * 1000, y: py * 760 }, scene) : { x: px * 100, y: py * 100 };
    if (!location) return;
    sensor.location = { x: Math.max(2, Math.min(98, location.x)), y: Math.max(3, Math.min(97, location.y)) };
    const projected = scene ? projectSensorToIsometric(sensor.location, scene) : null;
    marker.style.left = `${projected ? projected.x / 10 : sensor.location.x}%`;
    marker.style.top = `${projected ? projected.y / 7.6 : sensor.location.y}%`;
  };
  marker.addEventListener("pointermove", move);
  marker.addEventListener("pointerup", () => marker.removeEventListener("pointermove", move), { once: true });
}
function collectStep() {
  if (step === 1) { draft.name = $("wizard-name").value.trim(); draft.greenhouse = $("wizard-greenhouse").value; draft.crop = $("wizard-crop").value; draft.mapImage = suggestedScene(draft.greenhouse); if (!draft.name) return "Vul een zonenaam in."; const duplicate = Object.keys(store.zones).some(name => name.toLowerCase() === draft.name.toLowerCase() && name !== draft.original); if (duplicate) return "Er bestaat al een zone met deze naam."; }
  if (step === 3) { for (const type of Object.keys(TYPES)) { const values = [0, 1, 2, 3].map(i => Number($(`wizard-${type}-${i}`).value)); if (values.some(value => !Number.isFinite(value)) || !values.every((value, i) => i === 0 || values[i - 1] < value)) return `Ongeldige grenswaarden bij ${TYPES[type].label}. Vul vier oplopende getallen in.`; draft.limits[type] = values; } }
  return "";
}
function saveDraft() {
  const old = draft.original; const name = draft.name; const info = { greenhouse: draft.greenhouse, crop: draft.crop, limits: draft.limits, mapImage: draft.mapImage || "" };
  if (old && old !== name) { const next = {}; Object.entries(store.zones).forEach(([key, value]) => next[key === old ? name : key] = value); store.zones = next; store.sensors.forEach(s => { if (s.zone === old) s.zone = name; }); store.alerts.forEach(a => { if (a.zone === old) a.zone = name; }); if (store.historyByZone[old]) { store.historyByZone[name] = store.historyByZone[old]; delete store.historyByZone[old]; } }
  store.zones[name] = info; const existing = store.sensors.filter(s => s.zone === (old || name)); store.sensors = store.sensors.filter(s => s.zone !== name && s.zone !== old); draft.markers.forEach((marker, index) => { const prior = existing[index]; store.sensors.push({ ...(prior || {}), id: prior?.id || `${marker.type === "temperature" ? "T" : marker.type === "humidity" ? "H" : "P"}-${slug(name).slice(0, 8).toUpperCase() || "ZONE"}-${Date.now().toString().slice(-4)}-${index}`, zone: name, type: marker.type, displayName: marker.displayName || "", location: marker.location, value: prior?.value ?? null, online: prior?.online ?? false, updated: prior?.updated || new Date().toISOString() }); }); persist(); modal().hide(); applySharedUi(); notify(mode === "new" ? `Zone ${name} toegevoegd.` : `Instellingen voor Zone ${name} opgeslagen.`); }
function openWizard(nextMode) { mode = nextMode; step = 1; const name = nextMode === "edit" ? Object.keys(store.zones)[0] : ""; const zone = store.zones[name] || START_ZONES.Noord; draft = { original: name, name, greenhouse: zone.greenhouse, crop: zone.crop, mapImage: SCENE_OPTIONS.some(option => option.image === zone.mapImage) ? zone.mapImage : suggestedScene(zone.greenhouse), limits: structuredClone(zone.limits), markers: store.sensors.filter(s => s.zone === name).map(s => ({ id: s.id, type: s.type, displayName: s.displayName || "", location: { ...(s.location || { x: 50, y: 50 }) } })) }; $("wizard-title").textContent = nextMode === "new" ? "Zone toevoegen" : "Zone wijzigen"; renderStep(); modal().show(); }
function openSensorEditor() { mode = "sensors"; step = 2; const name = Object.keys(store.zones)[0]; const zone = store.zones[name]; draft = { original: name, name, greenhouse: zone.greenhouse, crop: zone.crop, mapImage: SCENE_OPTIONS.some(option => option.image === zone.mapImage) ? zone.mapImage : suggestedScene(zone.greenhouse), limits: structuredClone(zone.limits), markers: store.sensors.filter(s => s.zone === name).map(s => ({ id: s.id, type: s.type, displayName: s.displayName || "", location: { ...(s.location || { x: 50, y: 50 }) } })) }; $("wizard-title").textContent = "Sensoren wijzigen"; renderStep(); modal().show(); }
function saveSensors() { const old = draft.original; const existing = store.sensors.filter(s => s.zone === old); store.sensors = store.sensors.filter(s => s.zone !== old); draft.markers.forEach((marker, index) => store.sensors.push({ ...(existing[index] || {}), id: existing[index]?.id || `S-${Date.now()}-${index}`, zone: old, type: marker.type, displayName: marker.displayName || "", location: marker.location })); persist(); modal().hide(); notify(`Sensoren van Zone ${old} opgeslagen.`); }
function deleteDraftZone() {
  const name = draft?.original;
  if (!name || !Object.hasOwn(store.zones, name)) return;
  if (Object.keys(store.zones).length <= 1) return setError("De laatste kas kan niet worden verwijderd.");
  if (!window.confirm(`Kas ${name} verwijderen? Alle bijbehorende sensoren en waarschuwingen worden ook verwijderd.`)) return;
  delete store.zones[name];
  store.sensors = store.sensors.filter(sensor => sensor.zone !== name);
  store.alerts = store.alerts.filter(alert => alert.zone !== name);
  delete store.historyByZone[name];
  persist(); modal().hide(); applySharedUi(); notify(`Kas ${name} verwijderd.`);
}
document.addEventListener("DOMContentLoaded", () => { pageStart(); $("theme").value = store.theme; $("notifications").checked = store.notifications; $("sound-alerts").checked = store.soundAlerts; $("refresh-interval").value = String(store.refreshInterval || 60); $("save-general").addEventListener("click", () => { store.theme = $("theme").value; store.notifications = $("notifications").checked; store.soundAlerts = $("sound-alerts").checked; store.refreshInterval = $("refresh-interval").value; persist(); applySharedUi(); notify("Algemene instellingen opgeslagen."); }); $("general-choice").addEventListener("click", () => { $("general-view").hidden = false; $("zone-view").hidden = true; $("general-choice").classList.add("active"); $("zone-choice").classList.remove("active"); }); $("zone-choice").addEventListener("click", () => { $("general-view").hidden = true; $("zone-view").hidden = false; $("zone-choice").classList.add("active"); $("general-choice").classList.remove("active"); }); $("new-zone").addEventListener("click", () => openWizard("new")); $("edit-zone").addEventListener("click", () => openWizard("edit")); $("edit-sensors").addEventListener("click", openSensorEditor); $("wizard-delete").addEventListener("click", deleteDraftZone); $("wizard-back").addEventListener("click", () => { if (step > 1) { step--; renderStep(); } }); $("wizard-next").addEventListener("click", () => { if (mode === "sensors") { saveSensors(); return; } const error = collectStep(); if (error) { setError(error); return; } setError(); if (step < 3) { step++; renderStep(); } else saveDraft(); }); });
