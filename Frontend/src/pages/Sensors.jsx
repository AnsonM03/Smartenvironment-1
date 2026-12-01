import { useEffect, useMemo, useState } from "react";
import useMeasurements from "../api/useMeasurements.js";
import { fetchLatestMeasurements } from "../api/measurements.js";
import { Badge, PageIntro } from "../components/Common.jsx";
import DatabaseChart from "../components/DatabaseChart.jsx";
import { fmt, TYPES } from "../lib/domain.js";
import { getIsometricScene } from "../lib/isometric.js";

const LIVE_STATUS = {
  current: { label: "Actueel", badge: "good" },
  stale: { label: "Verouderd", badge: "stale" },
  missing: { label: "Geen meting", badge: "offline" },
};

function formatMeasurementTime(timestampUtc) {
  if (!timestampUtc) return "Geen meettijd";
  return new Date(timestampUtc).toLocaleString("nl-NL", {
    timeZone: "Europe/Amsterdam",
    dateStyle: "short",
    timeStyle: "short",
  });
}

function hasMeasurement(value) {
  return typeof value === "number" && Number.isFinite(value);
}

export default function Sensors() {
  const {
    devices,
    zones,
    deviceId,
    setDeviceId,
    rows,
    loading: historyLoading,
    error: historyError,
    refresh: refreshHistory,
  } = useMeasurements();

  const [selectedZoneId, setSelectedZoneId] = useState(null);
  const [measurementStatus, setMeasurementStatus] = useState("all");
  const [metric, setMetric] = useState("temperature");
  const [period, setPeriod] = useState("loaded");
  const [mapChoices, setMapChoices] = useState({});
  const [latestMeasurements, setLatestMeasurements] = useState([]);
  const [latestLoading, setLatestLoading] = useState(true);
  const [latestError, setLatestError] = useState("");
  const [latestFetchedAt, setLatestFetchedAt] = useState(null);
  const [latestReload, setLatestReload] = useState(0);
  const [previousPeriod, setPreviousPeriod] = useState("loaded");
  const [customStart, setCustomStart] = useState("");
  const [customEnd, setCustomEnd] = useState("");
  const [appliedRange, setAppliedRange] = useState(null);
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

  const zoneDevices = useMemo(() => devices.filter(device =>
    withoutZone
      ? device.zoneId == null
      : selectedZone && device.zoneId === selectedZone.id
  ), [devices, selectedZone, withoutZone]);

  const zoneDeviceIds = useMemo(
    () => new Set(zoneDevices.map(device => device.id)),
    [zoneDevices]
  );

  const zoneMeasurements = latestMeasurements.filter(
    row => zoneDeviceIds.has(row.deviceId)
  );
  const visibleMeasurements = zoneMeasurements.filter(
    row => measurementStatus === "all" || row.status === measurementStatus
  );

  // De dropdown en grafiek gebruiken altijd hetzelfde meetpunt.
  useEffect(() => {
    if (!zoneSelected) return;
    if (!zoneDevices.some(device => device.id === deviceId)) {
      setDeviceId(zoneDevices[0]?.id ?? "");
    }
  }, [zoneSelected, zoneDevices, deviceId, setDeviceId]);

  const selectedDevice = zoneDevices.find(
    device => device.id === deviceId
  );
  const validRows = selectedDevice ? rows : [];
  const visibleRows = validRows.filter(row =>
    period === "loaded"
    || Date.parse(row.timestampUtc) >=
    Date.now() - Number(period) * 60 * 60 * 1000
  );
  const periodLabel = period === "loaded"
    ? "Laatste 100 opgeslagen metingen"
    : `Laatste ${period} uur`;
    const sortedValidRows = useMemo(
    () => [...validRows]
      .filter(row => Number.isFinite(Date.parse(row.timestampUtc)))
      .sort((a, b) => Date.parse(a.timestampUtc) - Date.parse(b.timestampUtc)),
    [validRows]
  );

  const earliestRowMs = sortedValidRows.length
    ? Date.parse(sortedValidRows[0].timestampUtc)
    : null;
  const latestRowMs = sortedValidRows.length
    ? Date.parse(sortedValidRows[sortedValidRows.length - 1].timestampUtc)
    : null;

  if (period === "custom") {
    const customFiltered = appliedRange
      ? sortedValidRows.filter(row => {
          const time = Date.parse(row.timestampUtc);
          return time >= appliedRange.start && time <= appliedRange.end;
        })
      : [];
    visibleRows.splice(0, visibleRows.length, ...customFiltered);
  }

  function toDateTimeLocal(dateValue) {
    const date = new Date(dateValue);
    if (Number.isNaN(date.getTime())) return "";
    const offsetMs = date.getTimezoneOffset() * 60000;
    return new Date(date.getTime() - offsetMs).toISOString().slice(0, 16);
  }

  function openCustomPeriodModal() {
    setPeriodError("");
    if (appliedRange) {
      setCustomStart(toDateTimeLocal(appliedRange.start));
      setCustomEnd(toDateTimeLocal(appliedRange.end));
    } else if (earliestRowMs && latestRowMs) {
      const thirtyDaysMs = 30 * 24 * 60 * 60 * 1000;
      const defaultStart = Math.max(earliestRowMs, latestRowMs - thirtyDaysMs);
      setCustomStart(toDateTimeLocal(defaultStart));
      setCustomEnd(toDateTimeLocal(latestRowMs));
    } else {
      const now = new Date();
      setCustomStart(toDateTimeLocal(now.getTime() - 24 * 60 * 60 * 1000));
      setCustomEnd(toDateTimeLocal(now));
    }
    setPeriodModalOpen(true);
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
    const minRealisticMs = Date.parse("2020-01-01T00:00:00");
    const maxSpanMs = 30 * 24 * 60 * 60 * 1000;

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

    if (startMs < minRealisticMs) {
      setPeriodError("Onrealistische periode. Kies een geldige datum.");
      return;
    }

    if (endMs - startMs > maxSpanMs) {
      setPeriodError("De gekozen periode mag maximaal 30 dagen lang zijn.");
      return;
    }
    if (!earliestRowMs || !latestRowMs) {
      setPeriodError("Er zijn geen opgeslagen metingen beschikbaar voor dit meetpunt.");
      return;
    }

    const minAllowedMs = Math.floor(earliestRowMs / 60000) * 60000;
    const maxAllowedMs = Math.ceil(latestRowMs / 60000) * 60000;

    if (startMs < minAllowedMs || endMs > maxAllowedMs) {
      setPeriodError(
        `Deze periode valt buiten de beschikbare metingen (${formatMeasurementTime(earliestRowMs)} t/m ${formatMeasurementTime(latestRowMs)}).`
      );
      return;
    }

    setAppliedRange({ start: startMs, end: endMs });
    setPeriod("custom");
    setPeriodModalOpen(false);
  }

  useEffect(() => {
    if (period === "custom") {
      openCustomPeriodModal();
    } else {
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
  }, [zoneSelected, period, appliedRange, metric, selectedDevice, visibleRows.length, historyLoading, historyError]);

  const greenhouseName = zoneMeasurements.find(
    row => row.greenhouseName
  )?.greenhouseName;
  const databaseScene = getIsometricScene({
    greenhouse: selectedZone?.greenhouseName || greenhouseName,
  });
  const scene = databaseScene || getIsometricScene({
    greenhouse: mapChoices[selectedZoneId],
  });

  function selectZone(id) {
    setSelectedZoneId(id);
    setMeasurementStatus("all");
  }

  function refresh() {
    refreshHistory();
    setLatestReload(value => value + 1);
  }

  return (
    <main className="container container-main page">
      <PageIntro title="Sensordata" />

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
                  <strong className="d-block">Zone {zone.name}</strong>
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
            <button className="btn btn-choice" type="button"
              onClick={() => setSelectedZoneId(null)}>
              ← Andere zone
            </button>
          </div>

          {!withoutZone && (
            <section className="panel mb-4" aria-labelledby="map-title">
              <h2 id="map-title">Kasplattegrond</h2>
              {!databaseScene && (
                <label className="mb-3" htmlFor="map-illustration">
                  Kasillustratie
                  <select id="map-illustration" className="form-select w-auto"
                    value={mapChoices[selectedZoneId] ?? ""}
                    onChange={event => setMapChoices(previous => ({
                      ...previous,
                      [selectedZoneId]: event.target.value,
                    }))}>
                    <option value="">Kies een illustratie</option>
                    <option value="Glazen kas">Glazen kas</option>
                    <option value="Foliekas">Foliekas</option>
                  </select>
                </label>
              )}
              {scene ? (
                <div className="sensor-iso-view mb-3" role="region"
                  aria-label={`Kasillustratie voor Zone ${zoneLabel}`}>
                  <svg viewBox="0 0 1000 760" role="img"
                    aria-label={`${scene.name} voor Zone ${zoneLabel}`}>
                    <image href={scene.image} width="1000" height="760" />
                  </svg>
                </div>
              ) : (
                <p className="sensor-iso-placeholder" role="status">
                  Voor deze zone is nog geen kasillustratie ingesteld.
                </p>
              )}
              <p className="hint">
                De illustratie is een schematische weergave.
                Sensorlocaties moeten nog worden gekoppeld.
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
                      const statusInfo = LIVE_STATUS[row.status] || LIVE_STATUS.missing;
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
                                {row.status === "stale" && (
                                  <span className="d-block hint">Verouderde meting</span>
                                )}
                              </>
                            ) : "Geen meetgegevens"}
                          </td>
                          <td>{row.unit}</td>
                          <td>{row.greenhouseName || "Niet toegewezen"}</td>
                          <td>{row.zoneName || "Niet toegewezen"}</td>
                          <td>{formatMeasurementTime(row.timestampUtc)}</td>
                          <td><Badge type={statusInfo.badge}>{statusInfo.label}</Badge></td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="panel mb-4" aria-labelledby="history-title">
            <h2 id="history-title">Opgeslagen historie</h2>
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
                  onChange={event => setPeriod(event.target.value)}>
                  <option value="loaded">Laatste 100 opgeslagen metingen</option>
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
            <p className="hint">Bron: Azure SQL. De periodekeuze filtert maximaal 100 opgehaalde metingen.</p>
            {historyLoading && <p role="status">Historie laden…</p>}
            {historyError && <p className="alert alert-danger" role="alert">{historyError}</p>}
            {!historyLoading && !historyError && !visibleRows.length && (
              <p role="status">Geen opgeslagen meetgegevens in deze periode.</p>
            )}
            {!historyLoading && !historyError && visibleRows.length > 0 && (
              <DatabaseChart rows={visibleRows} metric={metric} />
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
                      Kies een begin- en einddatum van maximaal 30 dagen.
                      {earliestRowMs && latestRowMs
                        ? ` Beschikbaar bereik: ${formatMeasurementTime(earliestRowMs)} t/m ${formatMeasurementTime(latestRowMs)}.`
                        : ""}
                    </p>
                    <div className="mb-3">
                      <label className="form-label" htmlFor="custom-period-start">Beginperiode</label>
                      <input
                        id="custom-period-start"
                        type="datetime-local"
                        className="form-control"
                        value={customStart}
                        min={earliestRowMs ? toDateTimeLocal(earliestRowMs) : undefined}
                        max={latestRowMs ? toDateTimeLocal(latestRowMs) : toDateTimeLocal(new Date())}
                        onChange={event => {
                          setCustomStart(event.target.value);
                          setPeriodError("");
                        }}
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
                        min={earliestRowMs ? toDateTimeLocal(earliestRowMs) : undefined}
                        max={latestRowMs ? toDateTimeLocal(latestRowMs) : toDateTimeLocal(new Date())}
                        onChange={event => {
                          setCustomEnd(event.target.value);
                          setPeriodError("");
                        }}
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
                      <button type="submit" className="btn btn-green">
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