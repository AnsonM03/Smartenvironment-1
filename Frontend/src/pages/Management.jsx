import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useDemo } from "../context/DemoContext.jsx";
import { ActionsMenu, Modal, PageIntro, SelectionBar } from "../components/Common.jsx";
import { activeAlerts } from "../lib/domain.js";
function CategoryIcon({ name }) {
  const paths = {
    gebruikers: <><circle cx="9" cy="8" r="3"/><path d="M3 20v-2a6 6 0 0 1 12 0v2M17 11a3 3 0 1 0-1-6M17 14c3 0 4 2 4 5v1"/></>,
    sensoren: <><circle cx="12" cy="15" r="2"/><path d="M12 17v4M7 10a6 6 0 0 0 0 9M17 10a6 6 0 0 1 0 9M4 7a10 10 0 0 0 0 15M20 7a10 10 0 0 1 0 15"/></>,
    zones: <><path d="m2 11 10-8 10 8v10H2zM9 21V13h6v8M2 11h20"/></>,
    waarschuwingen: <><path d="M12 3 2 21h20L12 3ZM12 10v5M12 18v1"/></>,
    instellingen: <><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M18.4 5.6 17 7M7 17l-1.4 1.4"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="2"/></>
  };
  return <svg viewBox="0 0 24 24" width="36" height="36" stroke="currentColor" fill="none" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.7" aria-hidden="true">{paths[name]}</svg>;
}
const categories = [
  { id: "gebruikers", label: "Gebruikers", icon: "♧" },
  { id: "sensoren", label: "Sensoren", icon: "◉" },
  { id: "zones", label: "Kaszones", icon: "⌂" },
  { id: "waarschuwingen", label: "Waarschuwingen", icon: "⚠" },
  { id: "instellingen", label: "Instellingen", icon: "⚙" },
];
const blankUser = { name:"", email:"", role:"Viewer" };
export default function Management() {
  const { data,setData,notify } = useDemo();
  const [active,setActive] = useState(() => { try { const keys=JSON.parse(localStorage.getItem("smart-greenhouse-beheer-selectie") || "null"); return Array.isArray(keys)?keys:["gebruikers"]; } catch {return ["gebruikers"];} });
  useEffect(() => { try { localStorage.setItem("smart-greenhouse-beheer-selectie", JSON.stringify(active)); } catch {/* Browseropslag is optioneel. */} },[active]);
  useEffect(() => { try { localStorage.setItem("smart-greenhouse-beheer-selectie", JSON.stringify(active)); } catch { /* optional */ } }, [active]);
  const [query,setQuery] = useState("");
  const [role,setRole] = useState("all");
  const [selectedUsers,setSelectedUsers] = useState([]);
  const [selectedZones,setSelectedZones] = useState([]);
  const [page,setPage] = useState(1);
  const [editor,setEditor] = useState(null);
  const [form,setForm] = useState(blankUser);
  const [error,setError] = useState("");
  const isOwner = data.role === "owner";
  const canEdit = user => !user.locked && (isOwner || user.role === "Viewer");
  const users = useMemo(() => data.users.filter(u => (role === "all" || u.role === role) && `${u.name} ${u.email}`.toLowerCase().includes(query.trim().toLowerCase())),[data.users,role,query]);
  const pages = Math.max(1, Math.ceil(users.length/7));
  const currentPage = Math.min(page,pages);
  const filtered = users.slice((currentPage-1)*7,currentPage*7);
  const zones = Object.keys(data.zones);
  const selectUsers = checked => setSelectedUsers(prev=>checked ? [...new Set([...prev,...users.map(u=>u.id)])] : prev.filter(id=>!users.some(u=>u.id===id)));
  const selectZones = checked => setSelectedZones(prev=>checked ? [...new Set([...prev,...zones])] : prev.filter(z=>!zones.includes(z)));
  const toggleCategory = key => setActive(prev=>{const next=prev.includes(key)?prev.filter(k=>k!==key):[...prev,key];try{localStorage.setItem("smart-greenhouse-beheer-selectie",JSON.stringify(next));}catch{/* optional */}return next;});
  function newUser() {setEditor({ mode:"new" });setForm(blankUser);setError("");}
  function openUser(user,mode) {setEditor({mode,id:user.id});setForm({name:user.name,email:user.email,role:user.role});setError("");}
  function deleteUsers(ids) {const deletable=data.users.filter(u=>ids.includes(u.id)&&canEdit(u));if(!deletable.length)return notify("Geen verwijderbare gebruikers geselecteerd.");if(!window.confirm(`${deletable.length} demo-gebruiker(s) verwijderen?`))return;const gone=deletable.map(u=>u.id);setData(prev=>({...prev,users:prev.users.filter(u=>!gone.includes(u.id))}));setSelectedUsers(prev=>prev.filter(id=>!gone.includes(id)));notify(`${deletable.length} gebruiker(s) verwijderd.`);}
  function saveUser(event) {event.preventDefault();const name=form.name.trim(),email=form.email.trim().toLowerCase();if(!name||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))return setError("Vul een naam en een geldig e-mailadres in.");if(data.users.some(u=>u.email.toLowerCase()===email&&u.id!==editor.id))return setError("Dit e-mailadres bestaat al.");if(editor.mode==="new"){
      const user = {id:`u-${crypto.randomUUID?.()||Date.now()}`,name,email,role:isOwner?form.role:"Viewer"};setData(prev=>({...prev,users:[...prev.users,user]}));notify(`${name} toegevoegd (demo).`);
    } else {const user=data.users.find(u=>u.id===editor.id);if(!user||!canEdit(user))return setError("Je hebt geen toestemming voor deze wijziging.");setData(prev=>({...prev,users:prev.users.map(u=>u.id===editor.id?{...u,name,email,role:isOwner?form.role:u.role}:u)}));notify("Gebruiker bijgewerkt (demo).");}
    setEditor(null);setQuery("");setRole("all");setPage(1);
  }
  const summary = {
    gebruikers:`${data.users.length} gebruikers`, sensoren:`${data.sensors.length} sensoren`, zones:`${zones.length} zones`,waarschuwingen:`${activeAlerts(data).length} actief`, instellingen:"Voorkeuren"
  };
  return <main className="container container-main page"><PageIntro title="Beheer" badge=""/>
    <section className="panel mb-4"><div className="section-bar"><h2>Onderdelen selecteren</h2><div className="d-flex gap-2"><button className="btn btn-choice btn-sm" type="button" onClick={()=>setActive(categories.map(c=>c.id))}>Alles selecteren</button><button className="btn btn-choice btn-sm" type="button" onClick={()=>setActive([])}>Wissen</button></div></div>
      <div className="beheer-kiezer">{categories.map(c=><label key={c.id} className="beheer-checkbox"><input type="checkbox" className="beheer-checkbox__input" checked={active.includes(c.id)} onChange={()=>toggleCategory(c.id)}/><span className="beheer-checkbox__tile"><span className="beheer-checkbox__check" aria-hidden="true">✓</span><CategoryIcon name={c.id}/><strong>{c.label}</strong><small>{summary[c.id]}</small></span></label>)}</div>
      <p className="hint mt-3 mb-0">{active.length} {active.length===1?"onderdeel":"onderdelen"} geselecteerd</p>
    </section>
    {!active.length&&<div className="panel mb-4 text-center">Selecteer hierboven een onderdeel om de beheeropties te bekijken.</div>}
    <div className="beheer-shortcuts mb-4">
      {active.includes("sensoren")&&<section className="panel"><h2>Sensoren</h2><p>{data.sensors.length} sensoren verdeeld over {zones.length} zones.</p><Link className="btn btn-green" to="/sensors">Sensoren bekijken →</Link></section>}
      {active.includes("zones")&&<section className="panel"><div className="section-bar"><h2>Kaszones</h2><Link className="btn btn-choice btn-sm" to="/settings?manage=zones">Zonebeheer →</Link></div><SelectionBar count={selectedZones.length} noun="zones" onSelectAll={()=>selectZones(true)} onClear={()=>setSelectedZones([])} /><div className="table-responsive"><table className="table align-middle compact-table"><thead><tr><th><input className="form-check-input row-check" type="checkbox" aria-label="Alle zones selecteren" checked={zones.length>0&&zones.every(z=>selectedZones.includes(z))} onChange={e=>selectZones(e.target.checked)}/></th><th>Zone</th><th>Kas</th><th>Gewas</th><th>Sensoren</th><th>Acties</th></tr></thead><tbody>{zones.map(name=><tr key={name}><td><input className="form-check-input row-check" type="checkbox" checked={selectedZones.includes(name)} aria-label={`Selecteer Zone ${name}`} onChange={e=>setSelectedZones(prev=>e.target.checked?[...new Set([...prev,name])]:prev.filter(z=>z!==name))}/></td><td>Zone {name}</td><td>{data.zones[name].greenhouse}</td><td>{data.zones[name].crop}</td><td>{data.sensors.filter(s=>s.zone===name).length}</td><td><Link className="btn btn-choice btn-sm" to={`/sensors?zone=${encodeURIComponent(name)}`}>Bekijken</Link></td></tr>)}</tbody></table></div></section>}
      {active.includes("waarschuwingen")&&<section className="panel"><h2>Waarschuwingen</h2><p>{activeAlerts(data).length} meldingen om te bekijken.</p><Link className="btn btn-green" to="/alerts">Waarschuwingen bekijken →</Link></section>}
      {active.includes("instellingen")&&<section className="panel"><h2>Instellingen</h2><Link className="btn btn-green" to="/settings">Instellingen openen →</Link></section>}
    </div>
    {active.includes("gebruikers")&&<section className="panel mb-4"><div className="section-bar users-heading"><h2>Gebruikers</h2><div className="users-toolbar-actions"><select className="form-select" aria-label="Filter op rol" value={role} onChange={e=>{setRole(e.target.value);setPage(1);}}><option value="all">Alle rollen</option><option>Owner</option><option>Admin</option><option>Viewer</option></select><button className="btn btn-green" type="button" onClick={newUser}>+ Nieuwe gebruiker</button></div></div>
      <div className="list-controls users-search"><input className="form-control" aria-label="Zoek gebruikers" placeholder="Zoek op naam of e-mail" value={query} onChange={e=>{setQuery(e.target.value);setPage(1);}}/></div>
      <SelectionBar count={selectedUsers.length} noun="gebruikers" onSelectAll={()=>selectUsers(true)} onClear={()=>setSelectedUsers([])}><button type="button" className="btn btn-outline-danger btn-sm" disabled={!selectedUsers.some(id=>data.users.some(u=>u.id===id&&canEdit(u)))} onClick={()=>deleteUsers(selectedUsers)}>Verwijder geselecteerde</button></SelectionBar>
      <div className="table-responsive"><table className="table align-middle compact-table"><thead><tr><th><input className="form-check-input row-check" type="checkbox" aria-label="Alle gefilterde gebruikers selecteren" checked={users.length>0&&users.every(u=>selectedUsers.includes(u.id))} onChange={e=>selectUsers(e.target.checked)}/></th><th>NAAM</th><th>E-MAIL</th><th>ROL</th><th>ACTIES</th></tr></thead><tbody>{filtered.map(user=><tr key={user.id}><td><input type="checkbox" className="form-check-input row-check" aria-label={`Selecteer ${user.name}`} checked={selectedUsers.includes(user.id)} onChange={e=>setSelectedUsers(prev=>e.target.checked?[...new Set([...prev,user.id])]:prev.filter(id=>id!==user.id))}/></td><td>{user.name}</td><td>{user.email}</td><td><span className="role-chip">{user.role}</span></td><td className="actions-column"><ActionsMenu label={`Acties voor ${user.name}`} actions={[{label:"Inzien",onClick:()=>openUser(user,"view")},...(canEdit(user)?[{label:"Wijzigen",onClick:()=>openUser(user,"edit")},{label:"Verwijderen",danger:true,onClick:()=>deleteUsers([user.id])}]:[])]}/></td></tr>)}</tbody></table></div>
      <div className="list-footer"><span className="hint">{users.length} gebruiker(s) in dit filter</span><div className="pager"><button type="button" className="btn btn-choice btn-sm" disabled={currentPage<=1} onClick={()=>setPage(v=>v-1)}>← Vorige</button><span>{currentPage} / {pages}</span><button type="button" className="btn btn-choice btn-sm" disabled={currentPage>=pages} onClick={()=>setPage(v=>v+1)}>Volgende →</button></div></div>
    </section>}
    {editor&&<Modal title={editor.mode==="new"?"Nieuwe gebruiker":editor.mode==="view"?"Gebruiker bekijken":"Gebruiker wijzigen"} onClose={()=>setEditor(null)}><form onSubmit={saveUser}><div className="modal-body"><p className="hint">Deze gegevens worden alleen in de browser bewaard (demo).</p><label className="form-label" htmlFor="user-name">Naam</label><input id="user-name" className="form-control mb-3" value={form.name} disabled={editor.mode==="view"} maxLength={60} required onChange={e=>setForm({...form,name:e.target.value})}/><label className="form-label" htmlFor="user-email">E-mail</label><input id="user-email" type="email" className="form-control mb-3" value={form.email} disabled={editor.mode==="view"} maxLength={120} required onChange={e=>setForm({...form,email:e.target.value})}/><label className="form-label" htmlFor="user-role">Rol</label><select id="user-role" className="form-select" value={form.role} disabled={editor.mode==="view"||!isOwner} onChange={e=>setForm({...form,role:e.target.value})}><option>Viewer</option><option>Admin</option>{editor.mode!=="new"&&form.role==="Owner"&&<option>Owner</option>}</select>{error&&<p role="alert" className="text-danger mt-3">{error}</p>}</div><div className="modal-footer"><button type="button" className="btn btn-choice" onClick={()=>setEditor(null)}>{editor.mode==="new"?"Annuleren":"Sluiten"}</button>{editor.mode!=="view"&&<button className="btn btn-green" type="submit">{editor.mode==="new"?"Toevoegen":"Opslaan"}</button>}</div></form></Modal>}
  </main>;
}
