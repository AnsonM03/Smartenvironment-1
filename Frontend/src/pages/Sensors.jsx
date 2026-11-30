import { useEffect, useMemo, useState } from "react";
import { fetchLatestMeasurements } from "../api/measurements.js";
import { Badge, PageIntro } from "../components/Common.jsx";
import { useDemo } from "../context/DemoContext.jsx";
import { fmt, TYPES } from "../lib/domain.js";
import { getIsometricScene } from "../lib/isometric.js";
import {
  getMeasurementsForZone
} from "../lib/latest-measurements.js";

const LIVE_STATUS = {
  current: { label: "Actueel", badge: "good" },
  stale: { label: "Verouderd", badge: "stale" },
  missing: { label: "Geen meting", badge: "offline" }
};

function formatMeasurementTime(timestampUtc) {
  if (!timestampUtc) return "Geen meettijd";
  return new Date(timestampUtc).toLocaleString("nl-NL", {
    timeZone: "Europe/Amsterdam",
    dateStyle: "short",
    timeStyle: "short"
  });
}

export default function Sensors() {
  const { data } = useDemo();
  const [latestMeasurements, setLatestMeasurements] = useState([]);
  const [latestLoading, setLatestLoading] = useState(true);
  const [latestError, setLatestError] = useState("");
  const [latestFetchedAt, setLatestFetchedAt] = useState(null);
  const [latestReload, setLatestReload] = useState(0);
  const [measurementStatus, setMeasurementStatus] = useState("all");
  const [selectedZoneName, setSelectedZoneName] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    setLatestLoading(true);
    setLatestError("");
    fetchLatestMeasurements({ signal: controller.signal })
      .then(rows => {
        setLatestMeasurements(rows);
        setLatestFetchedAt(new Date());
      })
      .catch(requestError => {
        if (requestError.name !== "AbortError") setLatestError(requestError.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLatestLoading(false);
      });
    return () => controller.abort();
  }, [latestReload]);

  const configuredZones = useMemo(
    () => Object.entries(data.zones).sort(([left], [right]) => left.localeCompare(right, "nl")),
    [data.zones]
  );
  const selectedZone = selectedZoneName && data.zones[selectedZoneName]
    ? { name: selectedZoneName, ...data.zones[selectedZoneName] }
    : null;
  const selectedScene = selectedZone ? getIsometricScene(selectedZone) : null;
  const selectedMeasurements = useMemo(
    () => getMeasurementsForZone(
      latestMeasurements,
      selectedZone ? { zoneName: selectedZone.name } : null
    ),
    [latestMeasurements, selectedZone]
  );
  const visibleMeasurements = useMemo(
    () => selectedMeasurements.filter(row =>
      measurementStatus === "all" || row.status === measurementStatus
    ),
    [selectedMeasurements, measurementStatus]
  );

  return (
    <main className="container container-main page">
      <PageIntro title="Sensordata" badge="DATABASE" />

      {latestError && (
        <p className="alert alert-danger" role="alert">
          Databasegegevens ophalen mislukt: {latestError}
          {latestFetchedAt
            ? ` De laatst opgehaalde gegevens zijn van ${latestFetchedAt.toLocaleTimeString("nl-NL", { hour: "2-digit", minute: "2-digit" })}.`
            : ""}
        </p>
      )}

      {!selectedZone ? (
        <section className="panel" aria-labelledby="zone-selection-title">
          <div className="mb-3">
            <h2 id="zone-selection-title">Kies eerst een zone</h2>
            <p className="hint mb-0">
              Kies een zone om de bijbehorende plattegrond en eventuele actuele database-metingen te bekijken.
            </p>
          </div>

          {configuredZones.length === 0 && (
            <p className="hint mb-0">Er zijn nog geen zones ingesteld.</p>
          )}

          {configuredZones.length > 0 && (
            <div className="row g-3">
              {configuredZones.map(([name, zone]) => (
                <div className="col-sm-6 col-lg-4" key={name}>
                  <button
                    className="btn btn-choice w-100 text-start p-3"
                    type="button"
                    onClick={() => setSelectedZoneName(name)}
                  >
                    {getIsometricScene(zone) && (
                      <img
                        className="zone-greenhouse-preview"
                        src={getIsometricScene(zone).image}
                        alt={getIsometricScene(zone).name}
                      />
                    )}
                    <strong className="d-block mt-2">Zone {name}</strong>
                    {zone.greenhouse && (
                      <span className="d-block hint">{zone.greenhouse}</span>
                    )}
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      ) : (
        <section className="panel" aria-labelledby="selected-zone-title">
          <div className="d-flex flex-wrap align-items-center justify-content-between gap-3 mb-3">
            <div>
              <h2 id="selected-zone-title" className="mb-1">
                Zone {selectedZone.name}
              </h2>
              {selectedZone.greenhouse && (
                <p className="hint mb-0">{selectedZone.greenhouse}</p>
              )}
            </div>
            <div className="d-flex flex-wrap gap-2">
              <button
                className="btn btn-choice"
                type="button"
                onClick={() => setSelectedZoneName(null)}
              >
                ← Andere zone
              </button>
            </div>
          </div>

          {selectedScene ? (
            <div className="sensor-iso-view mb-3" role="region" aria-label={`Plattegrond van Zone ${selectedZone.name}`}>
              <svg viewBox="0 0 1000 760" role="img" aria-label={`${selectedScene.name} — plattegrond van Zone ${selectedZone.name}`}>
                <image href={selectedScene.image} width="1000" height="760" />
              </svg>
            </div>
          ) : (
            <p className="sensor-iso-placeholder" role="status">
              Voor deze zone is geen plattegrond beschikbaar.
            </p>
          )}
        </section>
      )}

      {selectedZone && (
        <section className="panel mt-4" aria-labelledby="zone-measurements-title">
          <div className="d-flex flex-wrap align-items-center justify-content-between gap-3 mb-3">
            <div>
              <h2 id="zone-measurements-title">Actuele metingen</h2>
              <p className="hint mb-0">
                {latestFetchedAt
                  ? `Laatst opgehaald: ${latestFetchedAt.toLocaleTimeString("nl-NL", { hour: "2-digit", minute: "2-digit" })}`
                  : "Metingen uit de backenddatabase."}
              </p>
            </div>
            <div className="d-flex flex-wrap gap-2">
              <label className="visually-hidden" htmlFor="measurement-status-filter">
                Meetstatus
              </label>
              <select
                className="form-select w-auto"
                id="measurement-status-filter"
                value={measurementStatus}
                onChange={event => setMeasurementStatus(event.target.value)}
              >
                <option value="all">Alle meetstatussen</option>
                <option value="current">Actueel</option>
                <option value="stale">Verouderd</option>
                <option value="missing">Geen meting</option>
              </select>
              <button
                className="btn btn-green"
                type="button"
                disabled={latestLoading}
                onClick={() => setLatestReload(value => value + 1)}
              >
                Vernieuwen
              </button>
            </div>
          </div>

          {latestLoading && <p className="hint" role="status">Metingen laden…</p>}
          {selectedMeasurements.length === 0 && !latestLoading && !latestError && (
            <p className="hint mb-0">
              Er zijn nog geen sensoren aan deze zone gekoppeld. De plattegrond is al beschikbaar; de sensoren kunnen later worden gekoppeld.
            </p>
          )}
          {selectedMeasurements.length > 0 && visibleMeasurements.length === 0 && (
            <p className="hint">Geen metingen gevonden voor deze status.</p>
          )}
          {visibleMeasurements.length > 0 && (
            <div className="table-responsive">
              <table className="table align-middle mb-0">
                <caption className="visually-hidden">
                  Actuele database-metingen voor Zone {selectedZone.name}
                </caption>
                <thead>
                  <tr>
                    <th>Sensor</th>
                    <th>Meettype</th>
                    <th>Waarde</th>
                    <th>Meetmoment</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleMeasurements.map(row => {
                    const statusInfo = LIVE_STATUS[row.status];
                    const typeInfo = TYPES[row.measurementType];
                    return (
                      <tr key={`${row.deviceId}-${row.measurementType}`}>
                        <td>
                          <strong>{row.sensorName}</strong>
                          <span className="d-block hint">{row.deviceId}</span>
                        </td>
                        <td>{typeInfo?.label || row.measurementType}</td>
                        <td>
                          {row.value === null
                            ? "—"
                            : `${fmt(row.value, typeInfo?.decimals ?? 1)} ${row.unit}`}
                        </td>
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
      )}
    </main>
  );
}
