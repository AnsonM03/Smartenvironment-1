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
export function buildMeasurementAlerts(readings) {
    return readings.flatMap(row => {
        const info = alertInfo[row.status];
        if (!info) return [];
        return [{
            ...info,
            id: JSON.stringify([row.deviceId, row.measurementType, row.status, row.timestampUtc]),
            deviceId: row.deviceId,
            sensorName: row.sensorName,
            measurementType: row.measurementType,
            value: row.value,
            unit: row.unit,
            timestampUtc: row.timestampUtc,
            greenhouseName: row.greenhouseName,
            zoneName: row.zoneName,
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
