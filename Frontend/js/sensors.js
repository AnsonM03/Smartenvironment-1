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
// Alleen de isometrische weergave is zichtbaar. X/Y blijven de
// opgeslagen posities waarmee sensoren op de illustratie worden geplaatst.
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
    halo.setAttribute("cx", "0"); halo.setAttribute("cy", "-46");
    halo.setAttribute("r", "24"); halo.setAttribute("class", "iso-pin-halo");
    halo.setAttribute("fill", "#ffffff"); halo.setAttribute("fill-opacity", ".52");

    const body = document.createElementNS(SVG_NS, "circle");
    body.setAttribute("cy", "-46"); body.setAttribute("r", "15");
    body.setAttribute("fill", colorForState[state]);
    body.setAttribute("stroke", "#fff"); body.setAttribute("stroke-width", "5");
    body.setAttribute("class", "iso-pin-dot");
    if (state === "offline") body.setAttribute("stroke-dasharray", "3 3");

    const labelBg = document.createElementNS(SVG_NS, "rect");
    labelBg.setAttribute("x", "-55"); labelBg.setAttribute("y", "-93");
    labelBg.setAttribute("rx", "8"); labelBg.setAttribute("width", "110"); labelBg.setAttribute("height", "30");
    labelBg.setAttribute("fill", "#233f37"); labelBg.setAttribute("class", "iso-pin-label");

    const label = document.createElementNS(SVG_NS, "text");
    label.setAttribute("x", "0"); label.setAttribute("y", "-73");
    label.setAttribute("text-anchor", "middle"); label.setAttribute("class", "iso-pin-label");
    label.setAttribute("fill", "#fff"); label.setAttribute("font-size", "14");
    label.setAttribute("font-weight", "700");
    label.textContent = sensor.displayName || sensor.id;

    const title = document.createElementNS(SVG_NS, "title");
    title.textContent = `${sensor.displayName || sensor.id} – ${STATUS[state][0]}`;
    group.append(title, stem, halo, body, labelBg, label);
    const activate = () => sensorMarkerDetails(sensor, group, detail);
    group.addEventListener("click", activate);
    group.addEventListener("mouseenter", activate);
    group.addEventListener("focus", activate);
    group.addEventListener("keydown", event => {
      if (event.key === "Enter" || event.key === " ") { event.preventDefault(); activate(); }
    });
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
  pins.replaceChildren();
  detail.replaceChildren();
  const prompt = document.createElement("span");
  prompt.className = "hint";
  prompt.textContent = "Selecteer een sensor op de kas.";
  detail.append(prompt);
  $("map-zone-label").textContent = zone === "all" ? "" : `Zone ${zone}`;
  if (zone === "all") return;
  if (showIsometricScene(zone)) renderIsometricMarkers(zone, detail);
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
    button.dataset.zone = zone;
    button.setAttribute("aria-controls", "zone-data-section");
    button.setAttribute("aria-pressed", "false");
    button.setAttribute(
      "aria-label",
      `Bekijk sensordata van Zone ${zone}`
    );

    const imageWrap = document.createElement("span");
    imageWrap.className = "zone-card-media";

    const image = document.createElement("img");
    image.className = "zone-card-image";
    const imagePath = zoneImagePath(zone);
    image.alt = `Isometrische kas van Zone ${zone}`;
    image.loading = "lazy";
    image.hidden = !imagePath;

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

    const body = document.createElement("span");
    body.className = "zone-card-body";

    const title = document.createElement("strong");
    title.className = "zone-card-title";
    title.textContent = `Zone ${zone}`;

    const subtitle = document.createElement("span");
    subtitle.className = "zone-card-subtitle";
    subtitle.textContent = info.crop
      ? `Gewas: ${info.crop}`
      : "Bekijk de sensordata";

    const arrow = document.createElement("span");
    arrow.className = "zone-card-arrow";
    arrow.textContent = "→";
    arrow.setAttribute("aria-hidden", "true");

    body.append(title, subtitle, arrow);
    button.append(imageWrap, body);

    button.addEventListener("click", () => {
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

  // Zonder geselecteerde zone is alleen
  // het overzicht met zonekaarten zichtbaar.

  // Toon óf de zonekaarten óf de gegevens van één zone, nooit allebei.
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

    // Verplaats de toetsenbordfocus naar de zichtbare weergave.
    const focusTarget = zone === "all"
      ? document.querySelector(".zone-card")
      : $("back-to-zones");
    focusTarget?.focus({ preventScroll: true });
  }
}

