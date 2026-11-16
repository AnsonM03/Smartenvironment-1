import {
  store,
  TYPES,
  STATUS,
  sensorState,
  persist,
  fmt
} from "./state.js";

import {
  $,
  pageStart,
  tag,
  td,
  notify,
  createAlerts,
  applySharedUi
} from "./common.js";

import { updateSensorDetails, canEditSensors } from "./sensor-management.js";
import { getIsometricScene, projectSensorToIsometric } from "./isometric-map.js";

// ========================================
// ZONEFILTER VULLEN
// ========================================

function fillZoneFilter() {
  const select = $("zone-filter");
  const selected = select.value || "all";

  select.replaceChildren(new Option("Alle zones", "all"));

  Object.keys(store.zones).forEach(zone => {
    select.add(new Option(`Zone ${zone}`, zone));
  });

  select.value =
    selected === "all" || Object.hasOwn(store.zones, selected)
      ? selected
      : "all";
}

// ========================================
// ISOMETRISCHE AFBEELDING PER ZONE
// ========================================
<<<<<<< HEAD
// Alleen de isometrische weergave is zichtbaar. X/Y blijven de
// opgeslagen posities waarmee sensoren op de illustratie worden geplaatst.
=======

>>>>>>> main
function zoneImagePath(zone) {
  return getIsometricScene(store.zones[zone])?.image || "";
}

const SVG_NS = "http://www.w3.org/2000/svg";

function sensorMarkerDetails(sensor, element, detail) {
  document.querySelectorAll(".iso-sensor-pin.selected").forEach(node => node.classList.remove("selected"));
  element.classList.add("selected");
  const type = TYPES[sensor.type];
  const status = sensorState(sensor);
  detail.replaceChildren();
  const heading = document.createElement("strong");
  heading.textContent = sensor.displayName || sensor.id;
  const text = document.createElement("span");
  text.textContent = `${sensor.id} · ${type.label} · ${sensor.online ? `${fmt(sensor.value, type.decimals)} ${type.unit}` : "Geen actuele data"} · ${STATUS[status][0]} · ${sensor.online ? "Online" : "Offline"} · ${sensor.online ? new Date(sensor.updated).toLocaleString("nl-NL") : "Geen update"}`;
  detail.append(heading, text);
}

function renderIsometricMarkers(zone, detail) {
  const target = $("iso-sensor-markers");
  if (!target) return;
  target.replaceChildren();
  const scene = getIsometricScene(store.zones[zone]);
  if (!scene) return;

  const colorForState = {
    good: "#367b56", warning: "#b97821", danger: "#bc463a",
    stale: "#7a8682", offline: "#65716d"
  };
<<<<<<< HEAD
=======

>>>>>>> main
  store.sensors.filter(sensor => sensor.zone === zone).forEach(sensor => {
    const state = sensorState(sensor);
    const pos = projectSensorToIsometric(sensor.location, scene);
    const group = document.createElementNS(SVG_NS, "g");
    group.classList.add("iso-sensor-pin");
    group.setAttribute("transform", `translate(${pos.x.toFixed(1)} ${pos.y.toFixed(1)})`);
    group.setAttribute("role", "button");
    group.setAttribute("tabindex", "0");
    group.setAttribute("aria-label", `Sensor ${sensor.id}, ${STATUS[state][0]}. Toon de meetgegevens`);

    const stem = document.createElementNS(SVG_NS, "path");
    stem.setAttribute("d", "M0 -8 V-43");
    stem.setAttribute("fill", "none");
    stem.setAttribute("stroke", "#2d4641");
    stem.setAttribute("stroke-width", "4");
    stem.setAttribute("opacity", ".72");

    const halo = document.createElementNS(SVG_NS, "circle");
<<<<<<< HEAD
    halo.setAttribute("cx", "0"); halo.setAttribute("cy", "-46");
    halo.setAttribute("r", "24"); halo.setAttribute("class", "iso-pin-halo");
    halo.setAttribute("fill", "#ffffff"); halo.setAttribute("fill-opacity", ".52");

    const body = document.createElementNS(SVG_NS, "circle");
    body.setAttribute("cy", "-46"); body.setAttribute("r", "15");
    body.setAttribute("fill", colorForState[state]);
    body.setAttribute("stroke", "#fff"); body.setAttribute("stroke-width", "5");
=======
    halo.setAttribute("cx", "0");
    halo.setAttribute("cy", "-46");
    halo.setAttribute("r", "24");
    halo.setAttribute("class", "iso-pin-halo");
    halo.setAttribute("fill", "#ffffff");
    halo.setAttribute("fill-opacity", ".52");

    const body = document.createElementNS(SVG_NS, "circle");
    body.setAttribute("cy", "-46");
    body.setAttribute("r", "15");
    body.setAttribute("fill", colorForState[state]);
    body.setAttribute("stroke", "#fff");
    body.setAttribute("stroke-width", "5");
>>>>>>> main
    body.setAttribute("class", "iso-pin-dot");
    if (state === "offline") body.setAttribute("stroke-dasharray", "3 3");

    const labelBg = document.createElementNS(SVG_NS, "rect");
<<<<<<< HEAD
    labelBg.setAttribute("x", "-55"); labelBg.setAttribute("y", "-93");
    labelBg.setAttribute("rx", "8"); labelBg.setAttribute("width", "110"); labelBg.setAttribute("height", "30");
    labelBg.setAttribute("fill", "#233f37"); labelBg.setAttribute("class", "iso-pin-label");

    const label = document.createElementNS(SVG_NS, "text");
    label.setAttribute("x", "0"); label.setAttribute("y", "-73");
    label.setAttribute("text-anchor", "middle"); label.setAttribute("class", "iso-pin-label");
    label.setAttribute("fill", "#fff"); label.setAttribute("font-size", "14");
=======
    labelBg.setAttribute("x", "-55");
    labelBg.setAttribute("y", "-93");
    labelBg.setAttribute("rx", "8");
    labelBg.setAttribute("width", "110");
    labelBg.setAttribute("height", "30");
    labelBg.setAttribute("fill", "#233f37");
    labelBg.setAttribute("class", "iso-pin-label");

    const label = document.createElementNS(SVG_NS, "text");
    label.setAttribute("x", "0");
    label.setAttribute("y", "-73");
    label.setAttribute("text-anchor", "middle");
    label.setAttribute("class", "iso-pin-label");
    label.setAttribute("fill", "#fff");
    label.setAttribute("font-size", "14");
>>>>>>> main
    label.setAttribute("font-weight", "700");
    label.textContent = sensor.displayName || sensor.id;

    const title = document.createElementNS(SVG_NS, "title");
    title.textContent = `${sensor.displayName || sensor.id} – ${STATUS[state][0]}`;
    group.append(title, stem, halo, body, labelBg, label);
<<<<<<< HEAD
=======

>>>>>>> main
    const activate = () => sensorMarkerDetails(sensor, group, detail);
    group.addEventListener("click", activate);
    group.addEventListener("mouseenter", activate);
    group.addEventListener("focus", activate);
    group.addEventListener("keydown", event => {
<<<<<<< HEAD
      if (event.key === "Enter" || event.key === " ") { event.preventDefault(); activate(); }
    });
=======
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        activate();
      }
    });

>>>>>>> main
    target.append(group);
  });
}

