import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { store as original } from "../data/legacySeed.js";
import { refreshData } from "../lib/domain.js";
import { apiRequest } from "../api/client.js";
import { mapDatabaseZones } from "../lib/zone-settings.js";

const STORE_KEY = "smart-greenhouse-react-demo-v1";
const Context = createContext(null);
const fields = ["zones", "sensors", "users", "alerts", "history", "historyByZone", "theme", "notifications", "refreshInterval", "soundAlerts", "role", "lastUpdated"];
function initialValue() {
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem(STORE_KEY) || "null"); } catch { /* use initial values */ }
  const fallback = Object.fromEntries(fields.map(key => [key, structuredClone(original[key] instanceof Date ? original[key].toISOString() : original[key])]));
  return saved && typeof saved === "object" && Array.isArray(saved.sensors)
    ? { ...fallback, ...saved, zones: {} }
    : { ...fallback, zones: {} };
}
export function DemoProvider({ children }) {
  const [data, setData] = useState(initialValue);
  const [message, setMessage] = useState("");
  const [zoneConfigurationError, setZoneConfigurationError] = useState("");
  const previousAlerts = useRef(data.alerts.length);
  const notify = useCallback(text => { setMessage(text); }, []);
  useEffect(() => {
    const browserData = { ...data };
    delete browserData.zones;
    try { localStorage.setItem(STORE_KEY, JSON.stringify(browserData)); } catch (error) { console.warn("Demo-opslag mislukt", error); }
    document.body.dataset.theme = data.theme;
    document.documentElement.dataset.theme = data.theme;
  }, [data]);
  useEffect(() => {
    let active = true;
    async function refreshZoneConfiguration() {
      try {
        const catalog = await apiRequest("/metingen/catalogus");
        if (!active) return;
        setData(previous => ({ ...previous, zones: mapDatabaseZones(catalog.zones) }));
        setZoneConfigurationError("");
      } catch (error) {
        if (!active) return;
        setData(previous => ({ ...previous, zones: {} }));
        setZoneConfigurationError(`Zone-instellingen konden niet uit de database worden geladen: ${error.message}`);
      }
    }

    refreshZoneConfiguration();
    const interval = setInterval(refreshZoneConfiguration, 60_000);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, []);
  useEffect(() => { if (!message) return undefined; const timer = setTimeout(() => setMessage(""), 3300); return () => clearTimeout(timer); }, [message]);
  useEffect(() => {
    const hasNewAlerts = data.alerts.length > previousAlerts.current;
    previousAlerts.current = data.alerts.length;
    if (!hasNewAlerts || !data.soundAlerts) return;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return;
      const context = new AudioContext();
      const tone = context.createOscillator();
      const gain = context.createGain();
      tone.frequency.value = 740;
      gain.gain.value = 0.035;
      tone.connect(gain); gain.connect(context.destination);
      tone.start(); tone.stop(context.currentTime + 0.13);
      tone.onended = () => context.close();
    } catch { /* Audio is optioneel in de demo. */ }
  }, [data.alerts.length, data.soundAlerts]);
  const refresh = useCallback((silent = false) => {
    setData(prev => refreshData(prev));
    if (!silent) notify("Demo-metingen vernieuwd. Er zijn geen echte sensoren verbonden.");
  }, [notify]);
  useEffect(() => {
    const interval = data.refreshInterval === "manual" ? 0 : Number(data.refreshInterval) * 1000;
    if (!interval || !Number.isFinite(interval)) return undefined;
    const timer = setInterval(() => refresh(true), interval);
    return () => clearInterval(timer);
  }, [data.refreshInterval, refresh]);
  const value = useMemo(() => ({
    data, setData, notify, refresh, zoneConfigurationError,
  }), [data, notify, refresh, zoneConfigurationError]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}
export function useDemo() {
  const value = useContext(Context);
  if (!value) throw new Error("useDemo moet binnen DemoProvider worden gebruikt");
  return value;
}
