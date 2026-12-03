import { measurementStatus } from "./domain.js";

const alertInfo = {
    missing: {
        level: "offline",
        title: "Meetgegevens ontbreken",
        description: "Voor dit meettype is geen meting beschikbaar in de database.",
    },
    stale: {
        level: "stale",
        title: "Meting verouderd",
        description: "De laatste opgeslagen meting is volgens de backend te oud om als actueel te tonen.",
    },
};

// Alleen de door de backend vastgestelde problemen leveren een melding op.
export function buildMeasurementAlerts(readings, zones = {}) {
    return readings.flatMap(row => {
        const zone = zones[row.zoneName];
        const level = measurementStatus(row, zone);
        const info = level === "danger" || level === "warning"
            ? {
                level, title: level === "danger" ? "Waarde buiten grenswaarde" : "Waarde buiten streefgebied",
                description: "De opgeslagen meetwaarde valt buiten de ingestelde waarden van deze zone."
            }
            : level === "stale" ? alertInfo.stale : level === "offline" ? alertInfo.missing : null;
        if (!info) return [];
        return [{
            ...info,
            id: JSON.stringify([row.deviceId, row.measurementType, level, row.timestampUtc]),
            deviceId: row.deviceId,
            sensorName: row.sensorName,
            measurementType: row.measurementType,
            value: row.value,
            unit: row.unit,
            timestampUtc: row.timestampUtc,
            greenhouseName: row.greenhouseName,
            zoneName: row.zoneName,
            staleAfterMinutes: row.staleAfterMinutes,
            limits: zone?.limits?.[row.measurementType],
        }];
    });
}

export function withHandling(alerts, handling) {
    return alerts.map(alert => {
        const saved = handling[alert.id];
        const state = ["open", "working", "resolved"].includes(saved?.state)
            ? saved.state : "open";
        return { ...alert, state, resolvedAt: state === "resolved" ? saved?.resolvedAt : null };
    });
}


// Meldingen ontstaan uit de door de backend beoordeelde datakwaliteit.
export function describeAlert(alert) {
    if (alert.level === "warning" || alert.level === "danger") {
        const danger = alert.level === "danger";
        const low = alert.limits?.[danger ? 0 : 1];
        const high = alert.limits?.[danger ? 3 : 2];
        const label = value => value == null || String(value).trim() === "" || !Number.isFinite(Number(value))
            ? "Niet ingesteld" : `${Number(value).toLocaleString("nl-NL")} ${alert.unit}`;
        return {
            cause: danger ? "De meetwaarde valt buiten de minimum- of maximumgrens van deze zone."
                : "De meetwaarde valt buiten het ingestelde streefgebied van deze zone.",
            severity: danger ? "Gevaar: grenswaarde overschreden" : "Waarschuwing: buiten streefgebied",
            threshold: `${danger ? "Zonegrenzen" : "Streefgebied"}: ${label(low)} tot ${label(high)}.`,
        };
    }
    const minutes = alert.staleAfterMinutes;
    const knownThreshold = typeof minutes === "number"
        && Number.isFinite(minutes) && minutes > 0;
    if (alert.level === "stale") {
        return {
            cause: "De laatste opgeslagen meting is ouder dan de toegestane meetleeftijd.",
            severity: "Waarschuwing: verouderde gegevens",
            threshold: knownThreshold
                ? `Maximale meetleeftijd: ${minutes.toLocaleString("nl-NL")} minuten.`
                : "De backend heeft de maximale meetleeftijd niet doorgegeven.",
        };
    }
    return {
        cause: "Voor dit meettype ontbreekt een geldige opgeslagen meetwaarde.",
        severity: "Waarschuwing: ontbrekende gegevens",
        threshold: "Er wordt een beschikbare meetwaarde verwacht.",
    };
}
