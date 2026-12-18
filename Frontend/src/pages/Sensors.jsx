import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { apiRequest } from "../api/client.js";
import useMeasurements from "../api/useMeasurements.js";
import { fetchLatestMeasurements } from "../api/measurements.js";
import { fetchAvailableMeasurementDays, fetchMeasurementHistory } from "../api/history.js";
import { Badge, PageIntro } from "../components/Common.jsx";
import AlertDetailContent from "../components/AlertDetailContent.jsx";
import AvailabilityCalendar from "../components/AvailabilityCalendar.jsx";
import DatabaseChart from "../components/DatabaseChart.jsx";
import { useApp } from "../context/AppContext.jsx";
import { useMeasurementAlerts } from "../context/MeasurementAlertsContext.jsx";
import { deviceMeasurementStatus, fmt, measurementStatus as getMeasurementStatus, TYPES } from "../lib/domain.js";
import { describeAlert } from "../lib/measurement-alerts.js";
import { getIsometricScene, projectSensorToIsometric } from "../lib/isometric.js";
import { resolveZoneScene } from "../lib/zone-scene.js";
import "../styles/alert-details.css";

const LIVE_STATUS = {
  good: { label: "Actueel", badge: "good" },
  warning: { label: "Waarschuwing", badge: "warning" },
  danger: { label: "Boven grenswaarde", badge: "danger" },
  stale: { label: "Verouderd", badge: "stale" },
  offline: { label: "Geen meting", badge: "offline" },
};

const STATUS_COLORS = {
  good: "var(--good)",
  warning: "var(--warning)",
  danger: "var(--danger)",
  stale: "var(--muted)",
  offline: "var(--muted)",
};

function formatMeasurementTime(timestampUtc) {
  if (!timestampUtc) return "Geen meettijd";
  return new Date(timestampUtc).toLocaleString("nl-NL", {
    timeZone: "Europe/Amsterdam",
    dateStyle: "short",
    timeStyle: "short",
  });
}

function formatDateKey(dateKey) {
  const date = new Date(`${dateKey}T12:00:00Z`);
  return date.toLocaleDateString("nl-NL", {
    timeZone: "UTC",
    dateStyle: "short"
  });
}

function sixMonthsBefore(date) {
  const targetMonth = new Date(
    date.getFullYear(),
    date.getMonth() - 6,
    1,
    date.getHours(),
    date.getMinutes(),
    date.getSeconds(),
    date.getMilliseconds()
  );
  const lastDay = new Date(
    targetMonth.getFullYear(),
    targetMonth.getMonth() + 1,
    0
  ).getDate();

  return new Date(
    targetMonth.getFullYear(),
    targetMonth.getMonth(),
    Math.min(date.getDate(), lastDay),
    date.getHours(),
    date.getMinutes(),
    date.getSeconds(),
    date.getMilliseconds()
  );
}

function hasMeasurement(value) {
  return typeof value === "number" && Number.isFinite(value);
}

function toDateTimeLocal(dateValue) {
  const date = new Date(dateValue);
  if (Number.isNaN(date.getTime())) return "";
  const offsetMs = date.getTimezoneOffset() * 60000;
  return new Date(date.getTime() - offsetMs).toISOString().slice(0, 16);
}

function hasSensorPosition(device) {
  return device.positionX != null
    && device.positionY != null
    && Number.isFinite(Number(device.positionX))
    && Number.isFinite(Number(device.positionY));
}