function showIsometricScene(zone) {
  const scene = getIsometricScene(store.zones[zone]);
  const view = $("sensor-iso-view");
  const missing = $("sensor-iso-placeholder");
  const hint = $("map-view-hint");

  view.hidden = !scene;
  missing.hidden = Boolean(scene);

  if (!scene) {
    missing.textContent = "Voor deze zone is nog geen isometrische kas beschikbaar. Bekijk de sensoren in het sensoroverzicht hieronder.";
    hint.textContent = "De sensorinformatie blijft beschikbaar via het sensoroverzicht.";
    return false;
  }

  $("sensor-iso-image").setAttribute("href", scene.image);
  view.setAttribute("aria-label", `Isometrische ${scene.name}`);
  $("sensor-iso-svg").setAttribute("aria-label", `${scene.name} met aanklikbare sensoren`);
  hint.textContent = `Isometrische conceptweergave van ${scene.name} (niet op schaal). Sensorlocaties worden berekend met de opgeslagen X- en Y-posities.`;
  return true;
}

function renderSensorMap(zone) {
  const detail = $("sensor-map-detail");
  const pins = $("iso-sensor-markers");
  if (!detail || !pins) return;
<<<<<<< HEAD
  pins.replaceChildren();
  detail.replaceChildren();
=======

  pins.replaceChildren();
  detail.replaceChildren();

>>>>>>> main
  const prompt = document.createElement("span");
  prompt.className = "hint";
  prompt.textContent = "Selecteer een sensor op de kas.";
  detail.append(prompt);
<<<<<<< HEAD
=======

>>>>>>> main
  $("map-zone-label").textContent = zone === "all" ? "" : `Zone ${zone}`;

  if (zone === "all") return;
<<<<<<< HEAD
=======

>>>>>>> main
  if (showIsometricScene(zone)) renderIsometricMarkers(zone, detail);
}

// ========================================
// ZONE VERWIJDEREN
// ========================================

let zoneDeleteMode = false;
let pendingDeleteZone = null;

function setZoneDeleteMode(enabled) {
  zoneDeleteMode = enabled;

  const button = $("zone-delete-toggle");
  if (!button) return;

  button.textContent = zoneDeleteMode
    ? "Annuleren"
    : "Zone verwijderen";

  button.classList.toggle("btn-danger", zoneDeleteMode);
  button.classList.toggle("btn-outline-danger", !zoneDeleteMode);

  button.setAttribute("aria-pressed", String(zoneDeleteMode));

  renderZoneCards();
}

function deleteZone(zone) {
  if (!canEditSensors(store.role)) {
    notify("Je hebt geen rechten om zones te verwijderen.");
    return;
  }

  if (!Object.hasOwn(store.zones, zone)) return;

  if (Object.keys(store.zones).length <= 1) {
    notify("Je kunt de laatste overgebleven zone niet verwijderen.");
    return;
  }

  const sensorCount = store.sensors.filter(
    sensor => sensor.zone === zone
  ).length;

  pendingDeleteZone = zone;

  $("delete-zone-message").textContent =
    `Weet je zeker dat je Zone ${zone} wilt verwijderen? ` +
    `Ook de ${sensorCount} bijbehorende sensor(en), historische gegevens ` +
    `en waarschuwingen worden verwijderd.`;

  const modalElement = $("delete-zone-modal");
  const modal = bootstrap.Modal.getOrCreateInstance(modalElement);

  modal.show();
}

function confirmDeleteZone() {
  const zone = pendingDeleteZone;

  if (!zone || !Object.hasOwn(store.zones, zone)) return;

  if (Object.keys(store.zones).length <= 1) {
    notify("Je kunt de laatste overgebleven zone niet verwijderen.");
    return;
  }

  // Zone verwijderen.
  delete store.zones[zone];

  // Bijbehorende sensoren verwijderen.
  store.sensors = store.sensors.filter(
    sensor => sensor.zone !== zone
  );

  // Bijbehorende waarschuwingen verwijderen.
  store.alerts = store.alerts.filter(
    alert => alert.zone !== zone
  );

  // Historische gegevens van de zone verwijderen.
  delete store.historyByZone[zone];

  // Historische gegevens opnieuw opbouwen.
  rebuildAggregateHistory();

  // Selectie en interface herstellen.
  pendingDeleteZone = null;
  $("zone-filter").value = "all";

  setZoneDeleteMode(false);

  persist();
  fillZoneFilter();
  renderZoneCards();
  render();

  notify(`Zone ${zone} is succesvol verwijderd.`);
}

function rebuildAggregateHistory() {
  Object.keys(TYPES).forEach(type => {
    const grouped = new Map();

    Object.values(store.historyByZone).forEach(zoneHistory => {
      (zoneHistory?.[type] || []).forEach(point => {
        if (!grouped.has(point.time)) {
          grouped.set(point.time, []);
        }

        grouped.get(point.time).push(point.value);
      });
    });

    store.history[type] = [...grouped.entries()]
      .map(([time, values]) => ({
        time,
        value: Number(
          (
            values.reduce((sum, value) => sum + value, 0) /
            values.length
          ).toFixed(TYPES[type].decimals)
        )
      }))
      .sort((a, b) => new Date(a.time) - new Date(b.time))
      .slice(-48);
  });
}

// ========================================
// ZONEKAARTEN AANMAKEN
// ========================================

function renderZoneCards() {
  const grid = $("zone-grid");
  grid.replaceChildren();

  const zones = Object.entries(store.zones);

  $("zone-count").textContent =
    `${zones.length} ${zones.length === 1 ? "zone" : "zones"}`;

  $("zones-empty").hidden = zones.length > 0;

  zones.forEach(([zone, info]) => {
    const button = document.createElement("button");

    button.type = "button";
    button.className = "zone-card";

    if (zoneDeleteMode) {
      button.classList.add("zone-card-delete-mode");
    }
    button.dataset.zone = zone;

    button.setAttribute("aria-controls", "zone-data-section");
    button.setAttribute("aria-pressed", "false");
    button.setAttribute(
      "aria-label",
      zoneDeleteMode
        ? `Verwijder Zone ${zone}`
        : `Bekijk sensordata van Zone ${zone}`
    );

    // AFBEELDING

    const imageWrap = document.createElement("span");
    imageWrap.className = "zone-card-media";

    const image = document.createElement("img");
    image.className = "zone-card-image";
    const imagePath = zoneImagePath(zone);
    image.alt = `Isometrische kas van Zone ${zone}`;
    image.loading = "lazy";
    image.hidden = !imagePath;

    // FALLBACK ALS AFBEELDING ONTBREEKT

    const missingImage = document.createElement("span");
    missingImage.className = "zone-card-placeholder";
    missingImage.textContent =
      "Nog geen isometrische kas beschikbaar";
    missingImage.hidden = Boolean(imagePath);

    if (imagePath) image.src = imagePath;
    else image.hidden = true;

    image.addEventListener("error", () => {
      image.hidden = true;
      missingImage.hidden = false;
    });

    imageWrap.append(image, missingImage);

    // INFORMATIE ONDER DE AFBEELDING

    const body = document.createElement("span");
    body.className = "zone-card-body";

    const title = document.createElement("strong");
    title.className = "zone-card-title";
    title.textContent = `Zone ${zone}`;

    const subtitle = document.createElement("span");
    subtitle.className = "zone-card-subtitle";
    subtitle.textContent = zoneDeleteMode
      ? "Klik om deze zone te verwijderen"
      : info.crop
        ? `Gewas: ${info.crop}`
        : "Bekijk de sensordata";

    const arrow = document.createElement("span");
    arrow.className = "zone-card-arrow";
    arrow.textContent = "→";
    arrow.setAttribute("aria-hidden", "true");

    body.append(title, subtitle, arrow);
    button.append(imageWrap, body);

    // ZONE OPENEN WANNEER JE EROP KLIKT

    button.addEventListener("click", () => {
      if (zoneDeleteMode) {
        deleteZone(zone);
        return;
      }

      selectZone(zone, true);
    });

    grid.append(button);
  });
}

