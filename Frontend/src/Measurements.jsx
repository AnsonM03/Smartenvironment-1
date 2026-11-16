import React, { useEffect, useState } from "react";
import { TYPES } from "./state.js";

const api = (import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:5080").replace(/\/$/, "");

async function get(path, signal) {
  const response = await fetch(api + path, { signal });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.json();
}

export function Charts({ series }) {
  return <div className="metric-chart-grid">
    {Object.entries(TYPES).map(([key, metric]) => {
      const rows = (series[key] || []).filter(row => Number.isFinite(row.value) && Number.isFinite(Date.parse(row.time)));
      if (!rows.length) return <p key={key}>Geen metingen voor {metric.label.toLowerCase()}.</p>;
      const min = Math.min(...rows.map(row => row.value));
      const max = Math.max(...rows.map(row => row.value));
      const first = Date.parse(rows[0].time);
      const duration = Date.parse(rows.at(-1).time) - first;
      const xy = row => [
        duration ? 55 + 520 * (Date.parse(row.time) - first) / duration : 315,
        min === max ? 85 : 145 - 120 * (row.value - min) / (max - min)
      ];
      return <article className="metric-chart" key={key}>
        <h3>{metric.label} ({metric.unit})</h3>
        <svg viewBox="0 0 600 160" width="100%" role="img" aria-label={metric.label}>
          <path d="M55 15V145H575" fill="none" stroke="currentColor" opacity=".35" />
          {(min === max ? [min] : [min, max]).map(value =>
            <text key={value} x="49" y={xy({ value, time: rows[0].time })[1] + 4} textAnchor="end" fill="currentColor" fontSize="12">
              {value.toLocaleString("nl-NL", { maximumFractionDigits: 2 })}
            </text>)}
          <polyline points={rows.map(row => xy(row).join(",")).join(" ")} fill="none" stroke={metric.color} strokeWidth="2" />
          {rows.map((row, index) => {
            const [x, y] = xy(row);
            return <circle key={index} cx={x} cy={y} r="3" fill={metric.color}>
              <title>{new Date(row.time).toLocaleString("nl-NL")} · {row.value} {metric.unit}</title>
            </circle>;
          })}
        </svg>
        <small>{new Date(rows[0].time).toLocaleString("nl-NL")} – {new Date(rows.at(-1).time).toLocaleString("nl-NL")}</small>
      </article>;
    })}
  </div>;
}

export function Measurements() {
  const [devices, setDevices] = useState(null);
  const [device, setDevice] = useState("");
  const [revision, setRevision] = useState(0);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => {
    if (devices) return;
    const controller = new AbortController();
    setError("");
    get("/api/devices", controller.signal).then(({ devices: available }) => {
      if (controller.signal.aborted) return;
      setDevices(available);
      setDevice(available[0]?.deviceId || "");
    }).catch(reason => {
      if (!controller.signal.aborted) setError(reason.message);
    });
    return () => controller.abort();
  }, [devices, revision]);
  useEffect(() => {
    if (!device) return;
    const controller = new AbortController();
    get(`/api/metingen/${encodeURIComponent(device)}`, controller.signal)
      .then(rows => {
        if (!controller.signal.aborted) setResult({ device, revision, rows });
      }).catch(reason => {
        if (!controller.signal.aborted) setResult({ device, revision, error: reason.message });
      });
    return () => controller.abort();
  }, [device, revision]);
  const current = result?.device === device && result?.revision === revision ? result : null;
  const rows = current?.rows?.filter(row => Number.isFinite(Date.parse(row.timestampUtc)))
    .sort((a, b) => Date.parse(a.timestampUtc) - Date.parse(b.timestampUtc));
  return <section className="panel mb-4">
    <h2>Opgeslagen metingen</h2>
    <div className="d-flex flex-wrap gap-2 align-items-center">
      <label htmlFor="meetpunt">Meetpunt</label>
      <select id="meetpunt" className="form-select w-auto" value={device}
        onChange={event => setDevice(event.target.value)} disabled={!devices?.length}>
        {!devices?.length && <option value="">Geen meetpunt geselecteerd</option>}
        {devices?.map(item => <option key={item.deviceId}>{item.deviceId}</option>)}
      </select>
      <button className="btn btn-choice" onClick={() => setRevision(value => value + 1)}>Metingen vernieuwen</button>
    </div>
    <p role="status">{error || current?.error ? `Laden mislukt: ${error || current.error}`
      : rows ? `${rows.length} opgeslagen metingen`
        : devices?.length === 0 ? "Geen meetpunten beschikbaar." : "Laden…"}</p>
    {!!rows?.length && <Charts series={Object.fromEntries(Object.keys(TYPES).map(key => [
      key, rows.map(row => ({ time: row.timestampUtc, value: row[key] }))
    ]))} />}
  </section>;
}
