import { useState } from "react";
import { TYPES, fmt } from "../lib/domain.js";

const isNumber = value => typeof value === "number" && Number.isFinite(value);
const limitNumber = value => value == null || String(value).trim() === "" || !Number.isFinite(Number(value)) ? null : Number(value);
const timeLabel = value => new Date(value).toLocaleString("nl-NL", { timeZone: "Europe/Amsterdam" });

export default function DatabaseChart({ rows, metric, limits }) {
    const [selected, setSelected] = useState(null);
    const spec = TYPES[metric];
    const ordered = [...rows].filter(row => Number.isFinite(Date.parse(row.timestampUtc)))
        .sort((a, b) => Date.parse(a.timestampUtc) - Date.parse(b.timestampUtc));
    const valid = ordered.filter(row => isNumber(row[metric]));
    if (!valid.length) return <p role="status">Geen {spec.label.toLowerCase()} beschikbaar in deze periode.</p>;

    const low = limitNumber(limits?.[0]);
    const high = limitNumber(limits?.[3]);
    const goodLow = limitNumber(limits?.[1]);
    const goodHigh = limitNumber(limits?.[2]);
    const values = [...valid.map(row => row[metric]), ...[low, high].filter(value => value !== null)];
    const min = Math.min(...values), max = Math.max(...values);
    const padding = (max - min || 1) * .15;
    const start = Date.parse(ordered[0].timestampUtc);
    const duration = Date.parse(ordered.at(-1).timestampUtc) - start;
    const x = row => duration ? 65 + (Date.parse(row.timestampUtc) - start) / duration * 800 : 465;
    const y = value => 240 - (value - min + padding) / (max - min + padding * 2) * 210;
    const color = value => (low !== null && value < low) || (high !== null && value > high)
        ? "var(--danger)" : (goodLow !== null && value < goodLow) || (goodHigh !== null && value > goodHigh)
            ? "var(--warning)" : "var(--good)";
    const missing = ordered.length - valid.length;
    // Een expliciete pauzedrempel voor de weergave; geen aanname over het sensorinterval.
    const gapMs = 15 * 60 * 1000;
    const gaps = ordered.slice(1).filter((row, i) => Date.parse(row.timestampUtc) - Date.parse(ordered[i].timestampUtc) > gapMs).length;
    const ticks = Array.from({ length: 5 }, (_, i) => min + (max - min || 1) * i / 4);
    const active = selected && valid.find(row => row === selected);

    return <article className="metric-chart">
        <h3>{spec.label} ({spec.unit})</h3>
        <p className="hint">Groen: binnen streefgebied · Oranje: buiten streefgebied · Rood: buiten zonegrens.
            {low === null && high === null && " Geen minimum- of maximumgrenzen ingesteld."}
            {" "}Pauzes langer dan 15 minuten worden als onderbreking getoond.</p>
        {(missing > 0 || gaps > 0) && <p role="status">{missing} ontbrekende meetwaarden · {gaps} tijdsonderbrekingen. De grafieklijn is daar onderbroken.</p>}
        <div className="react-plot-scroll">
            <svg className="history-chart" viewBox="0 0 900 290" role="group" aria-label={`${spec.label} in ${spec.unit}; selecteer een meetpunt voor details`}>
                {ticks.map((value, i) => <g key={i}>
                    <line x1="65" x2="865" y1={y(value)} y2={y(value)} stroke="var(--edge)" />
                    <text x="58" y={y(value) + 4} textAnchor="end" fill="currentColor" fontSize="12">{fmt(value, spec.decimals)}</text>
                </g>)}
                {[low, high].map((value, i) => value !== null && <g key={i}>
                    <line x1="65" x2="865" y1={y(value)} y2={y(value)} stroke="var(--danger)" strokeDasharray="6 5" />
                    <text x="865" y={y(value) - 5} textAnchor="end" fill="currentColor" fontSize="11">{i ? "Maximum" : "Minimum"}: {fmt(value, spec.decimals)} {spec.unit}</text>
                </g>)}
                {ordered.slice(1).map((row, i) => {
                    const prev = ordered[i];
                    if (!isNumber(row[metric]) || !isNumber(prev[metric]) || Date.parse(row.timestampUtc) - Date.parse(prev.timestampUtc) > gapMs) return null;
                    return <line key={i} x1={x(prev)} y1={y(prev[metric])} x2={x(row)} y2={y(row[metric])} stroke={color(row[metric])} strokeWidth="2.5" />;
                })}
                {valid.map((row, i) => <circle key={row.id ?? i} cx={x(row)} cy={y(row[metric])} r={active === row ? 7 : 5}
                    fill={color(row[metric])} stroke="var(--surface)" strokeWidth="2" tabIndex={0} role="button"
                    aria-label={`${timeLabel(row.timestampUtc)}, ${fmt(row[metric], spec.decimals)} ${spec.unit}`}
                    onMouseEnter={() => setSelected(row)} onFocus={() => setSelected(row)} onClick={() => setSelected(row)}
                    onKeyDown={event => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); setSelected(row); } }}>
                    <title>{timeLabel(row.timestampUtc)} · {fmt(row[metric], spec.decimals)} {spec.unit}</title>
                </circle>)}
                {[ordered[0], ordered.at(-1)].map((row, i) => <text key={i} x={i ? 865 : 65} y="275" textAnchor={i ? "end" : "start"} fill="currentColor" fontSize="12">{timeLabel(row.timestampUtc)}</text>)}
            </svg>
        </div>
        <div className="chart-detail mt-3" aria-live="polite">
            {active ? <p><strong>{spec.label}: {fmt(active[metric], spec.decimals)} {spec.unit}</strong>{" · "}{timeLabel(active.timestampUtc)}</p>
                : <p className="hint">Selecteer een meetpunt met je muis of toetsenbord om de meetwaarde en meettijd te bekijken.</p>}
        </div>
    </article>;
}