// ========================================
// US3.3 - ACTIEMENU PER SENSOR (drie puntjes)
// Het menu staat buiten de scrollbare tabel, zodat het niet wordt afgeknipt.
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
  if (canEditSensors(store.role)) choices.push({ label: "Wijzigen", editing: true });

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
  // position: fixed, so the .table-responsive scroll container won't clip it.
  const triggerRect = trigger.getBoundingClientRect();
  const width = menu.offsetWidth;
  const height = menu.offsetHeight;
  const left = Math.max(8, Math.min(triggerRect.right - width, window.innerWidth - width - 8));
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

// ========================================
// SENSORWAARDEN EN TABEL RENDEREN
// ========================================

function render() {
  closeActionsMenu();
  const zone = $("zone-filter").value;
  const status = $("sensor-status-filter").value;

  syncZoneDetails();

  Object.keys(TYPES).forEach(type => {
    const values = store.sensors.filter(sensor =>
      sensor.online &&
      sensor.type === type &&
      (zone === "all" || sensor.zone === zone)
    );

    const average =
      values.reduce((sum, sensor) => sum + sensor.value, 0) /
      (values.length || 1);

    $(`avg-${type}`).textContent = values.length
      ? `${fmt(average, TYPES[type].decimals)} ${TYPES[type].unit}`
      : "—";
  });
  renderSensorMap(zone);

  $("last-updated").textContent =
    store.lastUpdated.toLocaleString("nl-NL");

  const target = $("sensor-rows");
  target.replaceChildren();

  const filtered = store.sensors.filter(sensor =>
    (zone === "all" || sensor.zone === zone) &&
    (status === "all" || sensorState(sensor) === status)
  );

  $("sensor-empty").hidden = filtered.length > 0;

  filtered.forEach(sensor => {
    const state = sensorState(sensor);
    const row = document.createElement("tr");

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

    const statusCell = document.createElement("td");
    statusCell.append(tag(STATUS[state][0], state));

    const connection = document.createElement("td");
    connection.append(
      tag(
        sensor.online ? "Online" : "Offline",
        sensor.online ? "good" : "offline"
      )
    );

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
    moreButton.addEventListener("click", () => toggleSensorActions(moreButton, sensor.id));
    actions.append(moreButton);
    row.append(actions);
    target.append(row);
  });

  drawChart();
}

function renderAlertDetail() {
  const alertId = new URLSearchParams(location.search).get("alert");
  const panel = $("alert-detail-panel");
  if (!panel || !alertId) return;

  const alert = store.alerts.find(item => item.id === alertId);
  const sensor = alert ? store.sensors.find(item => item.id === alert.sensorId) : null;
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
  Object.keys(store.zones).forEach(zone => select.add(new Option(`Zone ${zone}`, zone)));
  if (store.zones[selectedZone]) select.value = selectedZone;
  const selected = store.zones[select.value];
  $("sensor-edit-greenhouse").value = selected?.greenhouse || "Kas onbekend";
}

function openSensorDetails(sensorId, editing) {
  const sensor = store.sensors.find(item => item.id === sensorId);
  if (!sensor) return notify("Sensor niet gevonden.");
  if (editing && !canEditSensors(store.role)) return notify("Je hebt geen rechten om sensoren te wijzigen.");
  editedSensorId = sensorId;
  $("sensor-detail-title").textContent = editing ? `Sensor ${sensor.id} wijzigen` : `Sensor ${sensor.id} inzien`;
  $("sensor-edit-id").value = sensor.id;
  $("sensor-edit-name").value = sensor.displayName || "";
  updateEditZoneChoices(sensor.zone);
  $("sensor-edit-x").value = Number.isFinite(Number(sensor.location?.x)) ? sensor.location.x : "";
  $("sensor-edit-y").value = Number.isFinite(Number(sensor.location?.y)) ? sensor.location.y : "";
  $("sensor-edit-type").textContent = TYPES[sensor.type]?.label || "Onbekend";
  $("sensor-edit-value").textContent = sensor.online && sensor.value !== null
    ? `${fmt(sensor.value, TYPES[sensor.type]?.decimals || 0)} ${TYPES[sensor.type]?.unit || ""}`
    : "Geen actuele meting";
  $("sensor-detail-error").textContent = "";
  $("sensor-detail-submit").hidden = !editing;
  $("sensor-detail-hint").textContent = editing
    ? "De wijzigingen worden alleen opgeslagen in deze browser (demo)."
    : "Dit zijn de opgeslagen gegevens van deze sensor.";
  $("sensor-edit-form").querySelectorAll("input, select").forEach(field => { field.disabled = !editing; });
  bootstrap.Modal.getOrCreateInstance($("sensor-detail-modal")).show();
}

