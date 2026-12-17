import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useApp } from "../context/AppContext.jsx";
import { apiRequest } from "../api/client.js";
import { PageIntro, Modal } from "../components/Common.jsx";
import { START_ZONES, TYPES, canManage, clamp } from "../lib/domain.js";
import { getIsometricScene, projectSensorToIsometric, unprojectSensorFromIsometric } from "../lib/isometric.js";
const suggestion = type => String(type).toLowerCase().includes("folie") ? "/img/foliekas-isometrisch.svg" : "/img/glazen-kas-isometrisch.svg";
const emptyMarker = () => ({ key: crypto.randomUUID?.() || String(Math.random()), deviceId: "", location: { x: 50, y: 50 } });
function createDraft(data, name = "", apiDevices = []) { const defaults = START_ZONES[name] || START_ZONES.Noord; const zone = data.zones[name] || {}; const greenhouse = zone.greenhouse || defaults.greenhouse; return { original: name, name, greenhouse, crop: zone.crop || defaults.crop, mapImage: zone.mapImage?.startsWith("/img/") ? zone.mapImage : suggestion(greenhouse), limits: Object.fromEntries(Object.keys(TYPES).map(type => [type, structuredClone(zone.limits?.[type] || defaults.limits[type])])), markers: apiDevices.filter(device => device.zoneName === name).map(device => ({ key: device.id, deviceId: device.id, location: { x: device.positionX ?? 50, y: device.positionY ?? 50 } })) }; }