// ========================================
// ZONEDETAILS WEERGEVEN
// ========================================

function syncZoneDetails() {
  const zone = $("zone-filter").value;

<<<<<<< HEAD
  // Zonder geselecteerde zone is alleen
  // het overzicht met zonekaarten zichtbaar.

  // Toon óf de zonekaarten óf de gegevens van één zone, nooit allebei.
=======
>>>>>>> main
  const showingOverview = zone === "all";
  $("zones-overview").hidden = !showingOverview;
  $("zone-data-section").hidden = showingOverview;

  $("zone-detail-title").textContent =
    zone === "all"
      ? "Gegevens van de geselecteerde zone"
      : `Sensordata — Zone ${zone}`;

  document.querySelectorAll(".zone-card").forEach(card => {
    const active = card.dataset.zone === zone;

    card.classList.toggle("zone-card-active", active);
    card.setAttribute("aria-pressed", String(active));
  });
}

// ========================================
// EEN ZONE SELECTEREN
// ========================================

function selectZone(zone, scrollToDetails = false) {
  const select = $("zone-filter");

  select.value =
    zone === "all" || Object.hasOwn(store.zones, zone)
      ? zone
      : "all";

  render();

  if (scrollToDetails) {
    const destination =
      zone === "all"
        ? $("zones-overview")
        : $("zone-data-section");

    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    destination.scrollIntoView({
      behavior: reduceMotion ? "auto" : "smooth",
      block: "start"
    });

<<<<<<< HEAD
    // Verplaats de toetsenbordfocus naar de zichtbare weergave.
    const focusTarget = zone === "all"
      ? document.querySelector(".zone-card")
      : $("back-to-zones");
=======
    const focusTarget = zone === "all"
      ? document.querySelector(".zone-card")
      : $("back-to-zones");

>>>>>>> main
    focusTarget?.focus({ preventScroll: true });
  }
}

// ========================================
// US3.3 - ACTIEMENU PER SENSOR
// ========================================

let openActionsMenu = null;
let openActionsTrigger = null;

function closeActionsMenu(restoreFocus = false) {
  if (!openActionsMenu) return;

  openActionsMenu.remove();
  openActionsMenu = null;

  const trigger = openActionsTrigger;
  openActionsTrigger = null;

  if (trigger) {
    trigger.setAttribute("aria-expanded", "false");
    trigger.removeAttribute("aria-controls");

    if (restoreFocus && trigger.isConnected) trigger.focus();
  }
}

function toggleSensorActions(trigger, sensorId) {
  if (openActionsMenu && openActionsTrigger === trigger) {
    closeActionsMenu(true);
    return;
  }

  closeActionsMenu();

  const menu = document.createElement("div");
  menu.className = "sensor-actions-popup";
  menu.id = "sensor-actions-popup";
  menu.setAttribute("role", "menu");
  menu.setAttribute("aria-label", `Acties voor sensor ${sensorId}`);

  const choices = [{ label: "Inzien", editing: false }];

  if (canEditSensors(store.role)) {
    choices.push({ label: "Wijzigen", editing: true });
  }

  choices.forEach(({ label, editing }) => {
    const item = document.createElement("button");
    item.type = "button";
    item.className = "sensor-actions-item";
    item.setAttribute("role", "menuitem");
    item.textContent = label;

    item.addEventListener("click", () => {
      closeActionsMenu();
      openSensorDetails(sensorId, editing);
    });

    menu.append(item);
  });

  menu.addEventListener("keydown", event => {
    if (event.key === "Escape") {
      event.preventDefault();
      closeActionsMenu(true);
    } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();

      const items = [...menu.querySelectorAll("[role=menuitem]")];
      const index = items.indexOf(document.activeElement);
      const step = event.key === "ArrowDown" ? 1 : -1;

      items[(index + step + items.length) % items.length].focus();
    } else if (event.key === "Tab") {
      closeActionsMenu();
    }
  });

  document.body.append(menu);

  const triggerRect = trigger.getBoundingClientRect();
  const width = menu.offsetWidth;
  const height = menu.offsetHeight;

  const left = Math.max(
    8,
    Math.min(triggerRect.right - width, window.innerWidth - width - 8)
  );

  const below = triggerRect.bottom + 5;
  const above = triggerRect.top - height - 5;

  const top = below + height <= window.innerHeight - 8
    ? below
    : (above >= 8 ? above : Math.max(8, window.innerHeight - height - 8));

  menu.style.left = `${left}px`;
  menu.style.top = `${top}px`;

  openActionsMenu = menu;
  openActionsTrigger = trigger;

  trigger.setAttribute("aria-expanded", "true");
  trigger.setAttribute("aria-controls", menu.id);

  menu.querySelector("[role=menuitem]").focus();
}

// Bulkselectie voor de frontend-demo. De selectie verandert niets op de server.
// De knoppen zijn optioneel, zodat oudere sensordata-pagina's blijven werken.
const sensorSelection = new Set();

function visibleSensors() {
  const zone = $("zone-filter").value;
  const status = $("sensor-status-filter").value;
  return store.sensors.filter(sensor =>
    (zone === "all" || sensor.zone === zone) &&
    (status === "all" || sensorState(sensor) === status)
  );
}

function makeSensorCheckbox(sensor) {
  const input = document.createElement("input");
  input.type = "checkbox";
  input.className = "form-check-input row-check";
  input.checked = sensorSelection.has(sensor.id);
  input.setAttribute("aria-label", `Selecteer sensor ${sensor.id}`);
  input.addEventListener("change", () => {
    if (input.checked) sensorSelection.add(sensor.id);
    else sensorSelection.delete(sensor.id);
    syncSensorSelection();
  });
  return input;
}

function syncSensorSelection() {
  const selectAll = $("select-all-sensors");
  if (!selectAll) return;

  // Remove selections if sensors no longer exist.
  const valid = new Set(store.sensors.map(sensor => sensor.id));
  [...sensorSelection].forEach(id => {
    if (!valid.has(id)) sensorSelection.delete(id);
  });

  const ids = visibleSensors().map(sensor => sensor.id);
  selectAll.checked = ids.length > 0 && ids.every(id => sensorSelection.has(id));
  selectAll.indeterminate = ids.some(id => sensorSelection.has(id)) && !selectAll.checked;

  const count = $("sensors-selected-count");
  if (count) count.textContent = `${sensorSelection.size} sensor(en) geselecteerd`;

  const editable = canEditSensors(store.role);
  const moveZone = $("sensors-move-zone");
  const moveButton = $("sensors-move");
  if (moveZone) moveZone.disabled = !editable || sensorSelection.size === 0;
  if (moveButton) moveButton.disabled =
    !editable || sensorSelection.size === 0 || !moveZone?.value;
}

function selectFilteredSensors(selected) {
  visibleSensors().forEach(sensor => {
    if (selected) sensorSelection.add(sensor.id);
    else sensorSelection.delete(sensor.id);
  });
  render();
}

