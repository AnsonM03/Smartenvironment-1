
import { useState } from "react";
import { TYPES, fmt } from "../lib/domain.js";

const isNumber = value =>
    typeof value === "number" && Number.isFinite(value);

const limitNumber = value =>
    value == null || String(value).trim() === "" || !Number.isFinite(Number(value))
        ? null
        : Number(value);

const timeLabel = value =>
    new Date(value).toLocaleString("nl-NL", {
        timeZone: "Europe/Amsterdam"
    });

export default function DatabaseChart({ rows, metric, limits }) {
    const [selectedTimestamp, setSelectedTimestamp] = useState(null);

    const spec = TYPES[metric];

    const ordered = [...rows]
        .filter(row => Number.isFinite(Date.parse(row.timestampUtc)))
        .sort((a, b) =>
            Date.parse(a.timestampUtc) - Date.parse(b.timestampUtc)
        );

    const validRows = ordered.filter(row => isNumber(row[metric]));

    // Opeenvolgende metingen met dezelfde weergegeven waarde samenvoegen.
    const valid = validRows.reduce((groups, row) => {
        const previous = groups.at(-1);
        const sameDisplayedValue = previous
            && fmt(previous[metric], spec.decimals) === fmt(row[metric], spec.decimals);

        if (sameDisplayedValue) {
            groups[groups.length - 1] = {
                ...row,
                count: previous.count + 1,
                startTimestampUtc: previous.startTimestampUtc,
                endTimestampUtc: row.timestampUtc
            };
        } else {
            groups.push({
                ...row,
                count: 1,
                startTimestampUtc: row.timestampUtc,
                endTimestampUtc: row.timestampUtc
            });
        }

        return groups;
    }, []);

    if (!valid.length) {
        return (
            <p role="status">
                Geen {spec.label.toLowerCase()} beschikbaar in deze periode.
            </p>
        );
    }

    const low = limitNumber(limits?.[0]);
    const high = limitNumber(limits?.[3]);
    const goodLow = limitNumber(limits?.[1]);
    const goodHigh = limitNumber(limits?.[2]);

    const values = [
        ...valid.map(row => row[metric]),
        ...[low, high].filter(value => value !== null)
    ];

    const min = Math.min(...values);
    const max = Math.max(...values);
    const padding = (max - min || 1) * 0.15;

    // Meetpunten krijgen altijd een gelijke horizontale afstand.
    const x = index =>
        valid.length === 1
            ? 465
            : 65 + (index / (valid.length - 1)) * 800;

    const y = value =>
        240 - (value - min + padding) /
        (max - min + padding * 2) * 210;

    const color = value =>
        (low !== null && value < low) || (high !== null && value > high)
            ? "var(--danger)"
            : (goodLow !== null && value < goodLow) ||
                (goodHigh !== null && value > goodHigh)
                ? "var(--warning)"
                : "var(--good)";

    const ticks = Array.from(
        { length: 5 },
        (_, i) => min + (max - min || 1) * i / 4
    );

    const activeIndex = selectedTimestamp
        ? valid.findIndex(row => row.timestampUtc === selectedTimestamp)
        : -1;

    const active = activeIndex >= 0 ? valid[activeIndex] : null;

    // Positie van de tooltip boven het geselecteerde meetpunt.
    const tooltipX = active
        ? Math.max(5, Math.min(x(activeIndex) - 125, 645))
        : 0;

    const tooltipY = active
        ? Math.max(5, y(active[metric]) - 90)
        : 0;

    return (
        <article className="metric-chart">
            <h3>{spec.label} ({spec.unit})</h3>

            <p className="hint">
                Groen: binnen streefgebied · Oranje: buiten streefgebied ·
                Rood: buiten zonegrens.
                {low === null && high === null &&
                    " Geen minimum- of maximumgrenzen ingesteld."}
            </p>

            <div className="react-plot-scroll">
                <svg
                    className="history-chart"
                    viewBox="0 0 900 290"
                    role="group"
                    aria-label={`${spec.label} in ${spec.unit}; selecteer een meetpunt voor details`}
                >
                    {ticks.map((value, i) => (
                        <g key={i}>
                            <line
                                x1="65"
                                x2="865"
                                y1={y(value)}
                                y2={y(value)}
                                stroke="var(--edge)"
                            />
                            <text
                                x="58"
                                y={y(value) + 4}
                                textAnchor="end"
                                fill="currentColor"
                                fontSize="12"
                            >
                                {fmt(value, spec.decimals)}
                            </text>
                        </g>
                    ))}

                    {[low, high].map((value, i) =>
                        value !== null && (
                            <g key={i}>
                                <line
                                    x1="65"
                                    x2="865"
                                    y1={y(value)}
                                    y2={y(value)}
                                    stroke="var(--danger)"
                                    strokeDasharray="6 5"
                                />
                                <text
                                    x="865"
                                    y={y(value) - 5}
                                    textAnchor="end"
                                    fill="currentColor"
                                    fontSize="11"
                                >
                                    {i ? "Maximum" : "Minimum"}:{" "}
                                    {fmt(value, spec.decimals)} {spec.unit}
                                </text>
                            </g>
                        )
                    )}

                    {/* Verbind alle geldige meetpunten, ongeacht tijdsverschil. */}
                    {valid.slice(1).map((row, i) => {
                        const previous = valid[i];

                        return (
                            <line
                                key={row.id ?? i}
                                x1={x(i)}
                                y1={y(previous[metric])}
                                x2={x(i + 1)}
                                y2={y(row[metric])}
                                stroke={color(row[metric])}
                                strokeWidth="2.5"
                            />
                        );
                    })}

                    {/* Meetpunten */}
                    {valid.map((row, i) => (
                        <circle
                            key={row.id ?? i}
                            cx={x(i)}
                            cy={y(row[metric])}
                            r={active === row ? 7 : 5}
                            fill={color(row[metric])}
                            stroke="var(--surface)"
                            strokeWidth="2"
                            tabIndex={0}
                            role="button"
                            aria-label={`${fmt(row[metric], spec.decimals)} ${spec.unit}, ${row.count} metingen, van ${timeLabel(row.startTimestampUtc)} tot ${timeLabel(row.endTimestampUtc)}`}
                            onMouseEnter={() => setSelectedTimestamp(row.timestampUtc)}
                            onMouseLeave={() => setSelectedTimestamp(null)}
                            onFocus={() => setSelectedTimestamp(row.timestampUtc)}
                            onBlur={() => setSelectedTimestamp(null)}
                            onClick={() => setSelectedTimestamp(row.timestampUtc)}
                            onKeyDown={event => {
                                if (event.key === "Enter" || event.key === " ") {
                                    event.preventDefault();
                                    setSelectedTimestamp(row.timestampUtc);
                                }
                            }}
                        />
                    ))}

                    {/* Tooltip boven het actieve meetpunt */}
                    {active && (
                        <g
                            pointerEvents="none"
                            className="chart-tooltip"
                        >
                            <rect
                                x={tooltipX}
                                y={tooltipY}
                                width="250"
                                height="84"
                                rx="7"
                                fill="var(--surface)"
                                stroke="var(--edge)"
                                strokeWidth="1"
                            />

                            <text
                                x={tooltipX + 125}
                                y={tooltipY + 16}
                                textAnchor="middle"
                                fill="currentColor"
                                fontSize="10"
                            >
                                Van: {timeLabel(active.startTimestampUtc)}
                            </text>

                            <text
                                x={tooltipX + 125}
                                y={tooltipY + 33}
                                textAnchor="middle"
                                fill="currentColor"
                                fontSize="10"
                            >
                                Tot: {timeLabel(active.endTimestampUtc)}
                            </text>

                            <text
                                x={tooltipX + 125}
                                y={tooltipY + 50}
                                textAnchor="middle"
                                fill="currentColor"
                                fontSize="10"
                            >
                                {active.count} metingen
                            </text>

                            <text
                                x={tooltipX + 125}
                                y={tooltipY + 70}
                                textAnchor="middle"
                                fill="currentColor"
                                fontSize="12"
                                fontWeight="bold"
                            >
                                {fmt(active[metric], spec.decimals)} {spec.unit}
                            </text>
                        </g>
                    )}

                    {/* Begin- en einddatum */}
                    {[valid[0], valid.at(-1)].map((row, i) => (
                        <text
                            key={i}
                            x={i ? 865 : 65}
                            y="275"
                            textAnchor={i ? "end" : "start"}
                            fill="currentColor"
                            fontSize="12"
                        >
                            {timeLabel(row.timestampUtc)}
                        </text>
                    ))}
                </svg>
            </div>
        </article>
    );
}
