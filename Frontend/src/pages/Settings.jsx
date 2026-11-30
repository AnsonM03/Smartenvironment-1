import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useDemo } from "../context/DemoContext.jsx";
import { apiRequest } from "../api/client.js";
import { PageIntro, Modal } from "../components/Common.jsx";
import { START_ZONES, TYPES, canManage, clamp } from "../lib/domain.js";
import { getIsometricScene, projectSensorToIsometric, unprojectSensorFromIsometric } from "../lib/isometric.js";
const suggestion = type => String(type).toLowerCase().includes("folie") ? "/img/foliekas-isometrisch.svg" : "/img/glazen-kas-isometrisch.svg";
const slug = val => val.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");
const emptyMarker = () => ({key: crypto.randomUUID?.()||String(Math.random()),id:"",type:"temperature",displayName:"",location:{x:50,y:50}});
function createDraft(data,name="") { const zone=data.zones[name]||START_ZONES.Noord;return { original:name,name,greenhouse:zone.greenhouse,crop:zone.crop,mapImage:zone.mapImage?.startsWith("/img/")?zone.mapImage : suggestion(zone.greenhouse),limits:structuredClone(zone.limits), markers:data.sensors.filter(s=>s.zone===name).map(s=>({key:s.id,id:s.id,type:s.type,displayName:s.displayName||"",location:{...(s.location||{x:50,y:50})}}))}; }

function ZoneMapEditor({draft,setDraft,onPickZone,data,mode}) {
  const scene=getIsometricScene({greenhouse:draft.greenhouse,mapImage:draft.mapImage});
  const mapPosition=(marker)=>{const point=scene?projectSensorToIsometric(marker.location,scene):null;return {left:`${point?point.x/10:marker.location.x}%`,top:`${point?point.y/7.6:marker.location.y}%`};};
  const updateMarker=(key,patch)=>setDraft(prev=>({...prev,markers:prev.markers.map(m=>m.key===key?{...m,...patch}:m)}));
  function pickPosition(event) {const box=event.currentTarget.getBoundingClientRect();const coords={x:(event.clientX-box.left)/box.width*1000,y:(event.clientY-box.top)/box.height*760};const pos=scene?unprojectSensorFromIsometric(coords,scene):{x:coords.x/10,y:coords.y/7.6};return pos?{x:clamp(pos.x,2,98),y:clamp(pos.y,3,97)}:null;}
  function placeMarker(e) {if(e.target.closest(".wizard-marker"))return;const position=pickPosition(e);if(position)setDraft(prev=>({...prev,markers:[...prev.markers,{...emptyMarker(),location:position}]}));}
  function dragMarker(e,key) {if(e.button!==0)return;e.preventDefault();e.stopPropagation();e.currentTarget.setPointerCapture(e.pointerId);e.currentTarget.dataset.dragging="true";}
  function moveMarker(e,key) {if(!e.currentTarget.hasPointerCapture?.(e.pointerId))return;const rect=e.currentTarget.parentElement.getBoundingClientRect();const px=(e.clientX-rect.left)/rect.width*1000;const py=(e.clientY-rect.top)/rect.height*760;const pos=scene?unprojectSensorFromIsometric({x:px,y:py},scene):{x:px/10,y:py/7.6};if(pos)updateMarker(key,{location:{x:clamp(pos.x,2,98),y:clamp(pos.y,3,97)}});}
  return <>
    {mode==="sensors"&&<label className="form-label">Zone<select className="form-select" value={draft.original} onChange={e=>onPickZone(e.target.value)}>{Object.keys(data.zones).map(z=><option key={z}>{z}</option>)}</select></label>}
    <div className="wizard-map-actions"><p className="hint mb-0">Klik op de kas om een sensor toe te voegen. Sleep de nummers of verander de X/Y-velden.</p><button className="btn btn-choice" type="button" onClick={()=>setDraft(prev=>({...prev,markers:[...prev.markers,emptyMarker()]}))}>Sensor toevoegen</button></div>
    <div className="wizard-map" style={{aspectRatio:"1000/760"}} onClick={placeMarker} aria-label="Isometrische sensorplattegrond"><img src={draft.mapImage || suggestion(draft.greenhouse)} alt={`Plattegrond van Zone ${draft.name||"nieuw"}`}/><div className="wizard-markers">{draft.markers.map((marker,i)=><button type="button" key={marker.key} className="wizard-marker" style={mapPosition(marker)} title={marker.displayName||marker.id||`Sensor ${i+1}`} aria-label={`Sensor ${i+1}. Versleep of wijzig X en Y hieronder.`} onPointerDown={e=>dragMarker(e,marker.key)} onPointerMove={e=>moveMarker(e,marker.key)} onPointerUp={e=>{if(e.currentTarget.hasPointerCapture?.(e.pointerId))e.currentTarget.releasePointerCapture(e.pointerId);}} onClick={e=>e.stopPropagation()}>{i+1}</button>)}</div></div>
    <div className="wizard-sensor-list">{draft.markers.map((marker,i)=><div className="wizard-sensor-row" key={marker.key}><strong>Sensor {i+1}</strong><label>Type<select className="form-select sensor-type" value={marker.type} onChange={e=>updateMarker(marker.key,{type:e.target.value})}>{Object.entries(TYPES).map(([key,t])=><option key={key} value={key}>{t.label}</option>)}</select></label><label>Naam<input className="form-control" value={marker.displayName} maxLength={40} onChange={e=>updateMarker(marker.key,{displayName:e.target.value})} placeholder="Bijv. dak sensor"/></label><button className="btn btn-outline-danger" type="button" onClick={()=>setDraft(prev=>({...prev,markers:prev.markers.filter(m=>m.key!==marker.key)}))}>Verwijderen</button></div>)}</div>
  </>;
}