function saveSensorDetails(event) {
  event.preventDefault();
  const result = updateSensorDetails(store, editedSensorId, {
    id: $("sensor-edit-id").value,
    displayName: $("sensor-edit-name").value,
    zone: $("sensor-edit-zone").value,
    location: { x: $("sensor-edit-x").value, y: $("sensor-edit-y").value }
  });
  if (!result.ok) {
    $("sensor-detail-error").textContent = result.error;
    return;
  }
  persist();
  bootstrap.Modal.getOrCreateInstance($("sensor-detail-modal")).hide();
  render();
  notify(`Sensor ${result.sensor.id} succesvol gewijzigd (demo).`);
}

// ========================================
// GRAFIEKKEUZE AANMAKEN
// ========================================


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

    controls.innerHTML = "";

    Object.keys(TYPES).forEach(metric => {
        const button = document.createElement("button");

        button.type = "button";
        button.className = "metric-button";
        button.dataset.metric = metric;
        button.textContent = metricLabels[metric] || metric;

        button.setAttribute(
            "aria-pressed",
            String(store.metric === metric)
        );

        if (store.metric === metric) {
            button.classList.add("active");
        }

        button.addEventListener("click", () => {
            store.metric = metric;

            controls.querySelectorAll(".metric-button").forEach(btn => {
                const selected = btn.dataset.metric === metric;

                btn.classList.toggle("active", selected);
                btn.setAttribute("aria-pressed", String(selected));
            });

            drawChart();
        });

        controls.appendChild(button);
    });
}


function syncMetricButtons() {
  document.querySelectorAll("[data-metric]").forEach(button => {
    button.classList.toggle(
      "active",
      button.dataset.metric === store.metric
    );
  });

  const select = $("chart-metric-select");

  if (select && Object.hasOwn(TYPES, store.metric)) {
    select.value = store.metric;
  }
}

// ========================================
// INTERACTIEVE HISTORISCHE GRAFIEK
// ========================================

