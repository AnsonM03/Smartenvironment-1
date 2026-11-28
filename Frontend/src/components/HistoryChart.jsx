import { useState } from "react";
import { useDemo } from "../context/DemoContext.jsx";
import { TYPES, fmt } from "../lib/domain.js";

function Plot({ points, metric, onPoint, limits }) {
  const width = 900, height = 330;
  const pad = { left: 67, right: 30, top: 35, bottom: 56 };
  const values = points.map(p => Number(p.value)).filter(Number.isFinite);
  if (!values.length) return <p className="hint">Nog geen historische demo-metingen.</p>;
  let min = Math.min(...values, ...(limits ? [limits[0], limits[3]] : [])), max = Math.max(...values, ...(limits ? [limits[0], limits[3]] : []));
  const span = max - min || (metric === "pressure" ? 5 : 2);
  min -= span * .18; max += span * .18;
  const px = i => pad.left + i * (width-pad.left-pad.right) / Math.max(points.length - 1, 1);
  const py = n => pad.top + (max-n)/(max-min) * (height-pad.top-pad.bottom);
  const color = TYPES[metric].color;
  const path = points.map((p,i) => `${i ? "L" : "M"} ${px(i).toFixed(1)} ${py(p.value).toFixed(1)}`).join(" ");
  const area = `${path} L ${px(points.length-1)} ${height-pad.bottom} L ${pad.left} ${height-pad.bottom} Z`;
  const ticks = [...new Set([0, Math.floor((points.length-1)/2), points.length-1])];
  return <div className="react-plot-scroll"><svg className="history-chart react-history-chart" viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`${TYPES[metric].label} grafiek, ${points.length} meetpunten`}>
    {[0,1,2,3,4].map(i => { const val = max-(max-min)*i/4; const y = py(val); return <g key={i}><line x1={pad.left} y1={y} x2={width-pad.right} y2={y} stroke="var(--edge, #cdd7d0)" strokeWidth="1"/><text x={pad.left-12} y={y+4} textAnchor="end" fontSize="12" fill="var(--muted, #777)">{fmt(val,TYPES[metric].decimals)}</text></g>; })}
    {limits && <g aria-label="Grenswaarden"><line x1={pad.left} x2={width-pad.right} y1={py(limits[0])} y2={py(limits[0])} stroke="var(--danger, #ba5544)" strokeWidth="2" strokeDasharray="6 5"/><line x1={pad.left} x2={width-pad.right} y1={py(limits[3])} y2={py(limits[3])} stroke="var(--danger, #ba5544)" strokeWidth="2" strokeDasharray="6 5"/><text x={width-pad.right} y={py(limits[3])-9} fontSize="12" textAnchor="end" fill="var(--danger, #ba5544)">Bovengrens {fmt(limits[3], TYPES[metric].decimals)}</text><text x={width-pad.right} y={py(limits[0])+17} fontSize="12" textAnchor="end" fill="var(--danger, #ba5544)">Ondergrens {fmt(limits[0], TYPES[metric].decimals)}</text></g>}
    <path d={area} fill={color} fillOpacity=".10"/>
    {points.slice(1).map((p,i) => {const a=points[i];const state = !limits ? "good" : (p.value<limits[0]||p.value>limits[3])?"danger":(p.value<limits[1]||p.value>limits[2])?"warning":"good";const segmentColor=state==="good"?"var(--good, #367b56)":state==="danger"?"var(--danger, #bc463a)":"var(--warning, #b97821)";return <line key={`${i}-line`} x1={px(i)} y1={py(a.value)} x2={px(i+1)} y2={py(p.value)} stroke={segmentColor} strokeWidth="3" strokeLinecap="round"/>;})}
    {ticks.map(i => <text key={i} x={px(i)} y={height-17} fontSize="12" textAnchor={i===0?"start":i===points.length-1?"end":"middle"} fill="var(--muted, #777)">{new Date(points[i].time).toLocaleTimeString("nl-NL",{hour:"2-digit",minute:"2-digit"})}</text>)}
    {points.map((p,i) => <circle key={`${p.time}-${i}`} cx={px(i)} cy={py(p.value)} r="5" fill={color} stroke="var(--surface, white)" strokeWidth="2" tabIndex="0" role="button" aria-label={`${new Date(p.time).toLocaleString("nl-NL")}, ${fmt(p.value,TYPES[metric].decimals)} ${TYPES[metric].unit}`} onMouseEnter={() => onPoint(p)} onFocus={() => onPoint(p)} onClick={() => onPoint(p)} onKeyDown={e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onPoint(p); } }}/>) }
  </svg></div>;
}

export default function HistoryChart({ zone }) {
  const { data } = useDemo();
  const [metric,setMetric] = useState("temperature");
  const [selected,setSelected] = useState(null);
  const points = (zone === "all" ? data.history[metric] : data.historyByZone[zone]?.[metric])?.slice(-24) || [];
  const limits = zone === "all" ? null : data.zones[zone]?.limits?.[metric] || null;
  return <section className="panel history-panel mb-4"><div className="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-3"><div><h2>Historisch zone-overzicht</h2><p className="hint mb-0">Meetwaarden van {zone === "all" ? "alle zones" : `Zone ${zone}`} · laatste 24 meetpunten.</p></div><div className="chart-metric-controls" role="group" aria-label="Meetwaarde kiezen">{Object.entries(TYPES).map(([key,t]) => <button key={key} type="button" className={`metric-button btn btn-choice ${metric === key ? "active" : ""}`} aria-pressed={metric===key} onClick={() => {setMetric(key);setSelected(null);}}>{t.label}</button>)}</div></div>
    <div className="chart-wrap"><section className="zone-chart"><div className="zone-chart-heading"><h3>{zone === "all" ? "Alle zones" : `Zone ${zone}`}</h3><span className="hint">Laatste 24 meetpunten · demo</span></div><div className="chart-legend" aria-label="Legenda"><span><i className="legend-swatch legend-good"/>Optimaal</span><span><i className="legend-swatch legend-warning"/>Waarschuwing</span><span><i className="legend-swatch legend-danger"/>Gevaar</span>{limits && <span><i className="legend-swatch legend-threshold"/>Grenswaarden</span>}</div><div className="metric-chart-grid"><article className="metric-chart"><div className="metric-chart-title"><strong>{TYPES[metric].label}</strong><span className="hint">{TYPES[metric].unit}</span></div><Plot points={points} metric={metric} onPoint={setSelected} limits={limits}/></article></div></section></div>
    <div aria-live="polite" className="chart-detail">{selected ? `${new Date(selected.time).toLocaleString("nl-NL")} · ${TYPES[metric].label}: ${fmt(selected.value,TYPES[metric].decimals)} ${TYPES[metric].unit}` : "Selecteer een meetpunt voor de exacte waarde."}</div>
  </section>;
}
