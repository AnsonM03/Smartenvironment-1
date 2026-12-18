import { useCallback, useEffect, useState } from "react";
import { useApp } from "../context/AppContext.jsx";

async function getJson(path, signal) {
    const response = await fetch(path, { signal });

    if (!response.ok) {
        throw new Error(`Ophalen mislukt: HTTP ${response.status}`);
    }

    return response.json();
}

export default function useMeasurements({ includeHistory = true } = {}) {
    const { data: sharedData } = useApp();
    const [catalog, setCatalog] = useState({ devices: [] });

    const [deviceId, setDeviceId] = useState("");
    const [result, setResult] = useState(null);
    const [catalogError, setCatalogError] = useState("");
    const [catalogLoading, setCatalogLoading] = useState(true);
    const [revision, setRevision] = useState(0);

    const refresh = useCallback(() => {
        setRevision(value => value + 1);
    }, []);

    useEffect(() => {
        const controller = new AbortController();

        setCatalogLoading(true);
        setCatalogError("");

        getJson("/api/metingen/catalogus", controller.signal)
            .then(data => {
                if (controller.signal.aborted) return;

                setCatalog({ devices: data.devices });

                setDeviceId(current =>
                    data.devices.some(device => device.id === current)
                        ? current
                        : data.devices[0]?.id ?? ""
                );
            })
            .catch(error => {
                if (!controller.signal.aborted) {
                    setCatalogError(error.message);
                }
            })
            .finally(() => {
                if (!controller.signal.aborted) {
                    setCatalogLoading(false);
                }
            });

        return () => controller.abort();
    }, [revision]);

    useEffect(() => {
        if (!deviceId || !includeHistory) return;

        const controller = new AbortController();

        getJson(
            `/api/metingen/${encodeURIComponent(deviceId)}`,
            controller.signal
        )
            .then(data => {
                if (controller.signal.aborted) return;

                const rows = data
                    .filter(row =>
                        Number.isFinite(Date.parse(row.timestampUtc))
                    )
                    .sort(
                        (a, b) =>
                            Date.parse(a.timestampUtc) -
                            Date.parse(b.timestampUtc)
                    );

                setResult({ deviceId, revision, rows });
            })
            .catch(error => {
                if (!controller.signal.aborted) {
                    setResult({
                        deviceId,
                        revision,
                        error: error.message,
                    });
                }
            });

        return () => controller.abort();
    }, [deviceId, revision, includeHistory]);

    const current =
        result?.deviceId === deviceId &&
            result?.revision === revision
            ? result
            : null;

    return {
        devices: catalog.devices,
        zones: Object.values(sharedData.zones),
        deviceId,
        setDeviceId,
        rows: current?.rows ?? [],
        loading: catalogLoading || Boolean(deviceId && includeHistory && !current),
        error: catalogError || current?.error || "",
        refresh,
    };
}