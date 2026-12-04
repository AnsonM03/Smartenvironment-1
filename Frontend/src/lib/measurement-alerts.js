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
        const groupResolution = handling[resolutionKey(alert)];
        const alertTime = timestamp(alert.timestampUtc);
        const resolvedThrough = timestamp(groupResolution?.resolvedThrough);
        const groupResolved = alertTime !== null
            && resolvedThrough !== null
            && alertTime <= resolvedThrough;
        const explicitUpdate = timestamp(saved?.updatedAt || saved?.resolvedAt);
        const groupResolvedAt = timestamp(groupResolution?.resolvedAt);
        const updatedAfterGroupResolution = ["open", "working"].includes(saved?.state)
            && explicitUpdate !== null
            && groupResolvedAt !== null
            && explicitUpdate > groupResolvedAt;
        const resolvedByGroup = groupResolved && !updatedAfterGroupResolution;
        const state = resolvedByGroup
            ? "resolved"
            : ["open", "working", "resolved"].includes(saved?.state) ? saved.state : "open";
        const resolvedAt = state === "resolved"
            ? resolvedByGroup ? groupResolution.resolvedAt : saved?.resolvedAt
            : null;
        return { ...alert, state, resolvedAt };
    });
}

function timestamp(value) {
    const parsed = Date.parse(value ?? "");
    return Number.isFinite(parsed) ? parsed : null;
}

function resolutionKey(alert) {
    return `series-resolution:${JSON.stringify([alert.deviceId, alert.measurementType])}`;
}

function sameSeries(first, second) {
    return first.deviceId === second.deviceId
        && first.measurementType === second.measurementType;
}

export function updateAlertHandling(alerts, handling, ids, state, now = new Date().toISOString()) {
    if (!["open", "working", "resolved"].includes(state)) return handling;
    const selected = alerts.filter(alert => ids.includes(alert.id));
    if (!selected.length) return handling;

    const next = { ...handling };
    for (const alert of selected) {
        const alertTime = timestamp(alert.timestampUtc);
        if (state === "resolved" && alertTime !== null) {
            const key = resolutionKey(alert);
            const previousCutoff = timestamp(next[key]?.resolvedThrough);
            const cutoff = Math.max(alertTime, previousCutoff ?? alertTime);
            next[key] = {
                resolvedThrough: new Date(cutoff).toISOString(),
                resolvedAt: now,
            };

            for (const older of alerts) {
                const olderTime = timestamp(older.timestampUtc);
                if (sameSeries(alert, older) && olderTime !== null && olderTime <= cutoff) {
                    next[older.id] = { state: "resolved", resolvedAt: now, updatedAt: now };
                }
            }
        }

        next[alert.id] = {
            state,
            resolvedAt: state === "resolved" ? now : null,
            updatedAt: now,
        };
    }

    return next;
}

export function sortAlertsNewestFirst(alerts) {
    return [...alerts].sort((first, second) =>
        (timestamp(second.timestampUtc) ?? 0) - (timestamp(first.timestampUtc) ?? 0)
    );
}

export function paginateAlerts(alerts, page, pageSize = 10) {
    const start = (page - 1) * pageSize;
    return alerts.slice(start, start + pageSize);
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