function bulkMoveSensors() {
  if (!canEditSensors(store.role)) return notify("Geen toestemming om sensoren te wijzigen.");

  const zone = $("sensors-move-zone")?.value;
  if (!zone || !Object.hasOwn(store.zones, zone)) {
    return notify("Selecteer eerst een bestaande zone.");
  }

  const chosen = store.sensors.filter(sensor => sensorSelection.has(sensor.id));
  if (!chosen.length) return;

  if (!window.confirm(`${chosen.length} sensor(en) verplaatsen naar Zone ${zone}? De X/Y-posities blijven gelijk.`)) return;

  let updated = 0;
  chosen.forEach(sensor => {
    const result = updateSensorDetails(store, sensor.id, {
      id: sensor.id,
      displayName: sensor.displayName || "",
      zone,
      location: sensor.location
    });
    if (result.ok) updated++;
  });
  if (updated) persist();
  render();
  notify(`${updated} sensor(en) verplaatst naar Zone ${zone} (demo).`);
}

// ========================================
// SENSORWAARDEN EN TABEL RENDEREN
// ========================================

function render() {
  closeActionsMenu();

  const zone = $("zone-filter").value;
  const status = $("sensor-status-filter").value;

  syncZoneDetails();
  renderSensorMap(zone);

  // LAATSTE UPDATE

  $("last-updated").textContent =
    store.lastUpdated.toLocaleString("nl-NL");

  // SENSOROVERZICHT

  const target = $("sensor-rows");
  target.replaceChildren();

  const filtered = visibleSensors();

  $("sensor-empty").hidden = filtered.length > 0;

  filtered.forEach(sensor => {
    const state = sensorState(sensor);
    const row = document.createElement("tr");

    // Newer management layout: add a checkbox only when the table has its column.
    if ($("select-all-sensors")) {
      const selectionCell = document.createElement("td");
      selectionCell.append(makeSensorCheckbox(sensor));
      row.append(selectionCell);
    }

    row.append(
      td(sensor.id),
      td(store.zones[sensor.zone]?.greenhouse || "Kas onbekend"),
      td(store.zones[sensor.zone] ? `Zone ${sensor.zone}` : "Zone onbekend"),
      td(store.zones[sensor.zone]?.crop || "Onbekend"),
      td(TYPES[sensor.type].label),
      td(
        sensor.online
          ? `${fmt(sensor.value, TYPES[sensor.type].decimals)} ${TYPES[sensor.type].unit}`
          : "—"
      )
    );

    // STATUS

    const statusCell = document.createElement("td");
    statusCell.append(tag(STATUS[state][0], state));

    // VERBINDING

    const connection = document.createElement("td");

    connection.append(
      tag(
        sensor.online ? "Online" : "Offline",
        sensor.online ? "good" : "offline"
      )
    );

    // LAATSTE METING

    const updated = sensor.online
      ? new Date(sensor.updated).toLocaleTimeString("nl-NL", {
        hour: "2-digit",
        minute: "2-digit"
      })
      : "Geen actuele data";

    row.append(
      statusCell,
      connection,
      td(updated)
    );

    const actions = document.createElement("td");
    actions.className = "sensor-row-actions";

    const moreButton = document.createElement("button");
    moreButton.type = "button";
    moreButton.className = "sensor-actions-trigger";
    moreButton.textContent = "⋮";
    moreButton.setAttribute("aria-label", `Acties voor sensor ${sensor.id}`);
    moreButton.setAttribute("aria-haspopup", "menu");
    moreButton.setAttribute("aria-expanded", "false");

    moreButton.addEventListener("click", () => {
      toggleSensorActions(moreButton, sensor.id);
    });

    actions.append(moreButton);
    row.append(actions);
    target.append(row);
  });

  syncSensorSelection();
  drawChart();
}

function renderAlertDetail() {
  const alertId = new URLSearchParams(location.search).get("alert");
  const panel = $("alert-detail-panel");

  if (!panel || !alertId) return;

  const alert = store.alerts.find(item => item.id === alertId);
  const sensor = alert
    ? store.sensors.find(item => item.id === alert.sensorId)
    : null;

  if (!alert || !sensor) return;

  const type = TYPES[alert.type || sensor.type];
  const value = alert.value ?? sensor.value;
  const limits = store.zones[alert.zone]?.limits?.[sensor.type];

  $("alert-detail-title").textContent = alert.title || "Waarschuwingsdetail";
  $("alert-detail-description").textContent = alert.description || "Details van de geselecteerde waarschuwing.";

  const data = $("alert-detail-data");
  data.replaceChildren();

  [
    ["Sensor", sensor.id],
    ["Zone", `Zone ${alert.zone}`],
    ["Type", type?.label || "Onbekend"],
    ["Waarde bij waarschuwing", value === null || value === undefined ? "Geen meting" : `${fmt(value, type.decimals)} ${type.unit}`],
    ["Tijdstip", new Date(alert.created).toLocaleString("nl-NL")],
    ["Grenswaarden", limits ? `${fmt(limits[0], type.decimals)}–${fmt(limits[3], type.decimals)} ${type.unit}` : "Niet beschikbaar"]
  ].forEach(([label, text]) => {
    const item = document.createElement("div");
    item.className = "alert-detail-item";
    item.innerHTML = `<span class="hint">${label}</span><strong></strong>`;
    item.querySelector("strong").textContent = text;
    data.append(item);
  });

  panel.hidden = false;
}

// ========================================
// US3.3 - SENSORLOCATIE EN -GEGEVENS WIJZIGEN
// ========================================

let editedSensorId = null;

function updateEditZoneChoices(selectedZone) {
  const select = $("sensor-edit-zone");
  select.replaceChildren();

  Object.keys(store.zones).forEach(zone => {
    select.add(new Option(`Zone ${zone}`, zone));
  });

  if (store.zones[selectedZone]) select.value = selectedZone;

  const selected = store.zones[select.value];
  $("sensor-edit-greenhouse").value = selected?.greenhouse || "Kas onbekend";
}

function openSensorDetails(sensorId, editing) {
  const sensor = store.sensors.find(item => item.id === sensorId);

  if (!sensor) return notify("Sensor niet gevonden.");

  if (editing && !canEditSensors(store.role)) {
    return notify("Je hebt geen rechten om sensoren te wijzigen.");
  }

  editedSensorId = sensorId;

  $("sensor-detail-title").textContent = editing
    ? `Sensor ${sensor.id} wijzigen`
    : `Sensor ${sensor.id} inzien`;

  $("sensor-edit-id").value = sensor.id;
  $("sensor-edit-name").value = sensor.displayName || "";

  updateEditZoneChoices(sensor.zone);

  $("sensor-edit-x").value = Number.isFinite(Number(sensor.location?.x))
    ? sensor.location.x
    : "";

  $("sensor-edit-y").value = Number.isFinite(Number(sensor.location?.y))
    ? sensor.location.y
    : "";

  $("sensor-edit-type").textContent = TYPES[sensor.type]?.label || "Onbekend";

  $("sensor-edit-value").textContent = sensor.online && sensor.value !== null
    ? `${fmt(sensor.value, TYPES[sensor.type]?.decimals || 0)} ${TYPES[sensor.type]?.unit || ""}`
    : "Geen actuele meting";

  $("sensor-detail-error").textContent = "";
  $("sensor-detail-submit").hidden = !editing;

  $("sensor-detail-hint").textContent = editing
    ? "De wijzigingen worden alleen opgeslagen in deze browser (demo)."
    : "Dit zijn de opgeslagen gegevens van deze sensor.";

  $("sensor-edit-form").querySelectorAll("input, select").forEach(field => {
    field.disabled = !editing;
  });

  bootstrap.Modal.getOrCreateInstance($("sensor-detail-modal")).show();
}

