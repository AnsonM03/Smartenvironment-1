import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { MANAGEMENT_USERS } from "../data/appDefaults.js";
import { apiRequest } from "../api/client.js";
import { mapDatabaseZones } from "../lib/zone-settings.js";

const STORE_KEY = "smart-greenhouse-react-v2";
const LEGACY_STORE_KEYS = ["smart-greenhouse-react-demo-v1", "smart-greenhouse-html-prototype-v4"];
const LEGACY_ROLE_KEY = "smart-greenhouse-role";
const Context = createContext(null);
function initialValue() {
  let saved = null;
  try {
    const savedValue = localStorage.getItem(STORE_KEY)
      || LEGACY_STORE_KEYS.map(key => localStorage.getItem(key)).find(Boolean)
      || "null";
    saved = JSON.parse(savedValue);
  } catch { /* use initial values */ }
  return {
    users: saved && Array.isArray(saved.users) ? saved.users : structuredClone(MANAGEMENT_USERS),
    theme: saved?.theme === "dark" ? "dark" : "light",
    notifications: saved?.notifications !== false,
    refreshInterval: saved?.refreshInterval || "60",
    role: saved?.role || localStorage.getItem(LEGACY_ROLE_KEY) || "owner",
    zones: {},
  };
}
export function AppProvider({ children }) {
  const [data, setData] = useState(initialValue);
  const [message, setMessage] = useState("");
  const [zoneConfigurationError, setZoneConfigurationError] = useState("");
  const notify = useCallback(text => { setMessage(text); }, []);
  useEffect(() => {
    const browserData = { ...data };
    delete browserData.zones;
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(browserData));
      LEGACY_STORE_KEYS.forEach(key => localStorage.removeItem(key));
      localStorage.removeItem(LEGACY_ROLE_KEY);
    } catch (error) { console.warn("Browsergegevens opslaan mislukt", error); }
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
  const value = useMemo(() => ({
    data, setData, notify, zoneConfigurationError,
  }), [data, notify, zoneConfigurationError]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}
export function useApp() {
  const value = useContext(Context);
  if (!value) throw new Error("useApp moet binnen AppProvider worden gebruikt");
  return value;
}
