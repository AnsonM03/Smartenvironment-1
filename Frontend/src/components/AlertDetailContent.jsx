function numberLabel(value) {
    return Number(value).toLocaleString("nl-NL", { maximumFractionDigits: 4 });
}

function isValue(value) {
    return value != null && String(value).trim() !== "" && Number.isFinite(Number(value));
}

function limitLabel(value, unit) {
    return isValue(value) ? `${numberLabel(value)} ${unit}` : "Niet ingesteld";
}

export default function AlertDetailContent({
    alert, explanation, limits, greenhouseType, metricLabel, timeLabel, stateLabel,
}) {
    const valid = isValue(alert.value);
    const stale = alert.level === "stale";
    const rangeAlert = ["warning", "danger"].includes(alert.level);
    const minimum = limits?.[0];
    const maximum = limits?.[3];
    const hasRange = isValue(minimum) && isValue(maximum) && Number(minimum) < Number(maximum);
    const low = Number(minimum);
    const high = Number(maximum);
    const position = hasRange && valid
        ? Math.max(0, Math.min(100, (Number(alert.value) - low) / (high - low) * 100))
        : null;
    const outside = hasRange && valid && (Number(alert.value) < low || Number(alert.value) > high);

    return <div className="alert-detail-content">
        <div className="alert-detail-status">
            <span className={`status status-${stale ? "stale" : rangeAlert ? alert.level : "offline"}`}>
                {stale ? "Verouderde meting" : rangeAlert ? (alert.level === "danger" ? "Buiten grenswaarde" : "Buiten streefgebied") : "Meetgegevens ontbreken"}
            </span>
            <span className={`status status-${alert.state === "resolved" ? "good" : "warning"}`}>
                {stateLabel}
            </span>
        </div>

        <section className="alert-detail-cause" aria-label="Oorzaak en ernst">
            <span className="alert-detail-symbol" aria-hidden="true">!</span>
            <div>
                <h3>{explanation.severity}</h3>
                <p>{explanation.cause}</p>
                <p className="alert-detail-condition">{explanation.threshold}</p>
            </div>
        </section>

        <div className="alert-detail-grid">
            <section className="alert-detail-card alert-detail-reading" aria-label="Meetwaarde">
                <h3>{metricLabel}</h3>
                <p className={`alert-detail-value ${!valid ? "alert-detail-value-missing" : ""}`}>
                    {valid ? numberLabel(alert.value) : "Geen meetgegevens"}
                    {valid && <span>{alert.unit}</span>}
                </p>
                <p className="hint">
                    {stale ? "Laatst bekende waarde · verouderd" : valid ? "Opgeslagen meetwaarde" : "Er is geen geldige waarde beschikbaar"}
                </p>
                {!valid && <p className="hint">Eenheid: {alert.unit}</p>}
                <div className="alert-detail-measured-at">
                    <span>Meetmoment</span>
                    <strong>{timeLabel(alert.timestampUtc)}</strong>
                </div>
            </section>

            <section className="alert-detail-card" aria-label="Sensor en locatie">
                <h3>Sensor en locatie</h3>
                <dl className="alert-detail-facts">
                    <div><dt>Sensor</dt><dd>{alert.sensorName}</dd></div>
                    <div><dt>Meetpunt-ID</dt><dd className="alert-detail-device-id">{alert.deviceId}</dd></div>
                    <div><dt>Zone</dt><dd>{alert.zoneName || "Nog niet gekoppeld"}</dd></div>
                    {greenhouseType && <div><dt>Kastype</dt><dd>{greenhouseType}</dd></div>}
                </dl>
            </section>
        </div>

        <section className="alert-detail-card alert-detail-limits" aria-label="Ingestelde zonegrenzen">
            <div className="alert-detail-section-heading">
                <h3>Ingestelde zonegrenzen</h3>
                <span className="hint">{metricLabel} · {alert.unit}</span>
            </div>
            <div className="alert-detail-limit-grid">
                <div><span>Minimum · gevaar onder</span><strong>{limitLabel(minimum, alert.unit)}</strong></div>
                <div><span>Streefwaarde vanaf</span><strong>{limitLabel(limits?.[1], alert.unit)}</strong></div>
                <div><span>Streefwaarde tot en met</span><strong>{limitLabel(limits?.[2], alert.unit)}</strong></div>
                <div><span>Maximum · gevaar boven</span><strong>{limitLabel(maximum, alert.unit)}</strong></div>
            </div>

            {hasRange && position !== null && (
                <div className="alert-detail-range" role="img"
                    aria-label={`Laatst bekende waarde ${numberLabel(alert.value)} ${alert.unit}.
            Zonegrenzen ${limitLabel(minimum, alert.unit)} en ${limitLabel(maximum, alert.unit)}.
            ${outside ? "De laatst bekende waarde valt buiten deze grenzen." : "De laatst bekende waarde valt binnen deze grenzen."}`}>
                    <div className="alert-detail-range-track">
                        <span className={`alert-detail-range-marker ${outside ? "is-outside" : ""}`}
                            style={{ left: `${position}%` }} />
                    </div>
                    <div className="alert-detail-range-labels">
                        <span>{limitLabel(minimum, alert.unit)}</span>
                        <span>{limitLabel(maximum, alert.unit)}</span>
                    </div>
                    <p className="hint">
                        {outside
                            ? "De laatst bekende waarde valt buiten de zonegrenzen."
                            : "De laatst bekende waarde valt binnen de zonegrenzen."}
                        {stale && " Deze waarde is verouderd."}
                    </p>
                </div>
            )}
        </section>
    </div>;
}
