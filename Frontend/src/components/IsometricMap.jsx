import { useState } from "react";
import { getIsometricScene, projectSensorToIsometric } from "../lib/isometric.js";
import { STATUS, TYPES, sensorStatus, fmt } from "../lib/domain.js";
import { useDemo } from "../context/DemoContext.jsx";
const pinColor = { good:"#367b56",warning:"#b97821",danger:"#bc463a",stale:"#7a8682",offline:"#65716d" };
export default function IsometricMap({ zone }) {
  const { data } = useDemo();
  const [selectedId,setSelectedId] = useState(null);
  const scene = getIsometricScene(data.zones[zone]);
  const sensors = data.sensors.filter(s => s.zone === zone);
  const selected = sensors.find(s => s.id === selectedId);
  return <section className="panel map-panel mb-4"><div className="d-flex justify-content-between gap-2 flex-wrap align-items-center mb-3"><h2>Sensoren in de kas</h2><span className="hint">Zone {zone}</span></div>
    {scene ? <div className="sensor-iso-view" role="region" aria-label={`Isometrische ${scene.name}`}><svg viewBox="0 0 1000 760" role="img" aria-label={`${scene.name} met aanklikbare sensoren`}><image href={scene.image} width="1000" height="760"/>
      <g aria-label="Sensoren in de kas">{sensors.map(sensor => { const point = projectSensorToIsometric(sensor.location,scene); if (!point) return null; const state = sensorStatus(sensor,data.zones); return <g key={sensor.id} className={`iso-sensor-pin ${selectedId===sensor.id?"selected":""}`} transform={`translate(${point.x} ${point.y})`} role="button" tabIndex="0" aria-label={`Sensor ${sensor.id} · ${STATUS[state][0]}`} onClick={() => setSelectedId(sensor.id)} onMouseEnter={() => setSelectedId(sensor.id)} onKeyDown={e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();setSelectedId(sensor.id);}}} onFocus={() => setSelectedId(sensor.id)}>
        <title>{sensor.displayName || sensor.id} – {STATUS[state][0]}</title><path d="M0 -8 V-43" fill="none" stroke="#2d4641" strokeWidth="4" opacity=".72"/><circle cx="0" cy="-46" r="24" className="iso-pin-halo" fill="#fff" fillOpacity=".52"/><circle cy="-46" r="15" className="iso-pin-dot" fill={pinColor[state]} stroke="#fff" strokeWidth="5" strokeDasharray={state === "offline" ? "3 3" : undefined}/><rect x="-55" y="-93" rx="8" width="110" height="30" fill="#233f37" className="iso-pin-label"/><text x="0" y="-73" textAnchor="middle" fill="#fff" className="iso-pin-label" fontWeight="700" fontSize="14">{sensor.displayName || sensor.id}</text>
      </g>; })}</g>
    </svg></div> : <div className="sensor-iso-placeholder" role="status">Geen isometrische kas beschikbaar voor deze zone.</div>}
    <p className="hint map-view-hint">Isometrische conceptweergave (niet op schaal). Sensorposities volgen de opgeslagen X- en Y-coördinaten.</p>
    <div className="sensor-map-legend" aria-label="Legenda sensorstatus">{Object.entries(STATUS).map(([key,[label]]) => <span key={key}><i className={`legend-dot legend-${key}`}/> {label}</span>)}</div>
    <aside className="sensor-map-detail mt-3" aria-live="polite">{selected ? <><strong>{selected.displayName || selected.id}</strong><span>{selected.id} · {TYPES[selected.type].label} · {selected.online ? `${fmt(selected.value, TYPES[selected.type].decimals)} ${TYPES[selected.type].unit}` : "Geen actuele data"} · {STATUS[sensorStatus(selected,data.zones)][0]} · {selected.online?"Online":"Offline"}</span></> : <span className="hint">Selecteer een sensor op de kas.</span>}</aside>
  </section>;
}