function drawChart() {
  const selectedZone = $("zone-filter").value;
  const selectedMetric = store.metric;

  const wrap = document.querySelector(".chart-wrap");
  const tooltip = $("chart-tooltip");
  const detailElement = $("chart-detail");

  if (!wrap || !tooltip || !detailElement) return;
  if (!TYPES[selectedMetric]) return;

  wrap.replaceChildren();
  tooltip.setAttribute("aria-hidden", "true");
  tooltip.replaceChildren();
  tooltip.classList.remove("chart-tooltip-visible");

  const spec = TYPES[selectedMetric];

  const history =
    selectedZone === "all"
      ? store.history[selectedMetric]
      : store.historyByZone[selectedZone]?.[selectedMetric];

  const points = (history || []).slice(-24);

  const section = document.createElement("section");
  section.className = "zone-chart";

  const heading = document.createElement("div");
  heading.className = "zone-chart-heading";

  const title = document.createElement("h3");
  title.textContent =
    selectedZone === "all"
      ? `Gemiddelde ${spec.label.toLowerCase()}`
      : `${spec.label} — Zone ${selectedZone}`;

  const hint = document.createElement("span");
  hint.className = "hint";
  hint.textContent = "Laatste historische metingen";

  heading.append(title, hint);
  section.append(heading);
  wrap.append(section);

  if (!points.length) {
    const empty = document.createElement("p");
    empty.className = "chart-empty";
    empty.textContent = "Nog geen historische metingen beschikbaar.";
    section.append(empty);

    detailElement.textContent =
      "Er zijn nog geen historische metingen voor deze selectie.";
    return;
  }

  const card = document.createElement("article");
  card.className = "metric-chart";

  const metricTitle = document.createElement("div");
  metricTitle.className = "metric-chart-title";

  const metricName = document.createElement("strong");
  metricName.textContent = spec.label;

  const unit = document.createElement("span");
  unit.className = "hint";
  unit.textContent = spec.unit;

  metricTitle.append(metricName, unit);

  const svg = document.createElementNS(
    "http://www.w3.org/2000/svg",
    "svg"
  );

  const ns = "http://www.w3.org/2000/svg";
  const isMobile = window.matchMedia(
    "(max-width: 767.98px)"
  ).matches;

  const width = isMobile ? 520 : 900;
  const height = isMobile ? 290 : 340;

  svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
  svg.setAttribute("role", "img");
  svg.setAttribute(
    "aria-label",
    `Historische ${spec.label.toLowerCase()}metingen`
  );
  svg.classList.add("history-chart");

  card.append(metricTitle, svg);
  section.append(card);

  const css = getComputedStyle(document.body);

  const colors = {
    good: css.getPropertyValue("--good").trim() || "#397346",
    warning: css.getPropertyValue("--warning").trim() || "#a96a16",
    danger: css.getPropertyValue("--danger").trim() || "#b13f35"
  };

  const muted =
    css.getPropertyValue("--muted").trim() || "#aab4af";

  const edge =
    css.getPropertyValue("--edge").trim() || "#405047";

  const surface =
    css.getPropertyValue("--surface").trim() || "#202820";

  const limits =
    selectedZone === "all"
      ? [
          0,
          0,
          100,
          selectedMetric === "temperature"
            ? 33
            : selectedMetric === "humidity"
              ? 92
              : 1070
        ]
      : store.zones[selectedZone]?.limits?.[selectedMetric] ||
        [0, 0, 100, 110];

  const dangerHigh = limits[3];
  const values = points.map(point => Number(point.value));

  let min = Math.min(...values, dangerHigh);
  let max = Math.max(...values, dangerHigh);

  const spread =
    max - min || (selectedMetric === "pressure" ? 4 : 2);

  min -= spread * 0.18;
  max += spread * 0.18;

  const pad = isMobile
    ? { left: 68, right: 20, top: 45, bottom: 55 }
    : { left: 75, right: 28, top: 45, bottom: 50 };

  const px = index =>
    pad.left +
    index *
      (width - pad.left - pad.right) /
      Math.max(points.length - 1, 1);

  const py = value =>
    pad.top +
    ((max - value) / (max - min)) *
      (height - pad.top - pad.bottom);

  const node = (name, attrs = {}, text = "") => {
    const element = document.createElementNS(ns, name);

    Object.entries(attrs).forEach(([key, value]) => {
      element.setAttribute(key, String(value));
    });

    if (text !== "") element.textContent = text;

    svg.append(element);
    return element;
  };

  // HORIZONTALE RASTERLIJNEN

  for (let i = 0; i < 5; i++) {
    const value = max - (i * (max - min)) / 4;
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
        "font-size": isMobile ? 13 : 12,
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
      y: py(dangerHigh) - 10,
      fill: colors.danger,
      "font-size": isMobile ? 12 : 11,
      "text-anchor": "end"
    },
    `Bovengrens ${fmt(dangerHigh, spec.decimals)} ${spec.unit}`
  );

  // VLAK ONDER DE GRAFIEKLIJN

  node("polygon", {
    points:
      `${px(0)},${height - pad.bottom} ` +
      points
        .map((point, index) => `${px(index)},${py(point.value)}`)
        .join(" ") +
      ` ${px(points.length - 1)},${height - pad.bottom}`,
    fill: spec.color,
    "fill-opacity": 0.12
  });

  // STATUS VAN HISTORISCHE METING BEPALEN

  const getPointStatus = point => {
    const statusZone =
      selectedZone === "all"
        ? Object.keys(store.zones)[0]
        : selectedZone;

    if (!statusZone || !store.zones[statusZone]) {
      return "good";
    }

    return sensorState({
      online: true,
      value: point.value,
      updated: new Date().toISOString(),
      zone: statusZone,
      type: selectedMetric
    });
  };

  // LIJNSEGMENTEN

  points.slice(1).forEach((point, index) => {
    const previous = points[index];
    const state = getPointStatus(point);

    node("line", {
      x1: px(index),
      y1: py(previous.value),
      x2: px(index + 1),
      y2: py(point.value),
      stroke: colors[state] || colors.good,
      "stroke-width": 3,
      "stroke-linecap": "round"
    });
  });

  // TIJDLABELS OP DE HORIZONTALE AS

  const timeIndexes = [...new Set([
    0,
    Math.floor((points.length - 1) / 2),
    points.length - 1
  ])];

  timeIndexes.forEach(index => {
    const date = new Date(points[index].time);

    node(
      "text",
      {
        x: px(index),
        y: height - 16,
        fill: muted,
        "font-size": isMobile ? 13 : 12,
        "text-anchor":
          index === 0
            ? "start"
            : index === points.length - 1
              ? "end"
              : "middle"
      },
      date.toLocaleTimeString("nl-NL", {
        hour: "2-digit",
        minute: "2-digit"
      })
    );
  });

  // TOOLTIP VASTZETTEN OF LOSMAKEN

  let pinnedCircle = null;

  const hideTooltip = () => {
    tooltip.setAttribute("aria-hidden", "true");
    tooltip.classList.remove("chart-tooltip-visible");
  };

  const showTooltip = (point, circle, state) => {
    const date = new Date(point.time);

    const zoneLabel =
      selectedZone === "all"
        ? "Alle zones"
        : `Zone ${selectedZone}`;

    const dateLabel = date.toLocaleString("nl-NL", {
      weekday: "long",
      day: "2-digit",
      month: "long",
      year: "numeric"
    });

    const timeLabel = date.toLocaleTimeString("nl-NL", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit"
    });

    tooltip.replaceChildren();

    const tooltipTitle = document.createElement("strong");
    tooltipTitle.textContent = `${zoneLabel} · ${spec.label}`;

    const tooltipDate = document.createElement("span");
    tooltipDate.textContent = dateLabel;

    const tooltipTime = document.createElement("span");
    tooltipTime.className = "chart-tooltip-time";
    tooltipTime.textContent = `Tijdstip: ${timeLabel}`;

    const tooltipValue = document.createElement("span");
    tooltipValue.className = "chart-tooltip-value";
    tooltipValue.textContent =
      `${fmt(point.value, spec.decimals)} ${spec.unit}`;

    const tooltipStatus = document.createElement("span");
    tooltipStatus.className = "chart-tooltip-status";
    tooltipStatus.textContent = STATUS[state]?.[0] || "Onbekend";

    tooltip.append(
      tooltipTitle,
      tooltipDate,
      tooltipTime,
      tooltipValue,
      tooltipStatus
    );

    tooltip.setAttribute("aria-hidden", "false");
    tooltip.classList.add("chart-tooltip-visible");

    detailElement.textContent =
      `${zoneLabel} | ${dateLabel} ${timeLabel} | ` +
      `${spec.label}: ${fmt(point.value, spec.decimals)} ${spec.unit} | ` +
      `${STATUS[state]?.[0] || "Onbekend"}`;

    const anchor = circle.getBoundingClientRect();
    const tip = tooltip.getBoundingClientRect();
    const gap = 10;

    let left = anchor.left + anchor.width / 2 - tip.width / 2;
    left = Math.max(
      8,
      Math.min(window.innerWidth - tip.width - 8, left)
    );

    const canPlaceAbove = anchor.top - tip.height - gap >= 8;

    let top = canPlaceAbove
      ? anchor.top - tip.height - gap
      : anchor.bottom + gap;

    top = Math.max(
      8,
      Math.min(window.innerHeight - tip.height - 8, top)
    );

    tooltip.style.left = `${left}px`;
    tooltip.style.top = `${top}px`;
  };

  // MEETPUNTEN MET HOVER-, KLIK- EN TOETSENBORDBEDIENING

  points.forEach((point, index) => {
    const state = getPointStatus(point);

    const circle = node("circle", {
      cx: px(index),
      cy: py(point.value),
      r: 5,
      fill: colors[state] || colors.good,
      stroke: surface,
      "stroke-width": 2,
      tabindex: 0,
      role: "button",
      "aria-label":
        `${spec.label}: ${fmt(point.value, spec.decimals)} ${spec.unit}, ` +
        `${new Date(point.time).toLocaleString("nl-NL")}, ` +
        `${STATUS[state]?.[0] || "Onbekend"}`,
      class: "chart-point"
    });

    // Groter raakvlak zodat de punten makkelijker te raken zijn
    const hitArea = node("circle", {
      cx: px(index),
      cy: py(point.value),
      r: 13,
      fill: "transparent",
      "pointer-events": "all",
      tabindex: -1,
      class: "chart-point-hitarea"
    });

    const activate = () => {
      showTooltip(point, circle, state);
    };

    circle.addEventListener("mouseenter", () => {
      if (!pinnedCircle) activate();
    });

    circle.addEventListener("mouseleave", () => {
      if (!pinnedCircle) hideTooltip();
    });

    hitArea.addEventListener("mouseenter", () => {
      if (!pinnedCircle) activate();
    });

    hitArea.addEventListener("mouseleave", () => {
      if (!pinnedCircle) hideTooltip();
    });

    circle.addEventListener("focus", activate);

    circle.addEventListener("blur", () => {
      if (!pinnedCircle) hideTooltip();
    });

    const togglePin = event => {
      event.stopPropagation();

      if (pinnedCircle === circle) {
        pinnedCircle = null;
        hideTooltip();
      } else {
        pinnedCircle = circle;
        activate();
      }
    };

    circle.addEventListener("click", togglePin);
    hitArea.addEventListener("click", togglePin);

    circle.addEventListener("keydown", event => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        togglePin(event);
      }

      if (event.key === "Escape") {
        pinnedCircle = null;
        hideTooltip();
      }
    });

    hitArea.addEventListener("keydown", event => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        togglePin(event);
      }
    });
  });

  detailElement.textContent =
    `Historische metingen | ${
      selectedZone === "all" ? "alle zones" : `Zone ${selectedZone}`
    } | ${points.length} meetpunten`;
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
        ? 0.9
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
          sensor.value + (Math.random() - 0.5) * delta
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
        values.reduce((a, b) => a + b, 0) / values.length;

      store.history[type].push({
        time: now.toISOString(),
        value: Number(
          average.toFixed(TYPES[type].decimals)
        )
      });

      store.history[type] = store.history[type].slice(-48);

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

  fillZoneFilter();
  renderZoneCards();
  setupChartControls();

  const params = new URLSearchParams(location.search);

  if (params.has("status")) {
    $("sensor-status-filter").value =
      params.get("status");
  }
  if (params.has("zone") && Object.hasOwn(store.zones, params.get("zone"))) {
    selectZone(params.get("zone"));
  }

  $("zone-filter").addEventListener("change", () => {
    selectZone($("zone-filter").value);
  });

  $("back-to-zones").addEventListener("click", () => {
    selectZone("all", true);
  });

  $("sensor-status-filter").addEventListener(
    "change",
    render
  );

  $("refresh-sensors").addEventListener(
    "click",
    refresh
  );

  // Eventuele bestaande metric-knoppen blijven ondersteund
  document.querySelectorAll("[data-metric]").forEach(button => {
    button.addEventListener("click", () => {
      if (!Object.hasOwn(TYPES, button.dataset.metric)) return;

      store.metric = button.dataset.metric;
      syncMetricButtons();
      drawChart();
    })
  );

  // Sluit het actiesmenu als de gebruiker buiten het menu klikt of scrollt.
  document.addEventListener("click", event => {
    if (openActionsMenu && !openActionsMenu.contains(event.target) &&
        !openActionsTrigger?.contains(event.target)) closeActionsMenu();
  });
  document.addEventListener("scroll", () => closeActionsMenu(), true);
  window.addEventListener("resize", () => closeActionsMenu());

  // Sensor detail- en wijzigformulier
  $("sensor-edit-zone").addEventListener("change", () => updateEditZoneChoices($("sensor-edit-zone").value));
  $("sensor-edit-form").addEventListener("submit", saveSensorDetails);

  // EERSTE WEERGAVE

  render();
  renderAlertDetail();

  const interval =
    store.refreshInterval === "manual"
      ? 0
      : Number(store.refreshInterval) * 1000;

  if (interval > 0 && Number.isFinite(interval)) {
    window.setInterval(() => refresh(true), interval);
  }
});