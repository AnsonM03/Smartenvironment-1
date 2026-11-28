import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useDemo } from "../context/DemoContext.jsx";
import { STATUS } from "../lib/domain.js";
import { Badge, PageIntro, SelectionBar } from "../components/Common.jsx";
export default function Alerts() {
  const { data, setData, notify } = useDemo();
  const navigate = useNavigate();
  const [filter,setFilter] = useState("active");
  const [selected,setSelected] = useState([]);
  const items = useMemo(() => data.alerts.filter(a => filter === "all" || (filter === "active" ? a.state !== "resolved" : a.state === "resolved")).sort((a,b) => new Date(b.created) - new Date(a.created)), [data.alerts,filter]);
  const visibleIds = items.map(a => a.id);
  const allChecked = !!visibleIds.length && visibleIds.every(id => selected.includes(id));
  const toggle = (id, checked) => setSelected(prev => checked ? [...new Set([...prev,id])] : prev.filter(x => x !== id));
  const selectVisible = checked => setSelected(prev => checked ? [...new Set([...prev,...visibleIds])] : prev.filter(id => !visibleIds.includes(id)));
  function update(ids, state, confirmBulk = false) {
    const matching = data.alerts.filter(a => ids.includes(a.id) && a.state !== state);
    if (!matching.length) return notify("De gekozen meldingen hebben deze status al.");
    if (confirmBulk && !window.confirm(`${matching.length} melding(en) bijwerken?`)) return;
    setData(prev => ({ ...prev, alerts: prev.alerts.map(a => ids.includes(a.id) ? { ...a, state, ...(state === "resolved" ? { resolved: new Date().toISOString() } : { resolved: null }) } : a) }));
    setSelected(prev => prev.filter(id => !ids.includes(id)));
    notify(`${matching.length} demo-melding(en) bijgewerkt.`);
  }
  return <main className="container container-main page"><PageIntro title="Waarschuwingen" badge="DEMO-MELDINGEN"/>
    <div className="panel mb-4"><label className="form-label" htmlFor="alert-filter">Toon meldingen</label><select className="form-select" id="alert-filter" value={filter} onChange={e => setFilter(e.target.value)} style={{maxWidth:250}}><option value="active">Open en in behandeling</option><option value="all">Alle meldingen</option><option value="resolved">Afgehandeld</option></select></div>
    <SelectionBar checkbox noun="meldingen" count={selected.length} checked={allChecked} indeterminate={visibleIds.some(id => selected.includes(id)) && !allChecked} onToggle={selectVisible} onSelectAll={() => selectVisible(true)} onClear={() => setSelected([])}>
      <button className="btn btn-choice btn-sm" type="button" disabled={!selected.length} onClick={() => update(selected,"working",true)}>In behandeling</button>
      <button className="btn btn-green btn-sm" type="button" disabled={!selected.length} onClick={() => update(selected,"resolved",true)}>Afhandelen</button>
    </SelectionBar>
    <div className="panel alerts-panel" aria-live="polite">{!items.length && <p className="hint mb-0">Geen meldingen in deze categorie.</p>}{items.map(alert => <article key={alert.id} className={`warning-card severity-${alert.level}`}>
      <div className="alert-select"><input type="checkbox" className="form-check-input row-check" aria-label={`Selecteer melding ${alert.title}`} checked={selected.includes(alert.id)} onChange={e => toggle(alert.id,e.target.checked)}/></div>
      <div className="alert-body"><h3>{alert.title || `${alert.sensorId} · Zone ${alert.zone}`}</h3><p>{alert.description || `Controleer sensor ${alert.sensorId} in zone ${alert.zone}.`}</p><div className="d-flex flex-wrap gap-2 align-items-center"><Badge type={STATUS[alert.level]?.[1] || "warning"}>{STATUS[alert.level]?.[0] || "Melding"}</Badge><Badge type={alert.state === "resolved" ? "good" : "warning"}>{alert.state === "resolved" ? "Afgehandeld" : alert.state === "working" ? "In behandeling" : "Open"}</Badge><small className="hint">Gemeld: {new Date(alert.created).toLocaleString("nl-NL")}</small>{alert.resolved && <small className="hint">Afgehandeld: {new Date(alert.resolved).toLocaleString("nl-NL")}</small>}</div></div>
      <div className="actions"><button className="btn btn-choice btn-sm" type="button" onClick={() => navigate(`/sensors?zone=${encodeURIComponent(alert.zone)}&alert=${encodeURIComponent(alert.id)}`)}>Details</button>{alert.state === "open" && <button className="btn btn-choice btn-sm" onClick={() => update([alert.id],"working")} type="button">In behandeling</button>}{alert.state !== "resolved" ? <button className="btn btn-green btn-sm" onClick={() => update([alert.id],"resolved")} type="button">Afhandelen</button> : <button className="btn btn-choice btn-sm" onClick={() => update([alert.id],"open")} type="button">Heropenen</button>}</div>
    </article>)}</div>
  </main>;
}