export default function Settings() {
  const {data,setData,notify}=useDemo();
  const [params]=useSearchParams();
  const manager=canManage(data.role);
  const [tab,setTab]=useState(params.get("manage")==="zones"&&manager?"zones":"general");
  const [general,setGeneral]=useState({theme:data.theme,notifications:data.notifications,soundAlerts:data.soundAlerts,refreshInterval:data.refreshInterval});
  const [wizard,setWizard]=useState(null);
  const [draft,setDraft]=useState(null);
  const [error,setError]=useState("");
  const [apiConfiguration,setApiConfiguration]=useState({zones:[],devices:[]});
  const [apiLoading,setApiLoading]=useState(false);
  const [apiError,setApiError]=useState("");
  const [apiSaving,setApiSaving]=useState({});
  const [deviceAssignments,setDeviceAssignments]=useState({});
  const availableZoneNames=useMemo(
    () => [...new Set([...Object.keys(data.zones), ...apiConfiguration.zones.map(zone=>zone.name)])].sort((a,b)=>a.localeCompare(b,"nl")),
    [data.zones,apiConfiguration.zones]
  );
  useEffect(()=>{
    let active=true;
    setApiLoading(true);
    apiRequest("/metingen/configuratie")
      .then(configuration=>{
        if(!active)return;
        const safe={zones:configuration.zones||[],devices:configuration.devices||[]};
        setApiConfiguration(safe);
        setDeviceAssignments(Object.fromEntries(safe.devices.map(device=>[device.id,device.zoneName||""])));
        setApiError("");
      })
      .catch(requestError=>{if(active)setApiError(requestError.message);})
      .finally(()=>{if(active)setApiLoading(false);});
    return ()=>{active=false;};
  },[]);
  async function saveApiDeviceZone(deviceId) {
    setApiSaving(prev=>({...prev,[deviceId]:true}));
    setApiError("");
    try {
      await apiRequest(`/metingen/devices/${encodeURIComponent(deviceId)}/zone`,{
        method:"PUT",body:{zoneName:deviceAssignments[deviceId]||null}
      });
      const configuration=await apiRequest("/metingen/configuratie");
      setApiConfiguration({zones:configuration.zones||[],devices:configuration.devices||[]});
      setDeviceAssignments(Object.fromEntries((configuration.devices||[]).map(device=>[device.id,device.zoneName||""])));
      notify(`Zonekoppeling voor ${deviceId} opgeslagen in de database.`);
    } catch(requestError) {
      setApiError(requestError.message);
    } finally {
      setApiSaving(prev=>({...prev,[deviceId]:false}));
    }
  }
  const firstZone=Object.keys(data.zones)[0];
  function openWizard(mode) {if(!manager)return;const name=mode==="new"?"":firstZone;if(!name&&mode!=="new")return notify("Er zijn nog geen zones.");setDraft(createDraft(data,name));setWizard({mode,step:mode==="sensors"?2:1});setError("");}
  function pickZone(name) {setDraft(createDraft(data,name));setError("");}
  function saveSensors() {const next=structuredClone(data);const zone=draft.original;const old=next.sensors.filter(s=>s.zone===zone);const oldById=new Map(old.map(s=>[s.id,s]));next.sensors=next.sensors.filter(s=>s.zone!==zone);
    draft.markers.forEach((m,index)=>{const previous=oldById.get(m.id);next.sensors.push({...previous,id:previous?.id||`S-${Date.now()}-${index}`,zone,type:m.type,displayName:m.displayName,location:m.location,value:previous?.value??null,online:previous?.online??false,updated:previous?.updated||new Date().toISOString()});});
    const validIds=new Set(next.sensors.map(s=>s.id));next.alerts=next.alerts.filter(a=>validIds.has(a.sensorId));setData(next);setWizard(null);notify(`Sensoren van Zone ${zone} opgeslagen (demo).`);
  }
  function saveZone() {const next=structuredClone(data);const old=draft.original;const name=draft.name.trim();const info={greenhouse:draft.greenhouse,crop:draft.crop,mapImage:draft.mapImage,limits:structuredClone(draft.limits)};
    if(old&&old!==name){const updated={};Object.entries(next.zones).forEach(([key,value])=>updated[key===old?name:key]=value);next.zones=updated;next.sensors.forEach(s=>{if(s.zone===old)s.zone=name;});next.alerts.forEach(a=>{if(a.zone===old)a.zone=name;});if(next.historyByZone[old]){next.historyByZone[name]=next.historyByZone[old];delete next.historyByZone[old];}}
    next.zones[name]=info;
    const prior=next.sensors.filter(s=>s.zone===name);const oldById=new Map(prior.map(s=>[s.id,s]));next.sensors=next.sensors.filter(s=>s.zone!==name);
    draft.markers.forEach((m,i)=>{const original=oldById.get(m.id);next.sensors.push({...original,id:original?.id||`${m.type==="temperature"?"T":m.type==="humidity"?"H":"P"}-${slug(name).slice(0,8).toUpperCase()||"ZONE"}-${Date.now().toString().slice(-4)}-${i}`,zone:name,type:m.type,displayName:m.displayName,location:m.location,value:original?.value??null,online:original?.online??false,updated:original?.updated||new Date().toISOString()});});
    const valid=new Set(next.sensors.map(s=>s.id));next.alerts=next.alerts.filter(a=>valid.has(a.sensorId));setData(next);setWizard(null);notify(`Zone ${name} opgeslagen (demo).`);
  }
  function advance() {if(wizard.mode==="sensors"){ if(wizard.step===1){setWizard({...wizard,step:2});setError("");return;}return saveSensors();}if(wizard.step===1){const name=draft.name.trim();if(!name)return setError("Vul een zonenaam in.");if(Object.keys(data.zones).some(z=>z.toLowerCase()===name.toLowerCase()&&z!==draft.original))return setError("Er bestaat al een zone met deze naam.");}if(wizard.step===3){for(const [type,values] of Object.entries(draft.limits)){if(values.some(v=>v===""||!Number.isFinite(Number(v)))||values.some((v,i)=>i>0&&Number(v)<=Number(values[i-1])))return setError(`Grenswaarden bij ${TYPES[type].label} moeten oplopend zijn.`);}return saveZone();}setWizard({...wizard,step:wizard.step+1});setError("");}
  function removeZone() {const name=draft.original;if(!name||!Object.hasOwn(data.zones,name))return;if(Object.keys(data.zones).length<=1)return setError("De laatste zone kan niet worden verwijderd.");if(!window.confirm(`Zone ${name} met sensoren en waarschuwingen verwijderen?`))return;const next=structuredClone(data);delete next.zones[name];next.sensors=next.sensors.filter(s=>s.zone!==name);next.alerts=next.alerts.filter(a=>a.zone!==name);delete next.historyByZone[name];setData(next);setWizard(null);notify(`Zone ${name} verwijderd.`);}
  return <main className="container container-main page"><PageIntro title="Instellingen" badge=""/><div className="settings-choice" role="tablist" aria-label="Type instellingen"><button className={`btn btn-choice ${tab==="general"?"active":""}`} role="tab" aria-selected={tab==="general"} onClick={()=>setTab("general")}>Algemene instellingen</button>{manager&&<button className={`btn btn-choice ${tab==="zones"?"active":""}`} role="tab" aria-selected={tab==="zones"} onClick={()=>setTab("zones")}>Zone-instellingen</button>}</div>
    {tab==="general"&&<section className="panel settings-view" role="tabpanel"><h2>Algemeen</h2><p className="hint">Deze voorkeuren worden in deze browser bewaard.</p><div className="row g-3 mt-1"><div className="col-md-4"><label className="form-label">Weergave<select className="form-select" value={general.theme} onChange={e=>setGeneral({...general,theme:e.target.value})}><option value="dark">Donker</option><option value="light">Licht</option></select></label></div><div className="col-md-4"><label className="form-label">Demo-verversing<select className="form-select" value={general.refreshInterval} onChange={e=>setGeneral({...general,refreshInterval:e.target.value})}><option value="30">Elke 30 seconden</option><option value="60">Elke minuut</option><option value="300">Elke 5 minuten</option><option value="manual">Handmatig</option></select></label></div><div className="col-md-4 d-flex flex-column justify-content-end gap-2"><label className="form-check form-switch"><input className="form-check-input" type="checkbox" checked={general.notifications} onChange={e=>setGeneral({...general,notifications:e.target.checked})}/> Waarschuwingsbalk tonen</label><label className="form-check form-switch"><input className="form-check-input" type="checkbox" checked={general.soundAlerts} onChange={e=>setGeneral({...general,soundAlerts:e.target.checked})}/> Geluid bij meldingen (demo)</label></div></div><button className="btn btn-green mt-3" type="button" onClick={()=>{setData(prev=>({...prev,...general}));notify("Algemene instellingen opgeslagen.");}}>Algemene instellingen opslaan</button></section>}
    {tab==="zones"&&manager&&<section className="panel settings-view" role="tabpanel"><h2>Zone-instellingen</h2><p className="hint mb-4">Maak een zone aan, wijzig een bestaande plattegrond of beheer de sensoren.</p><section className="panel mt-4" aria-labelledby="api-device-link-title">
      <h3 id="api-device-link-title">API-sensoren aan zones koppelen</h3>
      <p className="hint">De lijst wordt bij het openen opgehaald met GET /devices via de backend. Kies per API-device de zone waarin de sensor staat; elke koppeling wordt afzonderlijk opgeslagen in de database.</p>
      {apiLoading&&<p className="hint" role="status">API-devices laden…</p>}
      {apiError&&<p className="alert alert-danger" role="alert">API-koppelingen konden niet worden geladen of opgeslagen: {apiError}</p>}
      {!apiLoading&&apiConfiguration.devices.length===0&&!apiError&&<p className="hint mb-0">De sensor-API heeft via GET /devices geen devices teruggegeven. Controleer de API-configuratie en probeer het opnieuw.</p>}
      {apiConfiguration.devices.length>0&&<div className="table-responsive"><table className="table align-middle mb-0"><thead><tr><th>API-device</th><th>Zone</th><th>Actie</th></tr></thead><tbody>
        {apiConfiguration.devices.map(device=><tr key={device.id}><td><strong>{device.name}</strong><span className="d-block hint">{device.id}</span></td><td><select className="form-select" aria-label={`Zone voor ${device.name}`} value={deviceAssignments[device.id]??device.zoneName??""} onChange={event=>setDeviceAssignments(prev=>({...prev,[device.id]:event.target.value}))}><option value="">Niet gekoppeld</option>{availableZoneNames.filter(zone=>!apiConfiguration.devices.some(other=>other.id!==device.id&&other.zoneName===zone)).map(zone=><option key={zone} value={zone}>Zone {zone}</option>)}</select></td><td><button type="button" className="btn btn-green" disabled={Boolean(apiSaving[device.id])} onClick={()=>saveApiDeviceZone(device.id)}>{apiSaving[device.id]?"Opslaan…":"Opslaan"}</button></td></tr>)}
      </tbody></table></div>}
    </section>
    <div className="zone-action-grid"><button type="button" className="zone-action" onClick={()=>openWizard("new")}><strong>Nieuwe zone toevoegen</strong><span>Doorloop de wizard voor een nieuwe kaszone.</span></button><button type="button" className="zone-action" onClick={()=>openWizard("edit")}><strong>Bestaande zone wijzigen</strong><span>Pas naam, kaart en grenswaarden aan.</span></button><button type="button" className="zone-action" onClick={()=>openWizard("sensors")}><strong>Sensoren wijzigen</strong><span>Hernoem, verplaats of verwijder sensoren.</span></button></div></section>}
    {wizard&&draft&&<Modal wide title={wizard.mode==="new"?"Zone toevoegen":wizard.mode==="edit"?"Zone wijzigen":"Sensoren wijzigen"} subtitle={`Stap ${wizard.step} van 3`} onClose={()=>setWizard(null)}><div className="modal-body">
      {wizard.step===1&&<div className="row g-3">{wizard.mode==="sensors"&&<div className="col-12"><label className="form-label">Zone kiezen<select className="form-select" value={draft.original} onChange={e=>pickZone(e.target.value)}>{Object.keys(data.zones).map(z=><option key={z}>{z}</option>)}</select></label></div>}{wizard.mode==="edit"&&<div className="col-12"><label className="form-label">Zone kiezen<select className="form-select" value={draft.original} onChange={e=>pickZone(e.target.value)}>{Object.keys(data.zones).map(z=><option key={z}>{z}</option>)}</select></label></div>}
        {wizard.mode!=="sensors"&&<><div className="col-md-6"><label className="form-label">Zonenaam <span className="required">*</span><input className="form-control" required maxLength={30} value={draft.name} onChange={e=>setDraft({...draft,name:e.target.value})}/></label></div>
        <div className="col-md-3"><label className="form-label">Type kas <span className="required">*</span><select className="form-select" value={draft.greenhouse} onChange={e=>setDraft({...draft,greenhouse:e.target.value,mapImage:suggestion(e.target.value)})}>{["Glazen kas","Foliekas","Venlokas","Tunnelkas"].map(t=><option key={t}>{t}</option>)}</select></label><p className="form-text mb-0">De bijbehorende isometrische weergave wordt automatisch gebruikt.</p></div>
        <div className="col-md-3"><label className="form-label">Gewas <span className="required">*</span><select className="form-select" value={draft.crop} onChange={e=>setDraft({...draft,crop:e.target.value})}>{["Tomaat","Komkommer","Paprika","Sla","Aardbei","Kruiden"].map(t=><option key={t}>{t}</option>)}</select></label></div></>}
      </div>}
      {wizard.step===2&&<><ZoneMapEditor draft={draft} setDraft={setDraft} data={data} mode={wizard.mode} onPickZone={pickZone}/></>}
      {wizard.step===3&&<><p className="hint">Vul vier oplopende grenswaarden in voor elk sensortype.</p>{Object.entries(TYPES).map(([type,t])=><fieldset className="threshold-block" key={type}><legend>{t.label} ({t.unit})</legend><div className="row g-2">{["Gevaar onder","Streefwaarde vanaf","Streefwaarde t/m","Gevaar boven"].map((label,i)=><div className="col-6 col-lg-3" key={i}><label className="form-label small">{label}<input type="number" className="form-control" step="any" required value={draft.limits[type][i]} onChange={e=>setDraft(prev=>({...prev,limits:{...prev.limits,[type]:prev.limits[type].map((n,j)=>j===i?e.target.value:n)}}))}/></label></div>)}</div></fieldset>)}</>}
          </div><div className="modal-footer">{error&&<span className="text-danger fw-bold me-auto" role="alert">{error}</span>}{wizard.mode==="edit"&&wizard.step===1&&<button className="btn btn-outline-danger me-auto" type="button" onClick={removeZone}>Kas verwijderen</button>}{wizard.step>1&&<button className="btn btn-choice btn-inline-arrow" type="button" onClick={()=>{setWizard({...wizard,step:wizard.step-1});setError("");}}><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M19 12H5m6-6-6 6 6 6"/></svg><span>Vorige</span></button>}<button className="btn btn-green" type="button" onClick={advance}>{wizard.mode==="sensors"&&wizard.step===2?"Sensoren opslaan":wizard.step===3?wizard.mode==="edit"?"Instellingen opslaan":"Zone opslaan":"Volgende →"}</button></div></Modal>}
  </main>;
}