function saveSensorDetails(event) {
  event.preventDefault();

  const result = updateSensorDetails(store, editedSensorId, {
    id: $("sensor-edit-id").value,
    displayName: $("sensor-edit-name").value,
    zone: $("sensor-edit-zone").value,
    location: {
      x: $("sensor-edit-x").value,
      y: $("sensor-edit-y").value
    }
  });

  if (!result.ok) {
    $("sensor-detail-error").textContent = result.error;
    return;
  }

  // If a selected sensor gets a new ID, keep that selection intact.
  if (sensorSelection.delete(editedSensorId)) sensorSelection.add(result.sensor.id);

  persist();
  bootstrap.Modal.getOrCreateInstance($("sensor-detail-modal")).hide();
  render();

  notify(`Sensor ${result.sensor.id} succesvol gewijzigd (demo).`);
}

// ========================================
// HISTORISCHE GRAFIEKEN
// ========================================

let chartRows = [];
let chartMessage = "Meetpunten laden…";
let chartRequest;

async function getMeasurementJson(path, signal) {
  const response = await fetch(path, { signal });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.json();
}

async function loadMeasurementChart() {
  chartRequest?.abort();
  const request = new AbortController();
  chartRequest = request;
  const picker = $("chart-device");
  chartRows = [];
  chartMessage = "Metingen laden…";
  drawAzureChart();

  try {
    if (!picker.options.length) {
      const { devices } = await getMeasurementJson("/api/devices", request.signal);
      devices.forEach(({ deviceId }) => picker.add(new Option(deviceId, deviceId)));
    }
    if (picker.value) {
      const measurements = await getMeasurementJson(
        `/api/metingen/${encodeURIComponent(picker.value)}`, request.signal
      );
      chartRows = measurements
        .filter(row => Number.isFinite(Date.parse(row.timestampUtc)))
        .sort((a, b) => Date.parse(a.timestampUtc) - Date.parse(b.timestampUtc));
    }
    chartMessage = chartRows.length
      ? `${chartRows.length} opgeslagen metingen uit Azure SQL`
      : "Geen opgeslagen metingen voor dit meetpunt.";
  } catch (error) {
    if (request.signal.aborted) return;
    chartMessage = "Metingen laden mislukt. Controleer of de backend draait en probeer opnieuw.";
  }
  drawAzureChart();
}

function drawAzureChart() {
  const wrap = $("azure-chart-wrap");
  const tooltip = $("azure-chart-tooltip");

  wrap.replaceChildren();

  tooltip.setAttribute("aria-hidden", "true");
  tooltip.textContent = "";

  const css = getComputedStyle(document.body);

  const ns = "http://www.w3.org/2000/svg";
  $("azure-chart-detail").textContent = chartMessage;
  if (!chartRows.length) return;

  const deviceLabel = $("chart-device").selectedOptions[0].textContent;

  const chartGrid = document.createElement("div");
  chartGrid.className = "metric-chart-grid";

  wrap.append(chartGrid);

  const isMobile = window.matchMedia(
    "(max-width: 767.98px)"
  ).matches;

  const width = isMobile ? 520 : 900;
  const height = isMobile ? 255 : 290;

  Object.keys(TYPES).forEach(type => {
    const spec = TYPES[type];

    const points = chartRows
      .filter(row => Number.isFinite(row[type]))
      .map(row => ({ time: row.timestampUtc, value: row[type] }));
    if (!points.length) return;

    // GRAFIEKKAART

    const card = document.createElement("article");
    card.className = "metric-chart";

    card.innerHTML = `
      <div class="metric-chart-title">
        <strong>${spec.label}</strong>
        <span class="hint">${spec.unit}</span>
      </div>
    `;

    const svg = document.createElementNS(ns, "svg");

    svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
    svg.setAttribute("role", "img");
    svg.setAttribute(
      "aria-label",
      `${spec.label} historische grafiek voor ${deviceLabel
      }`
    );

    svg.classList.add("history-chart");

    card.append(svg);
    chartGrid.append(card);

    // GRENSWAARDEN

    const values = points.map(point => point.value);

    let min = Math.min(...values);
    let max = Math.max(...values);

    const spread =
      max - min || (type === "pressure" ? 4 : 2);

    min -= spread * .18;
    max += spread * .18;

    // AFMETINGEN VAN DE GRAFIEK

    const pad = isMobile
      ? { left: 62, right: 18, top: 30, bottom: 54 }
      : { left: 66, right: 22, top: 25, bottom: 43 };

    const labelSize = isMobile ? 13 : 11;

    const px = i =>
      pad.left +
      i * (width - pad.left - pad.right) /
      Math.max(points.length - 1, 1);

    const py = value =>
      pad.top +
      (max - value) / (max - min) *
      (height - pad.top - pad.bottom);

    // SVG ELEMENT MAKEN

    const node = (name, attrs = {}, text = "") => {
      const el = document.createElementNS(ns, name);

      Object.entries(attrs).forEach(([key, value]) => {
        el.setAttribute(key, String(value));
      });

      if (text !== "") el.textContent = text;

      svg.append(el);
      return el;
    };

    const muted =
      css.getPropertyValue("--muted").trim() || "#aab4af";

    const edge =
      css.getPropertyValue("--edge").trim() || "#405047";

    const surface =
      css.getPropertyValue("--surface").trim() || "#202820";

    // HORIZONTALE RASTERLIJNEN

    for (let i = 0; i < 5; i++) {
      const value = max - i * (max - min) / 4;
      const y = py(value);

      node("line", {
        x1: pad.left,
        y1: y,
        x2: width - pad.right,
        y2: y,
        stroke: edge,
        "stroke-width": 1
      });

      node(
        "text",
        {
          x: pad.left - 10,
          y: y + 4,
          fill: muted,
          "font-size": labelSize,
          "text-anchor": "end"
        },
        fmt(value, spec.decimals)
      );
    }

    // VLAK ONDER DE GRAFIEK

    node("polygon", {
      points:
        `${pad.left},${height - pad.bottom} ` +
        points
          .map((point, i) => `${px(i)},${py(point.value)}`)
          .join(" ") +
        ` ${px(points.length - 1)},${height - pad.bottom}`,
      fill: spec.color,
      "fill-opacity": .1
    });

    // LIJNEN TUSSEN MEETPUNTEN

    points.slice(1).forEach((point, i) => {
      const previous = points[i];

      node("line", {
        x1: px(i),
        y1: py(previous.value),
        x2: px(i + 1),
        y2: py(point.value),
        stroke: spec.color,
        "stroke-width": 3,
        "stroke-linecap": "round"
      });
    });

    // TIJDSTIPPEN ONDERAAN

    [
      0,
      Math.floor((points.length - 1) / 2),
      points.length - 1
    ].forEach(i => {
      const date = new Date(points[i].time);

      node(
        "text",
        {
          x: px(i),
          y: height - 16,
          fill: muted,
          "font-size": labelSize,
          "text-anchor":
            i === 0
              ? "start"
              : i === points.length - 1
                ? "end"
                : "middle"
        },
        date.toLocaleTimeString("nl-NL", {
          hour: "2-digit",
          minute: "2-digit"
        })
      );
    });

    // MEETPUNTEN MET TOOLTIPS

    points.forEach((point, i) => {
      const circle = node("circle", {
        cx: px(i),
        cy: py(point.value),
        r: 4.5,
        fill: spec.color,
        stroke: surface,
        "stroke-width": 2,
        tabindex: 0,
        role: "button",
        "aria-label":
          `${deviceLabel}, ` +
          `${spec.label}, ` +
          `${new Date(point.time).toLocaleString("nl-NL")}: ` +
          `${fmt(point.value, spec.decimals)} ${spec.unit}`
      });

      // DETAIL VAN GESELECTEERD MEETPUNT

      const detail = () => {
        const date = new Date(point.time);

        const dateLabel = date.toLocaleString("nl-NL", {
          weekday: "short",
          day: "2-digit",
          month: "short",
          hour: "2-digit",
          minute: "2-digit"
        });

        $("azure-chart-detail").textContent =
          `${deviceLabel} | ${dateLabel} | ` +
          `${spec.label}: ${fmt(point.value, spec.decimals)} ` +
          `${spec.unit}`;

        tooltip.innerHTML = `
          <strong>${spec.label}</strong>
          <span>${dateLabel}</span>
          <span class="chart-tooltip-value">
            ${fmt(point.value, spec.decimals)} ${spec.unit}
          </span>
        `;

        tooltip.setAttribute("aria-hidden", "false");

        const anchor = circle.getBoundingClientRect();
        const tip = tooltip.getBoundingClientRect();
        const gap = 10;

        const left = Math.max(
          8,
          Math.min(
            window.innerWidth - tip.width - 8,
            anchor.left + anchor.width / 2 - tip.width / 2
          )
        );

        const above =
          anchor.top - tip.height - gap >= 8;

        const top = above
          ? anchor.top - tip.height - gap
          : Math.min(
            window.innerHeight - tip.height - 8,
            anchor.bottom + gap
          );

        tooltip.style.left = `${left}px`;
        tooltip.style.top = `${Math.max(8, top)}px`;
      };

      const hide = () => {
        if (document.activeElement !== circle) {
          tooltip.setAttribute("aria-hidden", "true");
        }
      };

      circle.addEventListener("mouseenter", detail);
      circle.addEventListener("mouseleave", hide);

      circle.addEventListener("focus", () => {
        circle.scrollIntoView({
          block: "center",
          inline: "nearest"
        });
        detail();
      });

      circle.addEventListener("blur", hide);
      circle.addEventListener("click", detail);

      circle.addEventListener("keydown", event => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          detail();
        }
      });
    });
  });
}