export default function Sensors() {
  const [searchParams] = useSearchParams();
  const requestedDevice = searchParams.get("device");
  const requestedMetric = searchParams.get("metric");
  const linkedAlertId = searchParams.get("melding");
  const requestKey = requestedDevice
    ? JSON.stringify([requestedDevice, requestedMetric]) : null;
  const [appliedRequest, setAppliedRequest] = useState(null);
  const { data: layoutData, setData: setLayoutData, notify } = useApp();
  const [period, setPeriod] = useState("loaded");
  const {
    alerts: measurementAlerts,
    loading: alertsLoading,
    error: alertsError,
    update: updateAlert,
  } = useMeasurementAlerts();
  const [alertActionError, setAlertActionError] = useState("");
  const data = layoutData;
  const {
    devices,
    zones,
    deviceId,
    setDeviceId,
    rows,
    loading: historyLoading,
    error: historyError,
    refresh: refreshHistory,
  } = useMeasurements({ includeHistory: period !== "custom" });

  const [selectedZoneId, setSelectedZoneId] = useState(null);
  const [measurementStatus, setMeasurementStatus] = useState("all");
  const [metric, setMetric] = useState("temperature");
  const [latestMeasurements, setLatestMeasurements] = useState([]);
  const [latestLoading, setLatestLoading] = useState(true);
  const [latestError, setLatestError] = useState("");
  const [latestFetchedAt, setLatestFetchedAt] = useState(null);
  const [latestReload, setLatestReload] = useState(0);
  const [previousPeriod, setPreviousPeriod] = useState("loaded");
  const [customStart, setCustomStart] = useState("");
  const [customEnd, setCustomEnd] = useState("");
  const [appliedRange, setAppliedRange] = useState(null);
  const [customHistoryRows, setCustomHistoryRows] = useState([]);
  const [customHistoryLoading, setCustomHistoryLoading] = useState(false);
  const [customHistoryError, setCustomHistoryError] = useState("");
  const [customHistoryReload, setCustomHistoryReload] = useState(0);
  const [availableDays, setAvailableDays] = useState([]);
  const [availableDaysLoading, setAvailableDaysLoading] = useState(false);
  const [availableDaysError, setAvailableDaysError] = useState("");
  const [availableDaysReload, setAvailableDaysReload] = useState(0);
  const [activeDateField, setActiveDateField] = useState("start");
  const [periodModalOpen, setPeriodModalOpen] = useState(false);
  const [periodError, setPeriodError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    setLatestLoading(true);
    setLatestError("");

    fetchLatestMeasurements({ signal: controller.signal })
      .then(measurements => {
        if (controller.signal.aborted) return;
        setLatestMeasurements(measurements);
        setLatestFetchedAt(new Date());
      })
      .catch(error => {
        if (!controller.signal.aborted) {
          setLatestError(error.message);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLatestLoading(false);
      });

    return () => controller.abort();
  }, [latestReload]);

  useEffect(() => {
    if (period !== "custom" || !deviceId) {
      setAvailableDays([]);
      setAvailableDaysError("");
      setAvailableDaysLoading(false);
      return;
    }

    const controller = new AbortController();
    setAvailableDays([]);
    setAvailableDaysLoading(true);
    setAvailableDaysError("");

    fetchAvailableMeasurementDays(deviceId, metric, { signal: controller.signal })
      .then(days => {
        if (!controller.signal.aborted) setAvailableDays(days);
      })
      .catch(error => {
        if (!controller.signal.aborted) setAvailableDaysError(error.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setAvailableDaysLoading(false);
      });

    return () => controller.abort();
  }, [period, deviceId, metric, availableDaysReload]);

  useEffect(() => {
    if (period !== "custom" || !deviceId || !appliedRange) {
      setCustomHistoryRows([]);
      setCustomHistoryError("");
      setCustomHistoryLoading(false);
      return;
    }

    const controller = new AbortController();
    setCustomHistoryRows([]);
    setCustomHistoryLoading(true);
    setCustomHistoryError("");

    fetchMeasurementHistory(deviceId, appliedRange, { signal: controller.signal })
      .then(measurements => {
        if (!controller.signal.aborted) setCustomHistoryRows(measurements);
      })
      .catch(error => {
        if (!controller.signal.aborted) setCustomHistoryError(error.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setCustomHistoryLoading(false);
      });

    return () => controller.abort();
  }, [period, deviceId, appliedRange, customHistoryReload]);

  const selectedZone = zones.find(
    zone => String(zone.id) === selectedZoneId
  );
  const withoutZone = selectedZoneId === "unassigned";
  const zoneSelected = Boolean(selectedZone) || withoutZone;
  const zoneLabel = withoutZone
    ? "Niet toegewezen"
    : selectedZone?.name ?? "";

  const configuredZones = [...zones].sort((a, b) =>
    a.name.localeCompare(b.name, "nl")
  );
  const unassignedCount = devices.filter(
    device => device.zoneId == null
  ).length;
  const positionedDeviceCount = devices.filter(device =>
    device.zoneId === selectedZone?.id
    && hasSensorPosition(device)
  ).length;

  const zoneDevices = useMemo(() => devices.filter(device =>
    withoutZone
      ? device.zoneId == null
      : selectedZone && device.zoneId === selectedZone.id
  ), [devices, selectedZone, withoutZone]);

  useEffect(() => {
    if (!requestKey || appliedRequest === requestKey) return;
    const requested = devices.find(device => device.id === requestedDevice);
    if (!requested) return;
    setSelectedZoneId(requested.zoneId == null ? "unassigned" : String(requested.zoneId));
    setDeviceId(requested.id);
    if (Object.hasOwn(TYPES, requestedMetric)) setMetric(requestedMetric);
    setAppliedRequest(requestKey);
  }, [requestKey, requestedDevice, requestedMetric, appliedRequest, devices, setDeviceId]);

  const zoneDeviceIds = useMemo(
    () => new Set(zoneDevices.map(device => device.id)),
    [zoneDevices]
  );

  const zoneMeasurements = latestMeasurements.filter(
    row => zoneDeviceIds.has(row.deviceId)
  );
  const localZone = data.zones[zoneLabel];
  const statusForReading = row => getMeasurementStatus(row, localZone);
  const visibleMeasurements = zoneMeasurements.filter(
    row => measurementStatus === "all" || statusForReading(row) === measurementStatus
  );

  // De dropdown en grafiek gebruiken altijd hetzelfde meetpunt.
  useEffect(() => {
    if (!zoneSelected || (requestKey && appliedRequest !== requestKey)) return;
    if (!zoneDevices.some(device => device.id === deviceId)) {
      setDeviceId(zoneDevices[0]?.id ?? "");
    }
  }, [zoneSelected, zoneDevices, deviceId, setDeviceId, requestKey, appliedRequest]);

  const selectedDevice = zoneDevices.find(
    device => device.id === deviceId
  );
  const linkedAlert = measurementAlerts.find(alert => alert.id === linkedAlertId);
  const linkedAlertLimits = linkedAlert
    ? data.zones[linkedAlert.zoneName]?.limits?.[linkedAlert.measurementType]
    : null;
  const linkedAlertGreenhouse = linkedAlert
    ? data.zones[linkedAlert.zoneName]?.greenhouse || linkedAlert.greenhouseName || ""
    : "";
  const linkedAlertExplanation = linkedAlert ? describeAlert(linkedAlert) : null;
  const validRows = useMemo(
    () => selectedDevice ? (period === "custom" ? customHistoryRows : rows) : [],
    [selectedDevice, period, customHistoryRows, rows]
  );
  const visibleRows = [...validRows]
    .filter(row =>
      period === "loaded" || period === "custom"
      || Date.parse(row.timestampUtc) >=
      Date.now() - Number(period) * 60 * 60 * 1000
    )
    .sort((a, b) =>
      Date.parse(a.timestampUtc) - Date.parse(b.timestampUtc)
    );

  // Toon bij de standaardperiode alleen de laatste 50 metingen.
  if (period === "loaded") {
    visibleRows.splice(0, Math.max(0, visibleRows.length - 50));
  }

  const periodLabel = period === "loaded"
    ? "Laatste 50 opgeslagen metingen"
    : `Laatste ${period} uur`;

  const openCustomPeriodModal = useCallback(() => {
    setPeriodError("");
    setActiveDateField("start");
    if (appliedRange) {
      setCustomStart(toDateTimeLocal(appliedRange.start));
      setCustomEnd(toDateTimeLocal(appliedRange.end));
    } else {
      const now = new Date();
      const defaultStart = Math.max(
        sixMonthsBefore(now).getTime(),
        now.getTime() - 30 * 24 * 60 * 60 * 1000
      );
      setCustomStart(toDateTimeLocal(defaultStart));
      setCustomEnd(toDateTimeLocal(now));
    }
    setPeriodModalOpen(true);
  }, [appliedRange]);

  function selectCalendarDate(dateKey) {
    const currentValue = activeDateField === "start" ? customStart : customEnd;
    const time = currentValue.includes("T") ? currentValue.slice(11, 16) : "00:00";
    const nextValue = `${dateKey}T${time}`;
    if (activeDateField === "start") {
      setCustomStart(nextValue);
    } else {
      setCustomEnd(nextValue);
    }
    setPeriodError("");
  }

  function closeCustomPeriodModal() {
    setPeriodModalOpen(false);
    setPeriodError("");
    if (period === "custom" && !appliedRange) {
      setPeriod(previousPeriod);
    }
  }

  function applyCustomPeriod(event) {
    event.preventDefault();
    setPeriodError("");

    if (!customStart || !customEnd) {
      setPeriodError("Vul zowel een begin- als einddatum en -tijd in.");
      return;
    }

    const startMs = Date.parse(customStart);
    const endMs = Date.parse(customEnd);
    const nowMs = Date.now();
    const earliestAllowedMs = Math.floor(
      sixMonthsBefore(new Date(nowMs)).getTime() / 60000
    ) * 60000;

    if (Number.isNaN(startMs) || Number.isNaN(endMs)) {
      setPeriodError("Ongeldige datum of tijd ingevoerd.");
      return;
    }

    if (endMs <= startMs) {
      setPeriodError("De eindperiode moet na de beginperiode liggen.");
      return;
    }

    if (startMs > nowMs || endMs > nowMs) {
      setPeriodError("Een periode in de toekomst is niet toegestaan.");
      return;
    }

    if (startMs < earliestAllowedMs) {
      setPeriodError("De beginperiode mag maximaal 6 maanden terug liggen.");
      return;
    }

    if (availableDaysLoading) {
      setPeriodError("De beschikbare meetdagen worden nog geladen.");
      return;
    }
    if (availableDaysError) {
      setPeriodError("Laad eerst de beschikbare meetdagen opnieuw voordat je deze periode toepast.");
      return;
    }
    if (!availableDays.length) {
      setPeriodError("Er zijn geen opgeslagen metingen voor dit meetpunt in de afgelopen zes maanden.");
      return;
    }

    const startDate = customStart.slice(0, 10);
    const endDate = customEnd.slice(0, 10);
    const hasMeasurementsInRange = availableDays.some(
      date => date >= startDate && date <= endDate
    );
    if (!hasMeasurementsInRange) {
      setPeriodError(
        `Er zijn geen opgeslagen metingen tussen ${formatDateKey(startDate)} en ${formatDateKey(endDate)}.`
      );
      return;
    }

    setAppliedRange({ start: startMs, end: endMs });
    setPeriod("custom");
    setPeriodModalOpen(false);
  }

  useEffect(() => {
    if (period !== "custom") {
      setPreviousPeriod(period);
    }
  }, [period]);

  useEffect(() => {
    if (!zoneSelected) return;
    const section = document.querySelector('section[aria-labelledby="history-title"]');
    if (!section) return;

    const updatePeriodPosition = () => {
      const hints = section.querySelectorAll("p.hint");
      const sourceHint = hints[0];
      const chartBox = sourceHint?.nextElementSibling;
      if (chartBox && chartBox.tagName !== "P") {
        section.style.setProperty("--history-period-top", `${chartBox.offsetTop + 14}px`);
      } else if (sourceHint) {
        section.style.setProperty(
          "--history-period-top",
          `${sourceHint.offsetTop + sourceHint.offsetHeight + 12}px`
        );
      }
    };

    updatePeriodPosition();
    window.addEventListener("resize", updatePeriodPosition);

    const summary = section.querySelector("div.d-flex + .history-metric-buttons + p, div.d-flex + p");
    if (summary && period === "custom") {
      const customText = appliedRange
        ? `${formatMeasurementTime(appliedRange.start)} – ${formatMeasurementTime(appliedRange.end)}`
        : "Aangepaste periode";
      summary.childNodes.forEach(node => {
        if (node.nodeType === Node.TEXT_NODE && node.textContent.includes("Laatste custom uur")) {
          node.textContent = node.textContent.replace("Laatste custom uur", customText);
        }
      });
    }

    return () => window.removeEventListener("resize", updatePeriodPosition);
  }, [
    zoneSelected,
    period,
    appliedRange,
    metric,
    selectedDevice,
    visibleRows.length,
    historyLoading,
    historyError,
    customHistoryLoading,
    customHistoryError,
    availableDays.length
  ]);

  function sceneForZone(zone) {
    return resolveZoneScene(
      zone,
      layoutData.zones,
      {},
      latestMeasurements
    );
  }

  const scene = sceneForZone(selectedZone);

  async function saveMapIllustration(illustration) {
    const chosenScene = getIsometricScene({ greenhouse: illustration });
    if (!selectedZone || !chosenScene) return;
    const zone = data.zones[selectedZone.name];
    if (!zone) return notify("De zone-instellingen zijn nog niet uit de database geladen.");

    try {
      const savedZone = await apiRequest(`/metingen/zones/${encodeURIComponent(selectedZone.name)}`, {
        method: "PUT",
        body: {
          greenhouseName: illustration,
          cropName: zone.crop,
          mapImage: chosenScene.image,
          limits: zone.limits,
        },
      });
      setLayoutData(previous => ({
        ...previous,
        zones: {
          ...previous.zones,
          [selectedZone.name]: {
            id: savedZone.id,
            name: savedZone.name,
            greenhouse: savedZone.greenhouseName || "",
            crop: savedZone.cropName || "",
            mapImage: savedZone.mapImage || "",
            limits: savedZone.limits || {},
          },
        },
      }));
      notify(`Kasplattegrond van Zone ${selectedZone.name} opgeslagen voor alle gebruikers.`);
    } catch (error) {
      notify(`Kasplattegrond kon niet worden opgeslagen: ${error.message}`);
    }
  }
  function selectZone(id) {
    setSelectedZoneId(id);
    setMeasurementStatus("all");
  }

  function refresh() {
    refreshHistory();
    setLatestReload(value => value + 1);
  }

  function resolveLinkedAlert() {
    if (!linkedAlert) return;
    setAlertActionError("");
    try {
      updateAlert([linkedAlert.id], "resolved");
    } catch {
      setAlertActionError("De waarschuwing kon niet worden afgehandeld. Controleer de browseropslag.");
    }
  }

  useEffect(() => {
    if (linkedAlertId) {
      document.getElementById("linked-alert-details")?.scrollIntoView({ block: "start" });
    }
  }, [linkedAlertId]);

  return (
    <main className="container container-main page">
      <PageIntro
        title="Sensordata"
        backLabel={zoneSelected ? "Terug naar zones" : "Dashboard"}
        onBack={zoneSelected ? () => setSelectedZoneId(null) : undefined}
      />
      {linkedAlertId && (
        <section className="panel mb-4 sensor-linked-alert" id="linked-alert-details"
          aria-labelledby="linked-alert-title">
          <h2 id="linked-alert-title">Bijbehorende waarschuwing</h2>
          {alertsLoading && <p role="status">Waarschuwing laden…</p>}
          {alertsError && <p className="alert alert-danger" role="alert">
            Waarschuwing ophalen mislukt: {alertsError}
          </p>}
          {!alertsLoading && !alertsError && !linkedAlert && (
            <p role="status">Deze waarschuwing staat niet meer in de laatste databasegegevens.</p>
          )}
          {linkedAlert && (
            <>
              <AlertDetailContent
                alert={linkedAlert}
                explanation={linkedAlertExplanation}
                limits={linkedAlertLimits}
                greenhouseType={linkedAlertGreenhouse}
                metricLabel={TYPES[linkedAlert.measurementType]?.label || linkedAlert.measurementType}
                timeLabel={formatMeasurementTime}
                stateLabel={linkedAlert.state === "resolved"
                  ? "Afgehandeld"
                  : linkedAlert.state === "working" ? "In behandeling" : "Open"}
              />
              {alertActionError && <p className="alert alert-danger mt-3" role="alert">
                {alertActionError}
              </p>}
            </>
          )}
          <div className="sensor-linked-alert-actions">
            <Link className="btn btn-choice"
              to={`/alerts?melding=${encodeURIComponent(linkedAlertId)}`}>
              Terug naar waarschuwing
            </Link>
            {linkedAlert && linkedAlert.state !== "resolved" && (
              <button className="btn btn-green" type="button" onClick={resolveLinkedAlert}>
                Afhandelen
              </button>
            )}
          </div>
        </section>
      )}
      {requestedDevice && !historyLoading && !historyError
        && !devices.some(device => device.id === requestedDevice) && (
          <p role="alert">Het gekoppelde meetpunt is niet meer beschikbaar in de database.</p>
        )}


      {!zoneSelected ? (
        <section className="panel" aria-labelledby="zone-selection-title">
          <div className="d-flex flex-wrap justify-content-between gap-3 mb-3">
            <div>
              <h2 id="zone-selection-title">Kies een zone</h2>
              <p className="hint mb-0">
                Bekijk meetpunten, actuele waarden en opgeslagen historie uit Azure SQL.
              </p>
            </div>
            <button className="btn btn-green" type="button"
              disabled={historyLoading || latestLoading} onClick={refresh}>
              Vernieuwen
            </button>
          </div>

          {historyLoading && <p role="status">Meetpunten en zones laden…</p>}
          {historyError && <p className="alert alert-danger" role="alert">{historyError}</p>}
          {latestError && <p className="alert alert-danger" role="alert">{latestError}</p>}

          {!historyLoading && !historyError && !zones.length && !devices.length && (
            <p role="status">Er zijn nog geen zones of meetpunten opgeslagen.</p>
          )}

          <div className="row g-3">
            {configuredZones.map(zone => (
              <div className="col-sm-6 col-lg-4" key={zone.id}>
                <button className="btn btn-choice w-100 text-start p-3"
                  type="button" onClick={() => selectZone(String(zone.id))}>
                  {sceneForZone(zone) && (
                    <img
                      className="zone-greenhouse-preview"
                      src={sceneForZone(zone).image}
                      alt={`Kasillustratie van Zone ${zone.name}`}
                    />
                  )}
                  <strong className="d-block mt-2">Zone {zone.name}</strong>
                  <span className="d-block hint">
                    {devices.filter(device => device.zoneId === zone.id).length} meetpunten
                  </span>
                </button>
              </div>
            ))}
            {unassignedCount > 0 && (
              <div className="col-sm-6 col-lg-4">
                <button className="btn btn-choice w-100 text-start p-3"
                  type="button" onClick={() => selectZone("unassigned")}>
                  <strong className="d-block">Niet toegewezen</strong>
                  <span className="d-block hint">{unassignedCount} meetpunten zonder zone</span>
                </button>
              </div>
            )}
          </div>
        </section>
      ) : (
        <>
          <div className="d-flex flex-wrap justify-content-between gap-3 mb-3">
            <h2>{withoutZone ? zoneLabel : `Zone ${zoneLabel}`}</h2>
          </div>

          {!withoutZone && (
            <section className="panel mb-4" aria-labelledby="map-title">
              <h2 id="map-title">Kasplattegrond</h2>
              <label className="mb-3" htmlFor="map-illustration">
                Kasillustratie
                <select
                  id="map-illustration"
                  className="form-select w-auto"
                  value={scene?.name ?? ""}
                  onChange={event => saveMapIllustration(event.target.value)}
                >
                  <option value="" disabled>Kies een illustratie</option>
                  <option value="Glazen kas">Glazen kas</option>
                  <option value="Foliekas">Foliekas</option>
                </select>
              </label>
              {scene ? (
                <>
                  <div className="sensor-iso-view mb-3" role="region"
                    aria-label={`Kasillustratie met sensoren voor Zone ${zoneLabel}`}>
                    <svg viewBox="0 0 1000 760" role="img"
                      aria-label={`${scene.name} met statusbolletjes voor Zone ${zoneLabel}`}>
                      <image href={scene.image} width="1000" height="760" />
                      {zoneDevices.map((device, index) => {
                        if (!hasSensorPosition(device)) return null;
                        const x = Number(device.positionX);
                        const y = Number(device.positionY);
                        const position = projectSensorToIsometric({ x, y }, scene);
                        const readings = zoneMeasurements.filter(row => row.deviceId === device.id);
                        const state = deviceMeasurementStatus(readings, localZone);
                        return (
                          <g key={device.id} className="api-sensor-pin">
                            <title>{`${device.name} · ${LIVE_STATUS[state].label}`}</title>
                            <circle cx={position.x} cy={position.y} r="18"
                              fill={STATUS_COLORS[state]} stroke="white" strokeWidth="5" />
                            <text x={position.x} y={position.y + 5} textAnchor="middle"
                              fill="white" fontSize="13" fontWeight="700">{index + 1}</text>
                          </g>
                        );
                      })}
                    </svg>
                  </div>
                  <div className="sensor-map-legend" aria-label="Legenda sensorstatus">
                    <span><i className="legend-dot legend-danger" /> Boven grenswaarde</span>
                    <span><i className="legend-dot legend-warning" /> Waarschuwing</span>
                    <span><i className="legend-dot legend-stale" /> Verouderd</span>
                    <span><i className="legend-dot legend-good" /> Actueel / werkend</span>
                    <span><i className="legend-dot legend-offline" /> Geen meting</span>
                  </div>
                </>
              ) : (
                <p className="sensor-iso-placeholder" role="status">
                  Voor deze zone is nog geen kasillustratie ingesteld.
                </p>
              )}
              <p className="hint">
                De illustratie is een schematische weergave.{" "}
                {zoneDevices.some(device => !Object.hasOwn(device, "positionX") || !Object.hasOwn(device, "positionY"))
                  ? "De backend geeft geen sensorposities terug. Werk de backend bij en voer de database-migratie uit."
                  : `${positionedDeviceCount} van ${zoneDevices.length} meetpunten staan op de kaart.${positionedDeviceCount < zoneDevices.length ? " Koppel de overige meetpunten via Instellingen." : ""}`}
              </p>
            </section>
          )}

          <section className="panel mb-4" aria-labelledby="latest-title">
            <div className="d-flex flex-wrap justify-content-between gap-3 mb-3">
              <div>
                <h2 id="latest-title">Laatste sensormetingen</h2>
                <p className="hint mb-0">
                  {latestFetchedAt
                    ? `Laatst opgehaald: ${formatMeasurementTime(latestFetchedAt)}`
                    : "Metingen uit de database."}
                </p>
              </div>
              <div className="d-flex flex-wrap gap-2 align-items-center">
                <label htmlFor="measurement-status">Meetstatus</label>
                <select id="measurement-status" className="form-select w-auto"
                  value={measurementStatus}
                  onChange={event => setMeasurementStatus(event.target.value)}>
                  <option value="all">Alle meetstatussen</option>
                  {Object.entries(LIVE_STATUS).map(([key, info]) =>
                    <option key={key} value={key}>{info.label}</option>
                  )}
                </select>
                <button className="btn btn-green" type="button"
                  disabled={latestLoading || historyLoading} onClick={refresh}>
                  Vernieuwen
                </button>
              </div>
            </div>

            {zoneMeasurements.some(row => !row.zoneName || !row.greenhouseName) && (
              <p role="status">
                Bij een of meer meetpunten ontbreekt de kas- of zonekoppeling.
              </p>
            )}
            {latestLoading && <p role="status">Metingen laden…</p>}
            {latestError && (
              <p className="alert alert-danger" role="alert">
                Metingen ophalen mislukt: {latestError}.
                {latestFetchedAt && " De getoonde tabel bevat eerder opgehaalde waarden."}
              </p>
            )}
            {!latestLoading && !latestError && !zoneDevices.length && (
              <p role="status">Er zijn nog geen meetpunten aan deze zone gekoppeld.</p>
            )}
            {!latestLoading && !latestError && zoneDevices.length > 0 && !zoneMeasurements.length && (
              <p role="status">Geen actuele meetgegevens voor deze meetpunten beschikbaar.</p>
            )}
            {!latestLoading && zoneMeasurements.length > 0 && !visibleMeasurements.length && (
              <p role="status">Geen metingen gevonden voor deze status.</p>
            )}

            {visibleMeasurements.length > 0 && (
              <div className="table-responsive">
                <table className="table align-middle mb-0">
                  <caption className="visually-hidden">Database-metingen voor {zoneLabel}</caption>
                  <thead>
                    <tr>
                      <th>Sensor</th><th>Meettype</th><th>Waarde</th>
                      <th>Eenheid</th><th>Kas</th><th>Zone</th>
                      <th>Meetmoment</th><th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibleMeasurements.map(row => {
                      const status = statusForReading(row);
                      const statusInfo = LIVE_STATUS[status] || LIVE_STATUS.offline;
                      const metricInfo = TYPES[row.measurementType];
                      return (
                        <tr key={`${row.deviceId}-${row.measurementType}`}>
                          <td>
                            <strong>{row.sensorName}</strong>
                            <span className="d-block hint">{row.deviceId}</span>
                          </td>
                          <td>{metricInfo?.label || row.measurementType}</td>
                          <td>
                            {hasMeasurement(row.value) ? (
                              <>
                                {fmt(row.value, metricInfo?.decimals ?? 1)}
                                {status === "stale" && (
                                  <span className="d-block hint">Verouderde meting</span>
                                )}
                              </>
                            ) : "Geen meetgegevens"}
                          </td>
                          <td>{row.unit}</td>
                          <td>{row.greenhouseName || "Niet toegewezen"}</td>
                          <td>{row.zoneName || "Niet toegewezen"}</td>
                          <td>{formatMeasurementTime(row.timestampUtc)}</td>
                          <td className="measurement-status-cell">
                            <span className={`measurement-status-dot measurement-status-dot-${status}`} aria-hidden="true" />
                            <Badge type={statusInfo.badge}>{statusInfo.label}</Badge>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="panel mb-4" aria-labelledby="history-title">
            <h2 id="history-title">Historisch zone-overzicht</h2>
            <div className="d-flex flex-wrap gap-3 align-items-end mb-3">
              <label htmlFor="history-device">
                Meetpunt
                <select id="history-device" className="form-select"
                  value={selectedDevice?.id || ""} disabled={!zoneDevices.length}
                  onChange={event => setDeviceId(event.target.value)}>
                  {!zoneDevices.length && <option value="">Geen meetpunten</option>}
                  {zoneDevices.map(device =>
                    <option key={device.id} value={device.id}>{device.name} · {device.id}</option>
                  )}
                </select>
              </label>
              <label htmlFor="history-metric">
                Meetwaarde
                <select id="history-metric" className="form-select" value={metric}
                  onChange={event => setMetric(event.target.value)}>
                  {Object.entries(TYPES).map(([key, info]) =>
                    <option key={key} value={key}>{info.label} ({info.unit})</option>
                  )}
                </select>
              </label>
              <label htmlFor="history-period">
                Periode
                <select id="history-period" className="form-select" value={period}
                  onChange={event => {
                    if (event.target.value === "custom") openCustomPeriodModal();
                    setPeriod(event.target.value);
                  }}>
                  <option value="loaded">Laatste 50 opgeslagen metingen</option>
                  <option value="24">Laatste 24 uur</option>
                  <option value="168">Laatste 7 dagen</option>
                  <option value="custom">Aangepast</option>
                </select>
              </label>
            </div>
            <div className="history-metric-buttons" role="group" aria-label="Meetwaarde">
              {Object.entries(TYPES).map(([key, info]) => (
                <button
                  key={key}
                  type="button"
                  className={`btn btn-choice history-metric-btn${metric === key ? " active" : ""}`}
                  aria-pressed={metric === key}
                  onClick={() => setMetric(key)}
                >
                  {info.label} ({info.unit})
                </button>
              ))}
              {period === "custom" && (
                <button
                  type="button"
                  className="btn btn-choice history-custom-edit-btn"
                  onClick={openCustomPeriodModal}
                >
                  Aangepaste periode wijzigen
                </button>
              )}
            </div>
            <p>{selectedDevice?.name || "Geen meetpunt geselecteerd"}
              {" · "}{zoneLabel}{" · "}{periodLabel}{" · "}{TYPES[metric].unit}</p>
            <p className="hint">
              {period === "custom"
                ? "Bron: databasehistorie; bij backendstart worden waar mogelijk ontbrekende metingen aangevuld via telemetry."
                : "Bron: Azure SQL. De periodekeuze filtert maximaal 50 opgehaalde metingen."}
            </p>
            {period === "custom"
              ? customHistoryLoading && <p role="status">Historische databasegegevens laden…</p>
              : historyLoading && <p role="status">Historie laden…</p>}
            {period === "custom"
              ? customHistoryError && (
                <>
                  <p className="alert alert-danger" role="alert">{customHistoryError}</p>
                  <button
                    type="button"
                    className="btn btn-choice mb-3"
                    onClick={() => setCustomHistoryReload(value => value + 1)}
                  >
                    Historische databasegegevens opnieuw laden
                  </button>
                </>
              )
              : historyError && <p className="alert alert-danger" role="alert">{historyError}</p>}
            {!(period === "custom" ? customHistoryLoading || customHistoryError : historyLoading || historyError)
              && !visibleRows.length && (
              <p role="status">Geen meetgegevens in deze periode.</p>
            )}
            {!(period === "custom" ? customHistoryLoading || customHistoryError : historyLoading || historyError)
              && visibleRows.length > 0 && (
              <DatabaseChart key={`${deviceId}-${metric}-${period}`} rows={visibleRows} metric={metric}
                limits={localZone?.limits?.[metric]} />
            )}
            {periodModalOpen && (
              <div
                className="custom-period-backdrop"
                role="dialog"
                aria-modal="true"
                aria-labelledby="custom-period-modal-title"
                onClick={event => {
                  if (event.target === event.currentTarget) closeCustomPeriodModal();
                }}
              >
                <div className="custom-period-modal">
                  <div className="custom-period-header">
                    <h3 id="custom-period-modal-title">Aangepaste periode kiezen</h3>
                    <button
                      type="button"
                      className="btn-close"
                      aria-label="Sluiten"
                      onClick={closeCustomPeriodModal}
                    />
                  </div>
                  <form onSubmit={applyCustomPeriod} noValidate>
                    <p className="hint mb-3">
                      Kies een begin- en einddatum binnen de afgelopen 6 maanden.
                      Alleen dagen met opgeslagen metingen worden in de kalender gemarkeerd.
                      {availableDays.length
                        ? ` Beschikbare dagen: ${formatDateKey(availableDays[0])} t/m ${formatDateKey(availableDays[availableDays.length - 1])}.`
                        : ""}
                    </p>
                    <div className="d-flex gap-2 mb-2" role="group" aria-label="Kies welke datum je instelt">
                      <button
                        type="button"
                        className={`btn btn-choice${activeDateField === "start" ? " active" : ""}`}
                        aria-pressed={activeDateField === "start"}
                        onClick={() => setActiveDateField("start")}
                      >
                        Begin-datum kiezen
                      </button>
                      <button
                        type="button"
                        className={`btn btn-choice${activeDateField === "end" ? " active" : ""}`}
                        aria-pressed={activeDateField === "end"}
                        onClick={() => setActiveDateField("end")}
                      >
                        Einddatum kiezen
                      </button>
                    </div>
                    <AvailabilityCalendar
                      availableDays={availableDays}
                      startDate={customStart.slice(0, 10)}
                      endDate={customEnd.slice(0, 10)}
                      activeDateField={activeDateField}
                      onSelectDate={selectCalendarDate}
                    />
                    {availableDaysLoading && <p role="status">Beschikbare meetdagen laden…</p>}
                    {availableDaysError && (
                      <>
                        <p className="alert alert-danger" role="alert">{availableDaysError}</p>
                        <button
                          type="button"
                          className="btn btn-choice mb-3"
                          onClick={() => setAvailableDaysReload(value => value + 1)}
                        >
                          Meetdagen opnieuw laden
                        </button>
                      </>
                    )}
                    <div className="mb-3">
                      <label className="form-label" htmlFor="custom-period-start">Beginperiode</label>
                      <input
                        id="custom-period-start"
                        type="datetime-local"
                        className="form-control"
                        value={customStart}
                        min={toDateTimeLocal(sixMonthsBefore(new Date()))}
                        max={toDateTimeLocal(new Date())}
                        onChange={event => {
                          setActiveDateField("start");
                          setCustomStart(event.target.value);
                          setPeriodError("");
                        }}
                        onFocus={() => setActiveDateField("start")}
                        required
                      />
                    </div>
                    <div className="mb-3">
                      <label className="form-label" htmlFor="custom-period-end">Eindperiode</label>
                      <input
                        id="custom-period-end"
                        type="datetime-local"
                        className="form-control"
                        value={customEnd}
                        min={toDateTimeLocal(sixMonthsBefore(new Date()))}
                        max={toDateTimeLocal(new Date())}
                        onChange={event => {
                          setActiveDateField("end");
                          setCustomEnd(event.target.value);
                          setPeriodError("");
                        }}
                        onFocus={() => setActiveDateField("end")}
                        required
                      />
                    </div>
                    {periodError && (
                      <p className="alert alert-danger py-2 px-3 mb-3" role="alert">
                        {periodError}
                      </p>
                    )}
                    <div className="d-flex justify-content-end gap-2">
                      <button
                        type="button"
                        className="btn btn-choice"
                        onClick={closeCustomPeriodModal}
                      >
                        Annuleren
                      </button>
                      <button
                        type="submit"
                        className="btn btn-green"
                        disabled={availableDaysLoading || Boolean(availableDaysError)}
                      >
                        Toepassen
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            )}
          </section>
        </>

      )}
    </main>
  );
}