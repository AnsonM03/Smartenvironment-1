import { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useDemo } from "../context/DemoContext.jsx";
import { fetchLatestMeasurements } from "../api/measurements.js";
import { STATUS, TYPES, fmt, sensorStatus, canEditSensors } from "../lib/domain.js";
import { updateSensorDetails } from "../lib/sensor-management.js";
import { getIsometricScene } from "../lib/isometric.js";
import { Badge, PageIntro, Modal, ActionsMenu, SelectionBar } from "../components/Common.jsx";
import IsometricMap from "../components/IsometricMap.jsx";
import HistoryChart from "../components/HistoryChart.jsx";
const blankEdit = { id:"", displayName:"", zone:"", x:50, y:50 };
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
  const [editor,setEditor] = useState(null);
  const [form,setForm] = useState(blankEdit);
  const [error,setError] = useState("");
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
  const openEditor = (sensor,mode) => { setEditor({ sensorId:sensor.id,mode }); setForm({ id:sensor.id,displayName:sensor.displayName || "",zone:sensor.zone,x:sensor.location?.x ?? 50,y:sensor.location?.y ?? 50 }); setError(""); };
  function saveEdit(event) {event.preventDefault(); const next = structuredClone(data); const result = updateSensorDetails(next,editor.sensorId,{id:form.id,displayName:form.displayName,zone:form.zone,location:{x:form.x,y:form.y}});if(!result.ok) return setError(result.error);setData(next);setSelected(prev=>prev.map(id=>id===editor.sensorId?result.sensor.id:id));setEditor(null);notify(`Sensor ${result.sensor.id} gewijzigd (demo).`);}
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
      <div className="table-responsive"><table className="table align-middle mb-0"><caption className="visually-hidden">Demo-sensorwaarden en statussen</caption><thead><tr><th><input className="form-check-input row-check" type="checkbox" aria-label="Alle gefilterde sensoren selecteren" checked={allSelected} onChange={e=>selectVisible(e.target.checked)}/></th><th>Sensor</th><th>Kas</th><th>Zone</th><th>Gewas</th><th>Type</th><th>Meetwaarde</th><th>Status</th><th>Verbinding</th><th>Laatste meting</th><th>Acties</th></tr></thead><tbody>{rows.map(s=>{const state=sensorStatus(s,data.zones);return <tr key={s.id}><td><input className="form-check-input row-check" type="checkbox" aria-label={`Selecteer sensor ${s.id}`} checked={selected.includes(s.id)} onChange={e=>setSelected(prev=>e.target.checked?[...new Set([...prev,s.id])]:prev.filter(x=>x!==s.id))}/></td><td>{s.id}</td><td>{data.zones[s.zone]?.greenhouse||"Kas onbekend"}</td><td>Zone {s.zone}</td><td>{data.zones[s.zone]?.crop||"—"}</td><td>{TYPES[s.type]?.label||s.type}</td><td>{s.online ? `${fmt(s.value,TYPES[s.type]?.decimals)} ${TYPES[s.type]?.unit}` : "—"}</td><td><Badge type={state}>{STATUS[state][0]}</Badge></td><td><Badge type={s.online?"good":"offline"}>{s.online?"Online":"Offline"}</Badge></td><td>{s.online?new Date(s.updated).toLocaleTimeString("nl-NL",{hour:"2-digit",minute:"2-digit"}):"Geen actuele data"}</td><td><ActionsMenu label={`Acties voor sensor ${s.id}`} actions={[{label:"Inzien",onClick:()=>openEditor(s,"view")},...(canEditSensors(data.role)?[{label:"Wijzigen",onClick:()=>openEditor(s,"edit") }]:[])]}/></td></tr>;})}</tbody></table></div>{!rows.length&&<p className="hint mt-3">Geen sensoren gevonden.</p>}
    </section></>}
    {editor && <Modal title={`Sensor ${editor.sensorId} ${editor.mode==="edit"?"wijzigen":"inzien"}`} onClose={()=>setEditor(null)}><form onSubmit={saveEdit}><div className="modal-body"><p className="hint">{editor.mode==="edit"?"Wijzigingen worden lokaal als demo bewaard.":"Opgeslagen sensorgegevens."}</p><div className="row g-3"><div className="col-md-6"><label className="form-label">Sensoridentificatie<input className="form-control" value={form.id} disabled={editor.mode!=="edit"} onChange={e=>setForm({...form,id:e.target.value})} required maxLength={50}/></label></div><div className="col-md-6"><label className="form-label">Sensornaam<input className="form-control" value={form.displayName} disabled={editor.mode!=="edit"} onChange={e=>setForm({...form,displayName:e.target.value})} maxLength={40}/></label></div><div className="col-md-6"><label className="form-label">Zone<select className="form-select" value={form.zone} disabled={editor.mode!=="edit"} onChange={e=>setForm({...form,zone:e.target.value})}>{Object.keys(data.zones).map(z=><option key={z} value={z}>Zone {z}</option>)}</select></label></div><div className="col-md-6"><label className="form-label">Kas<input className="form-control" readOnly value={data.zones[form.zone]?.greenhouse||""}/></label></div>{["x","y"].map(axis=><div className="col-md-6" key={axis}><label className="form-label">Sensorpositie {axis.toUpperCase()} (%)<input type="number" min="0" max="100" step="any" required className="form-control" disabled={editor.mode!=="edit"} value={form[axis]} onChange={e=>setForm({...form,[axis]:e.target.value})}/></label></div>)}</div>{error&&<p className="text-danger mt-3" role="alert">{error}</p>}</div><div className="modal-footer"><button className="btn btn-choice" type="button" onClick={()=>setEditor(null)}>Sluiten</button>{editor.mode==="edit" && <button className="btn btn-green" type="submit">Opslaan</button>}</div></form></Modal>}
  </main>;
}
