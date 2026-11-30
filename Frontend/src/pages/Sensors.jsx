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
import { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useDemo } from "../context/DemoContext.jsx";
import { fetchLatestMeasurements } from "../api/measurements.js";
import { STATUS, TYPES, fmt, sensorStatus, canEditSensors } from "../lib/domain.js";
import { updateSensorDetails } from "../lib/sensor-management.js";
import { getIsometricScene } from "../lib/isometric.js";
import { Badge, PageIntro, SelectionBar } from "../components/Common.jsx";
import IsometricMap from "../components/IsometricMap.jsx";
import HistoryChart from "../components/HistoryChart.jsx";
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
  const { data,setData,refresh,notify } = useDemo();
  const location = useLocation(), navigate = useNavigate();
  const qs = useMemo(() => new URLSearchParams(location.search),[location.search]);
  const initialZone = qs.get("zone") && Object.hasOwn(data.zones,qs.get("zone")) ? qs.get("zone") : "all";
  const [zone,setZone] = useState(initialZone);
  const [status,setStatus] = useState(qs.get("status") || "all");
  const [selected,setSelected] = useState([]);
  const [moveZone,setMoveZone] = useState("");
  const [latestMeasurements,setLatestMeasurements] = useState([]);
  const [latestLoading,setLatestLoading] = useState(true);
  const [latestError,setLatestError] = useState("");
  const [latestFetchedAt,setLatestFetchedAt] = useState(null);
  const [latestReload,setLatestReload] = useState(0);
  const [measurementStatus,setMeasurementStatus] = useState("all");
  const [measurementZone,setMeasurementZone] = useState("all");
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
  },[latestReload]);
  useEffect(() => {
    const interval = data.refreshInterval === "manual" ? 0 : Number(data.refreshInterval) * 1000;
    if (!interval || !Number.isFinite(interval)) return undefined;
    const timer = setInterval(() => setLatestReload(value => value + 1), interval);
    return () => clearInterval(timer);
  },[data.refreshInterval]);
  const measurementZones = useMemo(
    () => [...new Set(latestMeasurements.map(row => row.zoneName).filter(Boolean))].sort(),
    [latestMeasurements]
  );
  const visibleLatestMeasurements = useMemo(
    () => latestMeasurements.filter(row =>
      (measurementZone === "all" || (measurementZone === "unassigned" ? !row.zoneName : row.zoneName === measurementZone))
      && (measurementStatus === "all" || row.status === measurementStatus)
    ),
    [latestMeasurements,measurementStatus,measurementZone]
  );
  useEffect(() => { const requested = qs.get("zone"); setZone(requested && Object.hasOwn(data.zones, requested) ? requested : "all"); },[qs,data.zones]);
  const rows = useMemo(() => data.sensors.filter(s => (zone === "all" || s.zone === zone) && (status === "all" || sensorStatus(s,data.zones)===status)),[data.sensors,data.zones,zone,status]);
  const ids = rows.map(s=>s.id);
  const allSelected = ids.length>0 && ids.every(id=>selected.includes(id));
  const selectVisible = checked => setSelected(prev=>checked ? [...new Set([...prev,...ids])] : prev.filter(id=>!ids.includes(id)));
  function moveSelected() {if(!canEditSensors(data.role)) return notify("Geen toestemming.");if(!moveZone||!Object.hasOwn(data.zones,moveZone)) return notify("Kies een zone.");if(!window.confirm(`${selected.length} sensor(en) naar Zone ${moveZone} verplaatsen?`))return;const next=structuredClone(data);let count=0;selected.forEach(id=>{const sensor=next.sensors.find(s=>s.id===id);if(!sensor)return; const result=updateSensorDetails(next,id,{id,displayName:sensor.displayName || "",zone:moveZone,location:sensor.location});if(result.ok)count++;});setData(next);setSelected([]);notify(`${count} sensor(en) verplaatst.`);}
  const alert = qs.get("alert") ? data.alerts.find(a=>a.id===qs.get("alert")) : null;
  return <main className="container container-main page"><PageIntro title="Sensordata" badge="DATABASE + DEMO"/>
    {alert && <section className="panel mb-4"><div className="d-flex justify-content-between gap-3 flex-wrap"><div><h2>{alert.title}</h2><p className="hint">{alert.description}</p><div className="alert-detail-data"><span>Sensor: {alert.sensorId}</span><span>Zone: {alert.zone}</span><span>Gemeld: {new Date(alert.created).toLocaleString("nl-NL")}</span></div></div><button className="btn btn-choice" onClick={()=>navigate("/alerts")}>← Naar waarschuwingen</button></div></section>}
    <section className="panel mb-4" aria-labelledby="latest-measurements-title">
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-3 mb-3">
        <div><h2 id="latest-measurements-title">Laatste metingen</h2><p className="hint mb-0">{latestFetchedAt ? `Laatst opgehaald: ${latestFetchedAt.toLocaleTimeString("nl-NL",{hour:"2-digit",minute:"2-digit"})}` : "Metingen uit de backenddatabase."}</p></div>
        <div className="d-flex flex-wrap gap-2">
          <label className="visually-hidden" htmlFor="measurement-zone-filter">Zone</label>
          <select className="form-select w-auto" id="measurement-zone-filter" value={measurementZone} onChange={event=>setMeasurementZone(event.target.value)}>
            <option value="all">Alle zones</option><option value="unassigned">Niet toegewezen</option>{measurementZones.map(name=><option key={name} value={name}>Zone {name}</option>)}
          </select>
          <label className="visually-hidden" htmlFor="measurement-status-filter">Meetstatus</label>
          <select className="form-select w-auto" id="measurement-status-filter" value={measurementStatus} onChange={event=>setMeasurementStatus(event.target.value)}>
            <option value="all">Alle meetstatussen</option><option value="current">Actueel</option><option value="stale">Verouderd</option><option value="missing">Geen meting</option>
          </select>
          <button className="btn btn-green" type="button" disabled={latestLoading} onClick={()=>setLatestReload(value=>value+1)}>Vernieuwen</button>
        </div>
      </div>
      {latestError && <p className="alert alert-danger" role="alert">Metingen ophalen mislukt: {latestError}{latestFetchedAt ? ` Getoonde resultaten zijn voor het laatst succesvol opgehaald om ${latestFetchedAt.toLocaleTimeString("nl-NL",{hour:"2-digit",minute:"2-digit"})}.` : ""}</p>}
      {latestLoading && <p className="hint" role="status">Metingen laden…</p>}
      {!latestLoading && !latestError && latestMeasurements.length===0 && <p className="hint">Er zijn nog geen devices of metingen opgeslagen in de database.</p>}
      {latestMeasurements.length>0 && visibleLatestMeasurements.length===0 && <p className="hint">Geen metingen gevonden voor deze filters.</p>}
      {visibleLatestMeasurements.length>0 && <div className="table-responsive"><table className="table align-middle mb-0"><caption className="visually-hidden">Laatste database-metingen per sensor en meettype</caption><thead><tr><th>Sensor</th><th>Meettype</th><th>Waarde</th><th>Kas</th><th>Zone</th><th>Meetmoment</th><th>Status</th></tr></thead><tbody>{visibleLatestMeasurements.map(row=>{const statusInfo=LIVE_STATUS[row.status];const typeInfo=TYPES[row.measurementType];return <tr key={`${row.deviceId}-${row.measurementType}`}><td><strong>{row.sensorName}</strong><span className="d-block hint">{row.deviceId}</span></td><td>{typeInfo?.label||row.measurementType}</td><td>{row.value===null?"—":`${fmt(row.value,typeInfo?.decimals??1)} ${row.unit}`}</td><td>{row.greenhouseName||"Niet toegewezen"}</td><td>{row.zoneName?`Zone ${row.zoneName}`:"Niet toegewezen"}</td><td>{formatMeasurementTime(row.timestampUtc)}</td><td><Badge type={statusInfo.badge}>{statusInfo.label}</Badge></td></tr>;})}</tbody></table></div>}
    </section>
    <p className="hint">De zonekaart, historie en sensorbeheer hieronder zijn nog demo-functionaliteit; alleen de tabel “Laatste metingen” toont gegevens uit de backenddatabase.</p>
    {zone === "all" ? <section className="mb-4" aria-label="Demo-indeling van kaszones"><div className="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-3"><div><h2>Demo-indeling van zones</h2><span className="hint">{Object.keys(data.zones).length} demo-zones</span></div><button className="btn btn-green" onClick={()=>refresh()} type="button">Demo vernieuwen</button></div><div className="zone-grid">{Object.entries(data.zones).map(([name,info])=>{const scene=getIsometricScene(info);return <button key={name} type="button" className="zone-card" onClick={()=>{setZone(name);setSelected([]);navigate(`/sensors?zone=${encodeURIComponent(name)}`);}}><span className="zone-card-media">{scene?<img className="zone-card-image" src={scene.image} alt={`Isometrische ${scene.name}`}/>:<span className="zone-card-placeholder">Geen isometrische kas</span>}</span><span className="zone-card-body"><strong className="zone-card-title">Zone {name}</strong><span className="zone-card-subtitle">Gewas: {info.crop}</span><span className="zone-card-arrow" aria-hidden="true"><svg viewBox="0 0 24 24" focusable="false"><path d="M5 12h14m-6-6 6 6-6 6"/></svg></span></span></button>;})}</div>{!Object.keys(data.zones).length && <p className="hint">Er zijn nog geen zones ingesteld.</p>}</section> : <section><div className="zone-details-header mb-3"><div className="d-flex justify-content-between flex-wrap gap-2 mb-3"><button className="btn btn-choice" type="button" onClick={()=>{setZone("all");navigate("/sensors");}}>← Terug naar zones</button><button className="btn btn-green" type="button" onClick={()=>refresh()}>Demo vernieuwen</button></div><h2>Demoweergave — Zone {zone}</h2></div><IsometricMap key={zone} zone={zone}/></section>}
    {zone !== "all" && <><HistoryChart zone={zone}/>
    <section className="panel"><div className="d-flex flex-wrap align-items-center justify-content-between gap-3 mb-3"><div><h2>Demo sensorbeheer</h2><p className="hint mb-0">Demogegevens; actuele meetwaarden staan hierboven.</p></div><div className="d-flex flex-wrap gap-2"><label className="visually-hidden" htmlFor="sensor-status-filter">Status</label><select className="form-select w-auto" id="sensor-status-filter" value={status} onChange={e=>setStatus(e.target.value)}><option value="all">Alle statussen</option>{Object.entries(STATUS).map(([key,[label]])=><option key={key} value={key}>{label}</option>)}</select><button className="btn btn-green" onClick={()=>refresh()} type="button">Demo vernieuwen</button></div></div>
      <SelectionBar count={selected.length} noun="sensoren" onSelectAll={()=>selectVisible(true)} onClear={()=>setSelected([])}>
        {canEditSensors(data.role) && <><select className="form-select form-select-sm" aria-label="Verplaats naar zone" value={moveZone} onChange={e=>setMoveZone(e.target.value)}><option value="">Verplaats naar zone…</option>{Object.keys(data.zones).map(z=><option key={z} value={z}>Zone {z}</option>)}</select><button type="button" className="btn btn-green btn-sm" disabled={!selected.length||!moveZone} onClick={moveSelected}>Verplaatsen</button></>}
      </SelectionBar>
      <div className="table-responsive">
        <table className="table align-middle mb-0">
          <caption className="visually-hidden">Demo-sensorwaarden en statussen</caption>
          <thead>
            <tr>
              <th>
                <input
                  className="form-check-input row-check"
                  type="checkbox"
                  aria-label="Alle gefilterde sensoren selecteren"
                  checked={allSelected}
                  onChange={event => selectVisible(event.target.checked)}
                />
              </th>
              <th>Sensor</th>
              <th>Kas</th>
              <th>Zone</th>
              <th>Gewas</th>
              <th>Type</th>
              <th>Meetwaarde</th>
              <th>Status</th>
              <th>Verbinding</th>
              <th>Laatste meting</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(sensor => {
              const state = sensorStatus(sensor, data.zones);
              return (
                <tr key={sensor.id}>
                  <td>
                    <input
                      className="form-check-input row-check"
                      type="checkbox"
                      aria-label={`Selecteer sensor ${sensor.id}`}
                      checked={selected.includes(sensor.id)}
                      onChange={event => setSelected(previous => event.target.checked
                        ? [...new Set([...previous, sensor.id])]
                        : previous.filter(id => id !== sensor.id))}
                    />
                  </td>
                  <td>{sensor.id}</td>
                  <td>{data.zones[sensor.zone]?.greenhouse || "Kas onbekend"}</td>
                  <td>Zone {sensor.zone}</td>
                  <td>{data.zones[sensor.zone]?.crop || "—"}</td>
                  <td>{TYPES[sensor.type]?.label || sensor.type}</td>
                  <td>{sensor.online ? `${fmt(sensor.value, TYPES[sensor.type]?.decimals)} ${TYPES[sensor.type]?.unit}` : "—"}</td>
                  <td><Badge type={state}>{STATUS[state][0]}</Badge></td>
                  <td><Badge type={sensor.online ? "good" : "offline"}>{sensor.online ? "Online" : "Offline"}</Badge></td>
                  <td>{sensor.online ? new Date(sensor.updated).toLocaleTimeString("nl-NL", { hour: "2-digit", minute: "2-digit" }) : "Geen actuele data"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {!rows.length && <p className="hint mt-3">Geen sensoren gevonden.</p>}
    </section></>}
  </main>;
}
