import { TYPES, fmt } from "../lib/domain.js";

function hasValue(row, metric) {
    return (
        typeof row[metric] === "number" &&
        Number.isFinite(row[metric])
    );
}

export default function DatabaseChart({ rows, metric }) {
    const spec = TYPES[metric];
    const valid = rows.filter(row => hasValue(row, metric));

    if (!valid.length) {
        return (
            <p role="status">
                Geen {spec.label.toLowerCase()} beschikbaar
                in deze periode.
            </p>
        );
    }

    const values = valid.map(row => row[metric]);
    const min = Math.min(...values);
    const max = Math.max(...values);
    const padding = (max - min || 1) * 0.15;

    const start = Date.parse(rows[0].timestampUtc);
    const duration =
        Date.parse(rows.at(-1).timestampUtc) - start;

    const x = row =>
        duration
            ? 65 +
            ((Date.parse(row.timestampUtc) - start) / duration) *
            800
            : 465;

    const y = value =>
        240 -
        ((value - min + padding) /
            (max - min + padding * 2)) *
        210;

    const missing = rows.length - valid.length;
    const ticks = [...new Set([min, max])];

    return (
        <article className="metric-chart">
            <h3>
                {spec.label} ({spec.unit})
            </h3>

            {missing > 0 && (
                <p role="status">
                    {missing} ontbrekende meetwaarden.
                    De grafieklijn is daar onderbroken.
                </p>
            )}

            <div className="react-plot-scroll">
                <svg
                    className="history-chart"
                    viewBox="0 0 900 290"
                    role="img"
                    aria-label={`${spec.label} in ${spec.unit}`}
                >
                    {ticks.map(value => (
                        <g key={value}>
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

                    {rows.slice(1).map((row, index) => {
                        const previous = rows[index];

                        if (
                            !hasValue(row, metric) ||
                            !hasValue(previous, metric)
                        ) {
                            return null;
                        }

                        return (
                            <line
                                key={row.id ?? index}
                                x1={x(previous)}
                                y1={y(previous[metric])}
                                x2={x(row)}
                                y2={y(row[metric])}
                                stroke={spec.color}
                                strokeWidth="3"
                            />
                        );
                    })}

                    {valid.map((row, index) => (
                        <circle
                            key={row.id ?? index}
                            cx={x(row)}
                            cy={y(row[metric])}
                            r="4"
                            fill={spec.color}
                            tabIndex="0"
                            aria-label={`${new Date(
                                row.timestampUtc
                            ).toLocaleString("nl-NL")}, ${row[metric]
                                } ${spec.unit}`}
                        >
                            <title>
                                {new Date(
                                    row.timestampUtc
                                ).toLocaleString("nl-NL")}
                                {" · "}
                                {row[metric]} {spec.unit}
                            </title>
                        </circle>
                    ))}

                    {[rows[0], rows.at(-1)].map((row, index) => (
                        <text
                            key={index}
                            x={index ? 865 : 65}
                            y="275"
                            textAnchor={index ? "end" : "start"}
                            fill="currentColor"
                            fontSize="12"
                        >
                            {new Date(
                                row.timestampUtc
                            ).toLocaleString("nl-NL")}
                        </text>
                    ))}
                </svg>
            </div>
        </article>
    );
}