function ZoneMapEditor({ draft, setDraft, onPickZone, data, mode, apiDevices, apiLoading, apiError }) {
  const scene = getIsometricScene({ greenhouse: draft.greenhouse, mapImage: draft.mapImage });
  const mapPosition = (marker) => { const point = scene ? projectSensorToIsometric(marker.location, scene) : null; return { left: `${point ? point.x / 10 : marker.location.x}%`, top: `${point ? point.y / 7.6 : marker.location.y}%` }; };
  const updateMarker = (key, patch) => setDraft(prev => ({ ...prev, markers: prev.markers.map(m => m.key === key ? { ...m, ...patch } : m) }));
  const selectedDeviceIds = new Set(draft.markers.map(marker => marker.deviceId).filter(Boolean));
  const deviceName = id => apiDevices.find(device => device.id === id)?.name || id;
  function moveMarkerWithKeyboard(event, marker) {
    const directions = {
      ArrowDown: { x: 0, y: 1 },
      ArrowLeft: { x: -1, y: 0 },
      ArrowRight: { x: 1, y: 0 },
      ArrowUp: { x: 0, y: -1 },
    };
    const direction = directions[event.key];
    if (!direction) return;
    event.preventDefault();
    const step = event.shiftKey ? 5 : 1;
    updateMarker(marker.key, {
      location: {
        x: clamp(Number(marker.location.x) + direction.x * step),
        y: clamp(Number(marker.location.y) + direction.y * step),
      },
    });
  }
  function pickPosition(event) { const box = event.currentTarget.getBoundingClientRect(); const coords = { x: (event.clientX - box.left) / box.width * 1000, y: (event.clientY - box.top) / box.height * 760 }; const pos = scene ? unprojectSensorFromIsometric(coords, scene) : { x: coords.x / 10, y: coords.y / 7.6 }; return pos ? { x: clamp(pos.x, 2, 98), y: clamp(pos.y, 3, 97) } : null; }
  function placeMarker(e) { if (e.target.closest(".wizard-marker")) return; const position = pickPosition(e); if (position) setDraft(prev => ({ ...prev, markers: [...prev.markers, { ...emptyMarker(), location: position }] })); }
  function dragMarker(e, key) { if (e.button !== 0) return; e.preventDefault(); e.stopPropagation(); e.currentTarget.setPointerCapture(e.pointerId); e.currentTarget.dataset.dragging = "true"; }
  function moveMarker(e, key) { if (!e.currentTarget.hasPointerCapture?.(e.pointerId)) return; const rect = e.currentTarget.parentElement.getBoundingClientRect(); const px = (e.clientX - rect.left) / rect.width * 1000; const py = (e.clientY - rect.top) / rect.height * 760; const pos = scene ? unprojectSensorFromIsometric({ x: px, y: py }, scene) : { x: px / 10, y: py / 7.6 }; if (pos) updateMarker(key, { location: { x: clamp(pos.x, 2, 98), y: clamp(pos.y, 3, 97) } }); }
  return <>
    {mode === "sensors" && <label className="form-label">Zone<select className="form-select" value={draft.original} onChange={e => onPickZone(e.target.value)}>{Object.keys(data.zones).map(z => <option key={z}>{z}</option>)}</select></label>}
    {apiLoading && <p className="hint" role="status">API-meetpunten laden…</p>}
    {apiError && <p className="alert alert-danger" role="alert">API-meetpunten konden niet worden geladen: {apiError}</p>}
    {!apiLoading && !apiError && !apiDevices.length && <p className="hint">Er zijn geen API-meetpunten beschikbaar om te koppelen.</p>}
    <div className="wizard-map-actions"><p className="hint mb-0">Voeg een API-meetpunt toe en plaats het op de kaart. Sleep de nummers om posities te wijzigen.</p><button className="btn btn-choice" type="button" onClick={() => setDraft(prev => ({ ...prev, markers: [...prev.markers, emptyMarker()] }))}>Sensor koppelen</button></div>
    <div className="wizard-map" style={{ aspectRatio: "1000/760" }} onClick={placeMarker} aria-label="Isometrische sensorplattegrond"><img src={draft.mapImage || suggestion(draft.greenhouse)} alt={`Plattegrond van Zone ${draft.name || "nieuw"}`} /><div className="wizard-markers">{draft.markers.map((marker, i) => <button type="button" key={marker.key} className="wizard-marker" style={mapPosition(marker)} title={deviceName(marker.deviceId) || `Sensor ${i + 1}`} aria-label={`Sensor ${i + 1}: ${deviceName(marker.deviceId) || "niet gekoppeld"}. Versleep of gebruik de pijltjestoetsen om de positie te wijzigen.`} onKeyDown={event => moveMarkerWithKeyboard(event, marker)} onPointerDown={e => dragMarker(e, marker.key)} onPointerMove={e => moveMarker(e, marker.key)} onPointerUp={e => { if (e.currentTarget.hasPointerCapture?.(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId); }} onClick={e => e.stopPropagation()}>{i + 1}</button>)}</div></div>
    <div className="wizard-sensor-list">{draft.markers.map((marker, i) => <div className="wizard-sensor-row" key={marker.key}><strong>Sensor {i + 1}</strong><label>API-meetpunt<select className="form-select" value={marker.deviceId || ""} onChange={e => updateMarker(marker.key, { deviceId: e.target.value })}><option value="">Selecteer meetpunt…</option>{apiDevices.map(device => <option key={device.id} value={device.id} disabled={device.id !== marker.deviceId && selectedDeviceIds.has(device.id)}>{device.name} · {device.id}{device.zoneName && device.zoneName !== draft.original ? ` · nu in zone ${device.zoneName}` : ""}</option>)}</select></label><button className="btn btn-outline-danger" type="button" onClick={() => setDraft(prev => ({ ...prev, markers: prev.markers.filter(m => m.key !== marker.key) }))}>Verwijderen</button></div>)}</div>
  </>;
}

export default function Settings() {
  const { data, setData, notify } = useApp();
  const [params] = useSearchParams();
  const manager = canManage(data.role);
  const [tab, setTab] = useState(params.get("manage") === "zones" && manager ? "zones" : "general");
  const [general, setGeneral] = useState({ theme: data.theme, notifications: data.notifications, refreshInterval: data.refreshInterval });
  const [wizard, setWizard] = useState(null);
  const [draft, setDraft] = useState(null);
  const [error, setError] = useState("");
  const [apiConfiguration, setApiConfiguration] = useState({ devices: [] });
  const [apiLoading, setApiLoading] = useState(false);
  const [apiError, setApiError] = useState("");
  const [savingGeneral, setSavingGeneral] = useState(false);
  useEffect(() => {
    let active = true;
    setApiLoading(true);
    apiRequest("/metingen/configuratie")
      .then(configuration => {
        if (!active) return;
        const devices = configuration.devices || [];
        setApiConfiguration({ devices });
        setApiError(devices.some(device => !Object.hasOwn(device, "positionX") || !Object.hasOwn(device, "positionY"))
          ? "De backend ondersteunt sensorposities nog niet. Werk de backend bij en voer de database-migratie uit."
          : "");
      })
      .catch(requestError => { if (active) setApiError(requestError.message); })
      .finally(() => { if (active) setApiLoading(false); });
    return () => { active = false; };
  }, []);
  async function saveDeviceAssignments(zoneName, previousZoneName, markers) {
    if (apiLoading) throw new Error("Wacht tot de API-meetpunten zijn geladen.");
    if (apiError) {
      if (markers.length || (previousZoneName && previousZoneName !== zoneName))
        throw new Error(`De API-configuratie is niet beschikbaar: ${apiError}`);
      return;
    }
    const selected = markers.filter(marker => marker.deviceId);
    const ids = selected.map(marker => marker.deviceId);
    if (ids.length !== new Set(ids).size) throw new Error("Koppel ieder API-meetpunt maar één keer aan deze zone.");
    if (markers.some(marker => !marker.deviceId)) throw new Error("Selecteer een API-meetpunt voor iedere sensorpositie of verwijder de lege positie.");
    for (const marker of selected) {
      await apiRequest(`/metingen/devices/${encodeURIComponent(marker.deviceId)}/zone`, {
        method: "PUT",
        body: { zoneName, positionX: Number(marker.location.x), positionY: Number(marker.location.y) }
      });
    }
    for (const device of apiConfiguration.devices.filter(item => item.zoneName === previousZoneName && !ids.includes(item.id))) {
      await apiRequest(`/metingen/devices/${encodeURIComponent(device.id)}/zone`, {
        method: "PUT", body: { zoneName: null }
      });
    }
    if (previousZoneName && previousZoneName !== zoneName) {
      await apiRequest(`/metingen/zones/${encodeURIComponent(previousZoneName)}`, { method: "DELETE" });
    }
    setApiConfiguration(previous => ({
      ...previous,
      devices: previous.devices.map(device => {
        const marker = selected.find(item => item.deviceId === device.id);
        if (marker) return { ...device, zoneName, positionX: Number(marker.location.x), positionY: Number(marker.location.y) };
        if (device.zoneName === previousZoneName) return { ...device, zoneName: null, positionX: null, positionY: null };
        return device;
      })
    }));
  }
  // The shared catalog is authoritative; browser storage is never used as a zone source.
  const databaseZones = data.zones;
  const zoneData = { ...data, zones: databaseZones };
  const firstZone = Object.keys(zoneData.zones)[0];
  const preferenceChanged = general.theme !== data.theme
    || general.notifications !== data.notifications
    || general.refreshInterval !== data.refreshInterval;
  const zoneSummary = useMemo(() => Object.entries(databaseZones).map(([name, zone]) => {
    const devices = apiConfiguration.devices.filter(device => device.zoneName === name);
    return { name, zone, devices };
  }), [databaseZones, apiConfiguration.devices]);
  const unassignedDevices = apiConfiguration.devices.filter(device => !device.zoneName);
  const openZoneWizard = (mode, name) => {
    if (!manager) return;
    if (apiLoading) return notify("Wacht tot de databasezones zijn geladen.");
    setDraft(createDraft(zoneData, name, apiConfiguration.devices));
    setWizard({ mode, step: mode === "sensors" ? 2 : 1 });
    setError("");
  };
  function openWizard(mode) { if (!manager) return; if (apiLoading) return notify("Wacht tot de databasezones zijn geladen."); const name = mode === "new" ? "" : firstZone; if (!name && mode !== "new") return notify("Er zijn nog geen zones."); setDraft(createDraft(zoneData, name, apiConfiguration.devices)); setWizard({ mode, step: mode === "sensors" ? 2 : 1 }); setError(""); }
  function pickZone(name) { setDraft(createDraft(zoneData, name, apiConfiguration.devices)); setError(""); }
  async function saveSensors() {
    try {
      await saveDeviceAssignments(draft.original, draft.original, draft.markers);
      setData(previous => Object.hasOwn(previous.zones, draft.original) ? previous : {
        ...previous, zones: { ...previous.zones, [draft.original]: databaseZones[draft.original] }
      });
      setWizard(null);
      notify(`Sensorposities van Zone ${draft.original} opgeslagen.`);
    } catch (requestError) { setError(`Sensorposities konden niet worden opgeslagen: ${requestError.message}`); }
  }
  async function saveZone() {
    const old = draft.original; const name = draft.name.trim();
    const limits = Object.fromEntries(Object.entries(draft.limits).map(([type, values]) => [type, values.map(Number)]));
    const info = { greenhouse: draft.greenhouse, crop: draft.crop, mapImage: draft.mapImage, limits };
    try {
      await apiRequest(`/metingen/zones/${encodeURIComponent(name)}`, {
        method: "PUT",
        body: {
          greenhouseName: draft.greenhouse,
          cropName: draft.crop,
          mapImage: draft.mapImage,
          limits,
        }
      });
      await saveDeviceAssignments(name, old, draft.markers);
    }
    catch (requestError) { setError(`Zone en sensorposities konden niet worden opgeslagen: ${requestError.message}`); return; }
    const next = structuredClone(data);
    if (old && old !== name) { const updated = {}; Object.entries(next.zones).forEach(([key, value]) => updated[key === old ? name : key] = value); next.zones = updated; }
    next.zones[name] = info;
    setData(next);
    setWizard(null); notify(`Zone ${name} en sensorposities opgeslagen.`);
  }
  function advance() { if (wizard.mode === "sensors") return saveSensors(); if (wizard.step === 1) { const name = draft.name.trim(); if (!name) return setError("Vul een zonenaam in."); if (Object.keys(zoneData.zones).some(z => z.toLowerCase() === name.toLowerCase() && z !== draft.original)) return setError("Er bestaat al een zone met deze naam."); } if (wizard.step === 2) { if (draft.markers.some(marker => !marker.deviceId)) return setError("Selecteer een API-meetpunt voor iedere sensorpositie of verwijder de lege positie."); if (draft.markers.some(marker => Number(marker.location.x) < 0 || Number(marker.location.x) > 100 || Number(marker.location.y) < 0 || Number(marker.location.y) > 100)) return setError("Sensorposities moeten tussen 0 en 100% liggen."); } if (wizard.step === 3) { for (const [type, values] of Object.entries(draft.limits)) { if (values.some(v => v === "" || !Number.isFinite(Number(v))) || values.some((v, i) => i > 0 && Number(v) <= Number(values[i - 1]))) return setError(`Grenswaarden bij ${TYPES[type].label} moeten oplopend zijn.`); } return saveZone(); } setWizard({ ...wizard, step: wizard.step + 1 }); setError(""); }
  async function removeZone() {
    const name = draft.original;
    if (!name || !Object.hasOwn(databaseZones, name)) return;
    if (apiConfiguration.devices.some(device => device.zoneName === name))
      return setError("Koppel eerst alle meetpunten los voordat je deze zone verwijdert.");
    if (Object.keys(databaseZones).length <= 1)
      return setError("De laatste zone kan niet worden verwijderd.");
    if (!window.confirm(`Zone ${name} met waarschuwingen verwijderen?`)) return;
    try {
      await saveDeviceAssignments(null, name, []);
    } catch (requestError) {
      return setError(`Sensoren konden niet van de zone worden losgekoppeld: ${requestError.message}`);
    }
    const next = structuredClone(data);
    delete next.zones[name];
    setData(next);
    setWizard(null);
    notify(`Zone ${name} verwijderd.`);
  }
  return <main className="container container-main page"><PageIntro title="Instellingen" badge="" />
    <section className="settings-status-grid" aria-label="Overzicht van configuratie">
      <article className="settings-status-card"><span className="settings-status-label">Zones</span><strong>{zoneSummary.length}</strong><span>ingesteld in het dashboard</span></article>
      <article className="settings-status-card"><span className="settings-status-label">Gekoppelde meetpunten</span><strong>{apiConfiguration.devices.length - unassignedDevices.length}</strong><span>van {apiConfiguration.devices.length || "geen"} beschikbare</span></article>
      <article className={`settings-status-card ${apiError ? "is-error" : apiLoading ? "is-loading" : "is-good"}`}><span className="settings-status-label">Sensor-API</span><strong>{apiLoading ? "Laden" : apiError ? "Controle nodig" : "Verbonden"}</strong><span>{apiLoading ? "Configuratie wordt opgehaald" : apiError ? "Controleer de verbinding" : "Meetpunten zijn beschikbaar"}</span></article>
    </section>
    <div className="settings-choice" role="tablist" aria-label="Type instellingen"><button className={`btn btn-choice ${tab === "general" ? "active" : ""}`} role="tab" aria-selected={tab === "general"} onClick={() => setTab("general")}>Algemeen</button>{manager && <button className={`btn btn-choice ${tab === "zones" ? "active" : ""}`} role="tab" aria-selected={tab === "zones"} onClick={() => setTab("zones")}>Zones en sensoren</button>}</div>
    {tab === "general" && <section className="panel settings-view" role="tabpanel"><div className="settings-section-heading"><div><p className="eyebrow">Persoonlijke voorkeuren</p><h2>Algemeen</h2><p className="hint mb-0">Deze voorkeuren worden alleen in deze browser bewaard.</p></div>{preferenceChanged && <span className="settings-unsaved">Niet opgeslagen</span>}</div><div className="row g-3 mt-1"><div className="col-md-4"><label className="form-label">Weergave<select className="form-select" value={general.theme} onChange={e => setGeneral({ ...general, theme: e.target.value })}><option value="dark">Donker</option><option value="light">Licht</option></select></label><p className="form-text">Kies de standaardweergave van het dashboard.</p></div><div className="col-md-4"><label className="form-label">Verversingsinterval<select className="form-select" value={general.refreshInterval} onChange={e => setGeneral({ ...general, refreshInterval: e.target.value })}><option value="30">Elke 30 seconden</option><option value="60">Elke minuut</option><option value="300">Elke 5 minuten</option><option value="manual">Handmatig</option></select></label><p className="form-text">Bepaalt hoe vaak actuele gegevens worden opgehaald.</p></div><div className="col-md-4 d-flex flex-column justify-content-center gap-2"><label className="form-check form-switch settings-switch"><input className="form-check-input" type="checkbox" checked={general.notifications} onChange={e => setGeneral({ ...general, notifications: e.target.checked })} /> <span>Waarschuwingsbalk tonen</span></label><p className="form-text">Toon meldingen bij ontbrekende of afwijkende metingen.</p></div></div><div className="settings-actions"><button className="btn btn-choice" type="button" disabled={!preferenceChanged || savingGeneral} onClick={() => setGeneral({ theme: data.theme, notifications: data.notifications, refreshInterval: data.refreshInterval })}>Wijzigingen herstellen</button><button className="btn btn-green" type="button" disabled={!preferenceChanged || savingGeneral} onClick={() => { setSavingGeneral(true); setData(prev => ({ ...prev, ...general })); notify("Algemene instellingen opgeslagen."); setSavingGeneral(false); }}>{savingGeneral ? "Opslaan…" : "Instellingen opslaan"}</button></div></section>}
    {tab === "zones" && manager && <section className="settings-view" role="tabpanel"><section className="panel mb-4"><div className="settings-section-heading"><div><p className="eyebrow">Kasindeling</p><h2>Zones en sensoren</h2><p className="hint mb-0">Beheer zonegrenzen, de kasweergave en de positie van ieder API-meetpunt.</p></div><button type="button" className="btn btn-green" onClick={() => openWizard("new")}>Zone toevoegen</button></div>
      {apiLoading && <p className="hint" role="status">API-meetpunten laden…</p>}
      {apiError && <p className="alert alert-danger" role="alert">API-meetpunten konden niet worden geladen: {apiError}</p>}
      {!apiLoading && !apiError && !apiConfiguration.devices.length && <p className="hint">De sensor-API heeft geen meetpunten teruggegeven.</p>}</section>
      <section className="settings-zone-grid" aria-label="Geconfigureerde zones">{zoneSummary.map(({ name, zone, devices }) => <article className="settings-zone-card" key={name}><div className="settings-zone-card-header"><div><p className="eyebrow">Zone</p><h3>{name}</h3></div><span className={`settings-device-count ${devices.length ? "has-devices" : ""}`}>{devices.length} {devices.length === 1 ? "sensor" : "sensoren"}</span></div><dl><div><dt>Kas</dt><dd>{zone.greenhouse || "Niet ingesteld"}</dd></div><div><dt>Gewas</dt><dd>{zone.crop || "Niet ingesteld"}</dd></div></dl>{devices.length ? <p className="settings-device-list">{devices.map(device => device.name || device.id).join(", ")}</p> : <p className="settings-device-list is-empty">Nog geen meetpunt gekoppeld.</p>}<div className="settings-zone-actions"><button className="btn btn-choice btn-sm" type="button" onClick={() => openZoneWizard("edit", name)}>Instellingen</button><button className="btn btn-green btn-sm" type="button" onClick={() => openZoneWizard("sensors", name)}>Sensoren beheren</button></div></article>)}</section>
      {!zoneSummary.length && <section className="panel settings-empty-state"><h3>Nog geen zones</h3><p className="hint">Maak je eerste zone aan voordat je een meetpunt op de kaart plaatst.</p><button type="button" className="btn btn-green" onClick={() => openWizard("new")}>Eerste zone toevoegen</button></section>}
      {unassignedDevices.length > 0 && <section className="panel settings-unassigned"><div><p className="eyebrow">Actie nodig</p><h3>{unassignedDevices.length} niet-gekoppelde {unassignedDevices.length === 1 ? "sensor" : "sensoren"}</h3><p className="hint mb-0">{unassignedDevices.map(device => device.name || device.id).join(", ")}</p></div><button type="button" className="btn btn-choice" onClick={() => openWizard("sensors")}>Meetpunten koppelen</button></section>}
    </section>}
    {wizard && draft && <Modal wide title={wizard.mode === "new" ? "Zone toevoegen" : wizard.mode === "edit" ? "Zone wijzigen" : "Sensoren wijzigen"} subtitle={`Stap ${wizard.step} van 3`} onClose={() => setWizard(null)}><div className="modal-body">
      {wizard.step === 1 && <div className="row g-3">{wizard.mode === "sensors" && <div className="col-12"><label className="form-label">Zone kiezen<select className="form-select" value={draft.original} onChange={e => pickZone(e.target.value)}>{Object.keys(zoneData.zones).map(z => <option key={z}>{z}</option>)}</select></label></div>}{wizard.mode === "edit" && <div className="col-12"><label className="form-label">Zone kiezen<select className="form-select" value={draft.original} onChange={e => pickZone(e.target.value)}>{Object.keys(zoneData.zones).map(z => <option key={z}>{z}</option>)}</select></label></div>}
        {wizard.mode !== "sensors" && <><div className="col-md-6"><label className="form-label">Zonenaam <span className="required">*</span><input className="form-control" required maxLength={30} value={draft.name} onChange={e => setDraft({ ...draft, name: e.target.value })} /></label></div>
          <div className="col-md-3"><label className="form-label">Type kas <span className="required">*</span><select className="form-select" value={draft.greenhouse} onChange={e => setDraft({ ...draft, greenhouse: e.target.value, mapImage: suggestion(e.target.value) })}>{["Glazen kas", "Foliekas", "Venlokas", "Tunnelkas"].map(t => <option key={t}>{t}</option>)}</select></label><p className="form-text mb-0">De bijbehorende isometrische weergave wordt automatisch gebruikt.</p></div>
          <div className="col-md-3"><label className="form-label">Gewas <span className="required">*</span><select className="form-select" value={draft.crop} onChange={e => setDraft({ ...draft, crop: e.target.value })}>{["Niet ingesteld", "Tomaat", "Komkommer", "Paprika", "Sla", "Aardbei", "Kruiden"].map(t => <option key={t}>{t}</option>)}</select></label></div></>}
      </div>}
      {wizard.step === 2 && <><ZoneMapEditor draft={draft} setDraft={setDraft} data={zoneData} mode={wizard.mode} onPickZone={pickZone} apiDevices={apiConfiguration.devices} apiLoading={apiLoading} apiError={apiError} /></>}
      {wizard.step === 3 && <><p className="hint">Vul vier oplopende grenswaarden in voor elk sensortype.</p>{Object.entries(TYPES).map(([type, t]) => <fieldset className="threshold-block" key={type}><legend>{t.label} ({t.unit})</legend><div className="row g-2">{["Gevaar onder", "Streefwaarde vanaf", "Streefwaarde t/m", "Gevaar boven"].map((label, i) => <div className="col-6 col-lg-3" key={i}><label className="form-label small">{label}<input type="number" className="form-control" step="any" required value={draft.limits[type][i]} onChange={e => setDraft(prev => ({ ...prev, limits: { ...prev.limits, [type]: prev.limits[type].map((n, j) => j === i ? e.target.value : n) } }))} /></label></div>)}</div></fieldset>)}</>}
    </div><div className="modal-footer">{error && <span className="text-danger fw-bold me-auto" role="alert">{error}</span>}{wizard.mode === "edit" && wizard.step === 1 && <button className="btn btn-outline-danger me-auto" type="button" onClick={removeZone}>Kas verwijderen</button>}{wizard.step > 1 && <button className="btn btn-choice btn-inline-arrow" type="button" onClick={() => { setWizard({ ...wizard, step: wizard.step - 1 }); setError(""); }}><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M19 12H5m6-6-6 6 6 6" /></svg><span>Vorige</span></button>}<button className="btn btn-green" type="button" onClick={advance}>{wizard.mode === "sensors" && wizard.step === 2 ? "Sensoren opslaan" : wizard.step === 3 ? wizard.mode === "edit" ? "Instellingen opslaan" : "Zone opslaan" : "Volgende →"}</button></div></Modal>}
  </main>;
}