// Maak de drie meetwaarde-knoppen aan boven de grafiek.
function setupChartControls() {
  const chartWrap = document.querySelector(".chart-wrap");
  if (!chartWrap) return;

  let controls = document.getElementById("chart-controls");

  if (!controls) {
    controls = document.createElement("div");
    controls.id = "chart-controls";
    controls.className = "chart-metric-controls";
    chartWrap.parentNode.insertBefore(controls, chartWrap);
  }

  const metricLabels = {
    temperature: "Temperatuur",
    humidity: "Luchtvochtigheid",
    pressure: "Luchtdruk"
  };

  if (!TYPES[store.metric]) {
    store.metric = "temperature";
  }

  controls.replaceChildren();

  Object.keys(TYPES).forEach(metric => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "btn btn-choice metric-button";
    button.dataset.metric = metric;
    button.textContent = metricLabels[metric] || TYPES[metric].label;
    button.setAttribute("aria-pressed", String(store.metric === metric));

    if (store.metric === metric) {
      button.classList.add("active");
    }

    button.addEventListener("click", () => {
      store.metric = metric;

      controls.querySelectorAll(".metric-button").forEach(item => {
        const selected = item.dataset.metric === metric;

        item.classList.toggle("active", selected);
        item.setAttribute("aria-pressed", String(selected));
      });

      drawChart();
    });

    controls.append(button);
  });
}

