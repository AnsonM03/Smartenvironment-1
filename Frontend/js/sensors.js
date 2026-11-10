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
// AFBEELDINGSPAD PER ZONE
// ========================================

function zoneImagePath(zone) {
  const slug = zone
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

  return `img/zone-${slug}.png`;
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
    image.src = zoneImagePath(zone);
    image.alt = `Plattegrond van Zone ${zone}`;
    image.loading = "lazy";

    const missingImage = document.createElement("span");
    missingImage.className = "zone-card-placeholder";
    missingImage.textContent = "Nog geen plattegrond beschikbaar";
    missingImage.hidden = true;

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

  $("zone-data-section").hidden = zone === "all";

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
  }
}

// ========================================
// SENSORWAARDEN EN TABEL RENDEREN
// ========================================

function render() {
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
      td(`Zone ${sensor.zone}`),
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

    row.append(statusCell, connection, td(updated));
    target.append(row);
  });

  drawChart();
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
    });
  });

  render();

  const interval =
    store.refreshInterval === "manual"
      ? 0
      : Number(store.refreshInterval) * 1000;

  if (interval > 0 && Number.isFinite(interval)) {
    window.setInterval(() => refresh(true), interval);
  }
});