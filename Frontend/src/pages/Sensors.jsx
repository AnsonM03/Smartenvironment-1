import { useState } from "react";
import useMeasurements from "../api/useMeasurements.js";
import DatabaseChart from "../components/DatabaseChart.jsx";
import { TYPES, fmt } from "../lib/domain.js";
import IsometricMap from "../components/IsometricMap.jsx";
import { useDemo } from "../context/DemoContext.jsx";

export default function Sensors() {
  const {
    devices,
    zones,
    deviceId,
    setDeviceId,
    rows,
    loading,
    error,
    refresh,
  } = useMeasurements();

  const [metric, setMetric] = useState("temperature");
  const [period, setPeriod] = useState("loaded");

  const device = devices.find(item => item.id === deviceId);
  const zone = zones.find(item => item.id === device?.zoneId);
  const latest = rows.at(-1);

  const visibleRows = rows.filter(row =>
    period === "loaded"
      ? true
      : Date.parse(row.timestampUtc) >=
      Date.now() - Number(period) * 60 * 60 * 1000
  );
  const { data } = useDemo();
  const [mapZone, setMapZone] = useState("");

  const mapZones = Object.keys(data.zones);
  const selectedMapZone = mapZones.includes(mapZone)
    ? mapZone
    : mapZones[0] ?? "";

  const periodLabel =
    period === "loaded"
      ? "Laatste 100 opgeslagen metingen"
      : `Laatste ${period} uur`;

  return (
    <main className="container container-main page">
      <h1>Sensordata</h1>

      <section className="panel mb-4">
        <h2>Kasplattegrond</h2>

        <p className="hint">
          De sensoren op deze kaart zijn demo-sensoren.
          De koppeling met de meetpunten uit de database volgt nog.
        </p>

        <label htmlFor="map-zone">Zone</label>

        <select
          id="map-zone"
          className="form-select w-auto"
          value={selectedMapZone}
          onChange={event => setMapZone(event.target.value)}
          disabled={!mapZones.length}
        >
          {!mapZones.length && (
            <option value="">Geen zones ingesteld</option>
          )}

          {mapZones.map(zoneName => (
            <option key={zoneName} value={zoneName}>
              Zone {zoneName}
            </option>
          ))}
        </select>
      </section>

      {selectedMapZone && (
        <IsometricMap
          key={selectedMapZone}
          zone={selectedMapZone}
        />
      )}

      <section className="panel mb-4">
        <div className="d-flex flex-wrap gap-3 align-items-end mb-3">
          <label>
            Meetpunt
            <select
              className="form-select"
              value={deviceId}
              onChange={event =>
                setDeviceId(event.target.value)
              }
              disabled={!devices.length}
            >
              {!devices.length && (
                <option value="">Geen meetpunten</option>
              )}

              {devices.map(item => (
                <option key={item.id} value={item.id}>
                  {item.name} · {item.id}
                </option>
              ))}
            </select>
          </label>

          <label>
            Meetwaarde
            <select
              className="form-select"
              value={metric}
              onChange={event =>
                setMetric(event.target.value)
              }
            >
              {Object.entries(TYPES).map(([key, spec]) => (
                <option key={key} value={key}>
                  {spec.label} ({spec.unit})
                </option>
              ))}
            </select>
          </label>

          <label>
            Periode
            <select
              className="form-select"
              value={period}
              onChange={event =>
                setPeriod(event.target.value)
              }
            >
              <option value="loaded">
                Laatste 100 opgeslagen metingen
              </option>
              <option value="24">Laatste 24 uur</option>
              <option value="168">Laatste 7 dagen</option>
            </select>
          </label>

          <button
            className="btn btn-green"
            disabled={loading}
            onClick={refresh}
          >
            Vernieuwen
          </button>
        </div>

        <p>
          {device?.name || "Geen meetpunt geselecteerd"}
          {" · "}
          {zone?.name || "Zonder zone"}
          {" · "}
          {periodLabel}
          {" · "}
          {TYPES[metric].unit}
        </p>

        <p className="hint">
          Bron: Azure SQL. De API levert maximaal 100
          metingen per meetpunt.
        </p>

        {loading && (
          <p role="status">Databasegegevens laden…</p>
        )}

        {error && <p role="alert">{error}</p>}

        {!loading && !error && !visibleRows.length && (
          <p role="status">
            Geen opgeslagen metingen in deze periode.
          </p>
        )}

        {!loading && !error && visibleRows.length > 0 && (
          <DatabaseChart
            rows={visibleRows}
            metric={metric}
          />
        )}
      </section>

      <section className="panel">
        <h2>Sensoroverzicht</h2>

        {latest ? (
          <>
            <p>
              Laatste opgeslagen meting:{" "}
              {new Date(
                latest.timestampUtc
              ).toLocaleString("nl-NL")}
            </p>

            <div className="table-responsive">
              <table className="table">
                <thead>
                  <tr>
                    <th>Meetwaarde</th>
                    <th>Waarde</th>
                    <th>Eenheid</th>
                  </tr>
                </thead>

                <tbody>
                  {Object.entries(TYPES).map(
                    ([key, spec]) => {
                      const value = latest[key];
                      const valid =
                        typeof value === "number" &&
                        Number.isFinite(value);

                      return (
                        <tr key={key}>
                          <td>{spec.label}</td>
                          <td>
                            {valid
                              ? fmt(value, spec.decimals)
                              : "Geen meetgegevens"}
                          </td>
                          <td>{spec.unit}</td>
                        </tr>
                      );
                    }
                  )}
                </tbody>
              </table>
            </div>
          </>
        ) : (
          <p>Geen opgeslagen meetwaarden beschikbaar.</p>
        )}
      </section>
    </main>
  );
}