function drawChart() {
  const selectedZone = $("zone-filter").value;
  const selectedMetric = TYPES[store.metric] ? store.metric : "temperature";

  store.metric = selectedMetric;

  const zones =
    selectedZone === "all"
      ? ["all"]
      : [selectedZone];

  const wrap = document.querySelector(".chart-wrap");
  const tooltip = $("chart-tooltip");

  wrap.replaceChildren();

  tooltip.setAttribute("aria-hidden", "true");
  tooltip.textContent = "";

  const css = getComputedStyle(document.body);

  const colors = {
    good: css.getPropertyValue("--good").trim() || "#397346",
    warning: css.getPropertyValue("--warning").trim() || "#a96a16",
    danger: css.getPropertyValue("--danger").trim() || "#b13f35"
  };

  const ns = "http://www.w3.org/2000/svg";
  let rendered = 0;

  zones.forEach(zone => {
    const section = document.createElement("section");
    section.className = "zone-chart";

    section.innerHTML = `
      <div class="zone-chart-heading">
        <h3>${zone === "all" ? "Alle zones" : `Zone ${zone}`}</h3>
        <span class="hint">laatste 24 uur</span>
      </div>
    `;

    // LEGENDA

    const legend = document.createElement("div");
    legend.className = "chart-legend";

    legend.innerHTML = `
      <span><i class="legend-swatch legend-good"></i>Optimaal</span>
      <span><i class="legend-swatch legend-warning"></i>Waarschuwing</span>
      <span><i class="legend-swatch legend-danger"></i>Gevaar</span>
      <span><i class="legend-swatch legend-threshold"></i>Bovengrens</span>
      <span><i class="legend-swatch legend-threshold-lower"></i>Ondergrens</span>
    `;

    const chartGrid = document.createElement("div");
    chartGrid.className = "metric-chart-grid";

    section.append(legend, chartGrid);
    wrap.append(section);

    const isMobile = window.matchMedia(
      "(max-width: 767.98px)"
    ).matches;

    const width = isMobile ? 680 : 1120;
    const height = isMobile ? 340 : 420;

    let zoneRendered = false;

    // Alleen de geselecteerde meetwaarde tekenen.
    [selectedMetric].forEach(type => {
      const spec = TYPES[type];

      const history =
        zone === "all"
          ? store.history[type]
          : store.historyByZone[zone]?.[type];

      const points = (history || []).slice(-24);

      if (!points.length) return;

      zoneRendered = true;
      rendered += 1;

      // GRAFIEKKAART

      const card = document.createElement("article");
      card.className = "metric-chart";

      card.innerHTML = `
        <div class="metric-chart-title">
          <strong>${spec.label}</strong>
          <span class="hint">${spec.unit}</span>
        </div>
      `;

      const svg = document.createElementNS(ns, "svg");

      svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
      svg.setAttribute("role", "img");

      svg.setAttribute(
        "aria-label",
        `${spec.label} historische grafiek voor ${zone === "all" ? "alle zones" : `zone ${zone}`
        }`
      );

      svg.classList.add("history-chart");

      card.append(svg);
      chartGrid.append(card);

      // GRENSWAARDEN

      const values = points.map(point => point.value);

      const limits =
        zone === "all"
          ? [
            0,
            0,
            100,
            type === "temperature"
              ? 33
              : type === "humidity"
                ? 92
                : 1070
          ]
          : store.zones[zone]?.limits?.[type] ||
          [0, 0, 100, 110];

      // Zowel de ondergrens als de bovengrens ophalen.
      const dangerLow = limits[0];
      const dangerHigh = limits[3];

      // Beide grenswaarden meenemen in de schaal.
      let min = Math.min(...values, dangerLow, dangerHigh);
      let max = Math.max(...values, dangerLow, dangerHigh);

      const spread =
        max - min || (type === "pressure" ? 4 : 2);

      min -= spread * .18;
      max += spread * .18;

      // AFMETINGEN VAN DE GRAFIEK

      const pad = isMobile
        ? { left: 76, right: 25, top: 38, bottom: 62 }
        : { left: 82, right: 32, top: 40, bottom: 58 };

      const labelSize = isMobile ? 14 : 14;

      const px = i =>
        pad.left +
        i * (width - pad.left - pad.right) /
        Math.max(points.length - 1, 1);

      const py = value =>
        pad.top +
        (max - value) / (max - min) *
        (height - pad.top - pad.bottom);

      // SVG ELEMENT MAKEN

      const node = (name, attrs = {}, text = "") => {
        const el = document.createElementNS(ns, name);

        Object.entries(attrs).forEach(([key, value]) => {
          el.setAttribute(key, String(value));
        });

        if (text !== "") el.textContent = text;

        svg.append(el);
        return el;
      };

      const muted =
        css.getPropertyValue("--muted").trim() || "#aab4af";

      const edge =
        css.getPropertyValue("--edge").trim() || "#405047";

      const surface =
        css.getPropertyValue("--surface").trim() || "#202820";

      // HORIZONTALE RASTERLIJNEN

      for (let i = 0; i < 5; i++) {
        const value = max - i * (max - min) / 4;
        const y = py(value);

        node("line", {
          x1: pad.left,
          y1: y,
          x2: width - pad.right,
          y2: y,
          stroke: edge,
          "stroke-width": 1
        });

        node(
          "text",
          {
            x: pad.left - 10,
            y: y + 4,
            fill: muted,
            "font-size": labelSize,
            "text-anchor": "end"
          },
          fmt(value, spec.decimals)
        );
      }

      // BOVENGRENS

      node("line", {
        x1: pad.left,
        y1: py(dangerHigh),
        x2: width - pad.right,
        y2: py(dangerHigh),
        stroke: colors.danger,
        "stroke-width": 2,
        "stroke-dasharray": "6 5"
      });

      node(
        "text",
        {
          x: width - pad.right,
          y: py(dangerHigh) - 9,
          fill: colors.danger,
          "font-size": isMobile ? 12 : 11,
          "text-anchor": "end"
        },
        `bovengrens ${fmt(dangerHigh, spec.decimals)} ${spec.unit}`
      );

      // ONDERGRENS

      node("line", {
        x1: pad.left,
        y1: py(dangerLow),
        x2: width - pad.right,
        y2: py(dangerLow),
        stroke: colors.danger,
        "stroke-width": 2,
        "stroke-dasharray": "6 5"
      });

      node(
        "text",
        {
          x: width - pad.right,
          y: py(dangerLow) + 17,
          fill: colors.danger,
          "font-size": isMobile ? 12 : 11,
          "text-anchor": "end"
        },
        `ondergrens ${fmt(dangerLow, spec.decimals)} ${spec.unit}`
      );

      // VLAK ONDER DE GRAFIEK

      node("polygon", {
        points:
          `${pad.left},${height - pad.bottom} ` +
          points
            .map((point, i) => `${px(i)},${py(point.value)}`)
            .join(" ") +
          ` ${px(points.length - 1)},${height - pad.bottom}`,
        fill: spec.color,
        "fill-opacity": .1
      });

      // LIJNEN TUSSEN MEETPUNTEN

      points.slice(1).forEach((point, i) => {
        const previous = points[i];

        const state = sensorState({
          online: true,
          value: point.value,
          updated: new Date().toISOString(),
          zone:
            zone === "all"
              ? Object.keys(store.zones)[0]
              : zone,
          type
        });

        node("line", {
          x1: px(i),
          y1: py(previous.value),
          x2: px(i + 1),
          y2: py(point.value),
          stroke: colors[state] || colors.good,
          "stroke-width": 3,
          "stroke-linecap": "round"
        });
      });

      // TIJDSTIPPEN ONDERAAN

      [
        0,
        Math.floor((points.length - 1) / 2),
        points.length - 1
      ].forEach(i => {
        const date = new Date(points[i].time);

        node(
          "text",
          {
            x: px(i),
            y: height - 16,
            fill: muted,
            "font-size": labelSize,
            "text-anchor":
              i === 0
                ? "start"
                : i === points.length - 1
                  ? "end"
                  : "middle"
          },
          date.toLocaleTimeString("nl-NL", {
            hour: "2-digit",
            minute: "2-digit"
          })
        );
      });

      // MEETPUNTEN MET TOOLTIPS

      points.forEach((point, i) => {
        const statusZone =
          zone === "all"
            ? Object.keys(store.zones)[0]
            : zone;

        const state = sensorState({
          online: true,
          value: point.value,
          updated: new Date().toISOString(),
          zone: statusZone,
          type
        });

        const circle = node("circle", {
          cx: px(i),
          cy: py(point.value),
          r: 4.5,
          fill: colors[state] || colors.good,
          stroke: surface,
          "stroke-width": 2,
          tabindex: 0,
          role: "button",
          "aria-label":
            `${zone === "all" ? "Alle zones" : `Zone ${zone}`}, ` +
            `${spec.label}, ` +
            `${new Date(point.time).toLocaleString("nl-NL")}: ` +
            `${fmt(point.value, spec.decimals)} ${spec.unit}, ` +
            `${STATUS[state][0]}`
        });

        // DETAIL VAN GESELECTEERD MEETPUNT

        const detail = () => {
          const date = new Date(point.time);

          const zoneLabel =
            zone === "all" ? "Alle zones" : `Zone ${zone}`;

          const dateLabel = date.toLocaleString("nl-NL", {
            weekday: "short",
            day: "2-digit",
            month: "short",
            hour: "2-digit",
            minute: "2-digit"
          });

          $("chart-detail").textContent =
            `${zoneLabel} | ${dateLabel} | ` +
            `${spec.label}: ${fmt(point.value, spec.decimals)} ` +
            `${spec.unit} | ${STATUS[state][0]}`;

          tooltip.innerHTML = `
            <strong>${zoneLabel} | ${spec.label}</strong>
            <span>${dateLabel}</span>
            <span class="chart-tooltip-value">
              ${fmt(point.value, spec.decimals)} ${spec.unit}
              | ${STATUS[state][0]}
            </span>
          `;

          tooltip.setAttribute("aria-hidden", "false");

          const anchor = circle.getBoundingClientRect();
          const tip = tooltip.getBoundingClientRect();
          const gap = 10;

          const left = Math.max(
            8,
            Math.min(
              window.innerWidth - tip.width - 8,
              anchor.left + anchor.width / 2 - tip.width / 2
            )
          );

          const above =
            anchor.top - tip.height - gap >= 8;

          const top = above
            ? anchor.top - tip.height - gap
            : Math.min(
              window.innerHeight - tip.height - 8,
              anchor.bottom + gap
            );

          tooltip.style.left = `${left}px`;
          tooltip.style.top = `${Math.max(8, top)}px`;
        };

        const hide = () => {
          if (document.activeElement !== circle) {
            tooltip.setAttribute("aria-hidden", "true");
          }
        };

        circle.addEventListener("mouseenter", detail);
        circle.addEventListener("mouseleave", hide);

        circle.addEventListener("focus", () => {
          circle.scrollIntoView({
            block: "center",
            inline: "nearest"
          });

          detail();
        });

        circle.addEventListener("blur", hide);
        circle.addEventListener("click", detail);

        circle.addEventListener("keydown", event => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            detail();
          }
        });
      });
    });

    if (!zoneRendered) {
      section.remove();
    }
  });

  $("chart-detail").textContent = rendered
    ? `Historische metingen | ${selectedZone === "all"
      ? "alle zones"
      : `Zone ${selectedZone}`
    } | gesimuleerde demo-data`
    : "Nog geen historische demo-metingen.";
}

