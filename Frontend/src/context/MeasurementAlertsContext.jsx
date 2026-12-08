import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { fetchLatestMeasurements } from "../api/measurements.js";
import { buildMeasurementAlerts, updateAlertHandling, withHandling } from "../lib/measurement-alerts.js";
import { useApp } from "./AppContext.jsx";

const Context = createContext(null);
const STORAGE_KEY = "smart-greenhouse-database-alert-handling-v1";

function readHandling() {
    try {
        const value = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
        return value && typeof value === "object" && !Array.isArray(value) ? value : {};
    } catch {
        return {};
    }
}

export function MeasurementAlertsProvider({ children }) {
    // De verversingsvoorkeur wordt uit de algemene instellingen gelezen.
    const { data } = useApp();
    const [readings, setReadings] = useState([]);
    const [handling, setHandling] = useState(readHandling);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [fetchedAt, setFetchedAt] = useState(null);
    const activeRequest = useRef(null);

    const refresh = useCallback(async () => {
        activeRequest.current?.abort();
        const request = new AbortController();
        activeRequest.current = request;
        setLoading(true);
        setError("");

        try {
            const result = await fetchLatestMeasurements({ signal: request.signal });
            if (request.signal.aborted) return;
            setReadings(result);
            setFetchedAt(new Date().toISOString());
        } catch (requestError) {
            if (!request.signal.aborted) setError(requestError.message);
        } finally {
            if (!request.signal.aborted) setLoading(false);
        }
    }, []);

    useEffect(() => {
        refresh();
        return () => activeRequest.current?.abort();
    }, [refresh]);

    useEffect(() => {
        const seconds = Number(data.refreshInterval);
        if (!Number.isFinite(seconds) || seconds <= 0) return;
        const timer = setInterval(() => {
            if (!loading) refresh();
        }, seconds * 1000);
        return () => clearInterval(timer);
    }, [data.refreshInterval, loading, refresh]);

    const alerts = useMemo(
        () => withHandling(buildMeasurementAlerts(readings, data.zones), handling),
        [readings, handling, data.zones]
    );

    function update(ids, state) {
        if (state === "resolved") {
            const target = ids.length === 1
                ? "deze waarschuwing"
                : `deze ${ids.length} waarschuwingen`;
            if (!window.confirm(`Weet u zeker dat u ${target} wilt afhandelen?`)) return false;
        }

        const next = updateAlertHandling(alerts, handling, ids, state);
        if (next === handling) return false;
        // Meld een opslagfout aan de aanroeper voordat succes wordt getoond.
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
        setHandling(next);
        return true;
    }

    return <Context.Provider value={{
        alerts, loading, error, fetchedAt, refresh, update,
    }}>{children}</Context.Provider>;
}

export function useMeasurementAlerts() {
    const value = useContext(Context);
    if (!value) throw new Error("MeasurementAlertsProvider ontbreekt.");
    return value;
}