// ========================================
// GELUID BIJ WAARSCHUWING
// ========================================

function playAlertTone() {
  try {
    const AudioContextClass =
      window.AudioContext || window.webkitAudioContext;

    if (!AudioContextClass) return;

    const context = new AudioContextClass();
    const oscillator = context.createOscillator();
    const gain = context.createGain();

    oscillator.type = "sine";
    oscillator.frequency.value = 740;
    gain.gain.value = 0.035;

    oscillator.connect(gain);
    gain.connect(context.destination);

    oscillator.start();
    oscillator.stop(context.currentTime + 0.13);

    oscillator.onended = () => context.close();
  } catch {
    // Audio is optioneel in de demo.
  }
}

// ========================================
// SENSORDATA VERNIEUWEN
// ========================================

function refresh(silent = false) {
  store.sensors.forEach(sensor => {
    if (!sensor.online) return;

    const delta =
      sensor.type === "temperature"
        ? .9
        : sensor.type === "humidity"
          ? 3
          : 1.5;

    const [low, , , high] =
      store.zones[sensor.zone]?.limits?.[sensor.type] ||
      [0, 0, 100, 110];

    sensor.value = Number(
      Math.max(
        low - 2,
        Math.min(
          high + 2,
          sensor.value + (Math.random() - .5) * delta
        )
      ).toFixed(TYPES[sensor.type].decimals)
    );

    sensor.updated = new Date().toISOString();
  });

  const now = new Date();
  store.lastUpdated = now;

  // HISTORISCHE GEGEVENS BIJWERKEN

  Object.keys(TYPES).forEach(type => {
    const values = store.sensors
      .filter(sensor =>
        sensor.online && sensor.type === type
      )
      .map(sensor => sensor.value);

    if (values.length) {
      const average =
        values.reduce((a, b) => a + b, 0) /
        values.length;

      store.history[type].push({
        time: now.toISOString(),
        value: Number(
          average.toFixed(TYPES[type].decimals)
        )
      });

      store.history[type] =
        store.history[type].slice(-48);

      // HISTORIE PER ZONE

      Object.keys(store.zones).forEach(zone => {
        const zoneValues = store.sensors
          .filter(sensor =>
            sensor.online &&
            sensor.type === type &&
            sensor.zone === zone
          )
          .map(sensor => sensor.value);

        if (!zoneValues.length) return;

        const zoneAverage =
          zoneValues.reduce((a, b) => a + b, 0) /
          zoneValues.length;

        store.historyByZone[zone] ||= {};
        store.historyByZone[zone][type] ||= [];

        store.historyByZone[zone][type].push({
          time: now.toISOString(),
          value: Number(
            zoneAverage.toFixed(TYPES[type].decimals)
          )
        });

        store.historyByZone[zone][type] =
          store.historyByZone[zone][type].slice(-48);
      });
    }
  });

  persist();

  const newAlerts = createAlerts();

  if (store.soundAlerts && newAlerts > 0) {
    playAlertTone();
  }

  render();
  applySharedUi();

  if (!silent) {
    notify(
      "Demo-metingen bijgewerkt. Er zijn geen echte sensoren verbonden."
    );
  }
}

// ========================================
// PAGINA INITIALISEREN
// ========================================

document.addEventListener("DOMContentLoaded", () => {
  pageStart();

  // Dropdown vullen met beschikbare zones.
  fillZoneFilter();

  // Zonekaarten aanmaken.
  renderZoneCards();

  // Zone verwijderen in- en uitschakelen.
  $("zone-delete-toggle").addEventListener("click", () => {
    if (!canEditSensors(store.role)) {
      notify("Je hebt geen rechten om zones te verwijderen.");
      return;
    }

    setZoneDeleteMode(!zoneDeleteMode);
  });

  const params = new URLSearchParams(location.search);

  if (params.has("status")) {
    $("sensor-status-filter").value =
      params.get("status");
  }

  if (params.has("zone") && Object.hasOwn(store.zones, params.get("zone"))) {
    selectZone(params.get("zone"));
  }

  // ANDERE ZONE SELECTEREN VIA DROPDOWN

  $("zone-filter").addEventListener("change", () => {
    selectZone($("zone-filter").value);
  });

  // TERUG NAAR HET ZONE-OVERZICHT

  $("back-to-zones").addEventListener("click", () => {
    selectZone("all", true);
  });

  // SENSORSTATUS FILTEREN

  $("sensor-status-filter").addEventListener(
    "change",
    render
  );

  // HANDMATIG VERNIEUWEN

  $("refresh-sensors").addEventListener(
    "click",
    refresh
  );
  $("refresh-sensors-top").addEventListener("click", refresh);
  $("refresh-sensors-detail").addEventListener("click", refresh);
  $("refresh-chart").addEventListener("click", refresh);

  // CHECKBOXEN EN BULKACTIES (frontend-demo; optioneel in oudere HTML)
  const selectAll = $("select-all-sensors");
  if (selectAll) {
    selectAll.addEventListener("change", event => selectFilteredSensors(event.target.checked));
    $("sensors-select-filtered")?.addEventListener("click", () => selectFilteredSensors(true));
    $("sensors-clear")?.addEventListener("click", () => {
      sensorSelection.clear();
      render();
    });

    const moveZone = $("sensors-move-zone");
    if (moveZone) {
      moveZone.replaceChildren(
        new Option("Verplaats naar zone…", ""),
        ...Object.keys(store.zones).map(zone => new Option(`Zone ${zone}`, zone))
      );
      moveZone.addEventListener("change", syncSensorSelection);
    }
    $("sensors-move")?.addEventListener("click", bulkMoveSensors);
    syncSensorSelection();
  }

  // KNOPPEN VOOR DE HISTORISCHE MEETWAARDEN

  setupChartControls();

  // Sluit het actiesmenu als de gebruiker buiten het menu klikt of scrollt.
  document.addEventListener("click", event => {
    if (
      openActionsMenu &&
      !openActionsMenu.contains(event.target) &&
      !openActionsTrigger?.contains(event.target)
    ) {
      closeActionsMenu();
    }
  });

  document.addEventListener("scroll", () => closeActionsMenu(), true);
  window.addEventListener("resize", () => closeActionsMenu());

  // Sensor detail- en wijzigformulier
  $("sensor-edit-zone").addEventListener("change", () => {
    updateEditZoneChoices($("sensor-edit-zone").value);
  });

  $("sensor-edit-form").addEventListener("submit", saveSensorDetails);

  // EERSTE WEERGAVE

  render();
  renderAlertDetail();

  // AUTOMATISCH VERNIEUWEN

  const interval =
    store.refreshInterval === "manual"
      ? 0
      : Number(store.refreshInterval) * 1000;

  if (interval > 0 && Number.isFinite(interval)) {
    window.setInterval(() => refresh(true), interval);
  }
});