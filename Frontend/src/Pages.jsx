import React, { useEffect, useState } from "react";
import { store, TYPES, STATUS, START_ZONES, fmt, sensorState } from "./state.js";
import { updateSensorDetails } from "./sensor-management.js";
import { getIsometricScene, projectSensorToIsometric } from "./isometric-map.js";
import { Charts, Measurements } from "./Measurements.jsx";

const dateLabel = time => new Date(time).toLocaleString("nl-NL");
const zoneNames = () => Object.keys(store.zones);

function SensorMap({ zone, sensors, select }) {
  const scene = getIsometricScene(store.zones[zone]);
  if (!scene) return <p>Voor deze zone is geen kasplattegrond beschikbaar.</p>;
  return <svg viewBox="0 0 1000 760" width="100%" role="group" aria-label={scene.name}>
    <image href={`/${scene.image}`} width="1000" height="760" />
    {sensors.map(sensor => {
      const { x, y } = projectSensorToIsometric(sensor.location, scene);
      return <g key={sensor.id} role="button" tabIndex={0}
        aria-label={sensor.displayName || sensor.id} onClick={() => select(sensor.id)}
        onKeyDown={event => {
          if (["Enter", " "].includes(event.key)) {
            event.preventDefault();
            select(sensor.id);
          }
        }}>
        <circle cx={x} cy={y} r="17" fill="#397346" stroke="white" strokeWidth="4" />
        <title>{sensor.displayName || sensor.id}</title>
      </g>;
    })}
  </svg>;
}

function SensorDetails({ sensor, admin, save, select }) {
  const [error, setError] = useState("");
  return <form className="panel mb-4" onSubmit={event => {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const result = updateSensorDetails(store, sensor.id, {
      id: fields.get("id"), displayName: fields.get("name"), zone: fields.get("zone"),
      location: { x: fields.get("x"), y: fields.get("y") },
    });
    if (!result.ok) return setError(result.error);
    select(result.sensor.id);
    save("Sensorgegevens opgeslagen.");
  }}>
    <h3>{sensor.displayName || sensor.id}</h3>
    <p>{TYPES[sensor.type].label} · {STATUS[sensorState(sensor)][0]}</p>
    {admin && <div className="d-flex flex-wrap gap-3">
      <label>ID<input className="form-control" name="id" defaultValue={sensor.id} required maxLength={50} /></label>
      <label>Naam<input className="form-control" name="name" defaultValue={sensor.displayName} maxLength={40} /></label>
      <label>Zone<select className="form-select" name="zone" defaultValue={sensor.zone}>
        {zoneNames().map(zone => <option key={zone}>{zone}</option>)}
      </select></label>
      {["x", "y"].map(axis => <label key={axis}>{axis.toUpperCase()} (%)<input className="form-control"
        name={axis} type="number" min="0" max="100" step="any" defaultValue={sensor.location[axis]} required /></label>)}
      <button className="btn btn-choice" type="submit">Opslaan</button>
    </div>}
    {error && <p role="alert">{error}</p>}
  </form>;
}

export function Sensors({ admin, save }) {
  const params = new URLSearchParams(location.hash.split("?")[1]);
  const linkedAlert = store.alerts.find(alert => alert.id === params.get("alert"));
  const [zone, setZone] = useState(params.get("zone") || linkedAlert?.zone || "");
  const [selected, select] = useState(linkedAlert?.sensorId || "");
  const [status, setStatus] = useState(params.get("status") || "all");
  const sensors = store.sensors.filter(sensor => sensor.zone === zone);
  const detail = store.sensors.find(sensor => sensor.id === selected);

  function refresh() {
    const time = new Date().toISOString();
    const active = new Set(store.alerts.filter(alert => alert.state !== "resolved").map(alert => alert.key));
    for (const sensor of store.sensors) {
      if (sensor.online && Number.isFinite(sensor.value)) {
        sensor.value += (Math.random() - .5) * (sensor.type === "humidity" ? 3 : 1);
        sensor.updated = time;
      }
      const level = sensorState(sensor);
      const key = `${sensor.id}-${level}`;
      if (store.notifications && ["danger", "warning", "offline"].includes(level) && !active.has(key)) {
        store.alerts.unshift({
          id: crypto.randomUUID(), key, sensorId: sensor.id, zone: sensor.zone, type: sensor.type,
          value: sensor.value, level, title: STATUS[level][0], description: TYPES[sensor.type].label,
          created: time, state: "open"
        });
        active.add(key);
      }
    }
    for (const name of zoneNames()) {
      const history = store.historyByZone[name] ||= {};
      for (const type of Object.keys(TYPES)) {
        const values = store.sensors.filter(sensor => sensor.zone === name && sensor.type === type
          && sensor.online && Number.isFinite(sensor.value)).map(sensor => sensor.value);
        if (values.length) history[type] = [...(history[type] || []), {
          time, value: values.reduce((sum, value) => sum + value, 0) / values.length
        }].slice(-48);
      }
    }
    save();
  }

  useEffect(() => {
    const seconds = Number(store.refreshInterval);
    if (!Number.isFinite(seconds) || seconds <= 0) return;
    const timer = setInterval(refresh, seconds * 1000);
    return () => clearInterval(timer);
  }, [store.refreshInterval]);

  return <>
    <h1>Sensordata</h1>
    <section className="panel mb-4">
      <h2>Sensoroverzicht per zone</h2>
      <p>Demo-sensoren en demo-historie</p>
      <label>Zone <select className="form-select w-auto" value={zone}
        onChange={event => { setZone(event.target.value); select(""); }}>
        <option value="">Kies een zone</option>
        {zoneNames().map(name => <option key={name}>{name}</option>)}
      </select></label>
      <button className="btn btn-choice ms-2" onClick={refresh}>Demo verversen</button>
      {Object.hasOwn(store.zones, zone) && <>
        <SensorMap zone={zone} sensors={sensors} select={select} />
        <label>Sensorstatus <select className="form-select w-auto" value={status}
          onChange={event => setStatus(event.target.value)}>
          <option value="all">Alle statussen</option>
          {Object.entries(STATUS).map(([key, [label]]) => <option key={key} value={key}>{label}</option>)}
        </select></label>
        <div className="table-responsive"><table className="table">
          <thead><tr><th>Sensor</th><th>Meetwaarde</th><th>Status</th></tr></thead>
          <tbody>{sensors.filter(sensor => status === "all" || sensorState(sensor) === status).map(sensor => {
            const metric = TYPES[sensor.type];
            return <tr key={sensor.id}>
              <td><button className="btn btn-choice" onClick={() => select(sensor.id)}>{sensor.displayName || sensor.id}</button></td>
              <td>{sensor.online ? `${fmt(sensor.value, metric.decimals)} ${metric.unit}` : "—"}</td>
              <td>{STATUS[sensorState(sensor)][0]}</td>
            </tr>;
          })}</tbody>
        </table></div>
        {detail?.zone === zone && <SensorDetails key={detail.id} sensor={detail} admin={admin} save={save} select={select} />}
        <h3>Historisch zone-overzicht</h3>
        <Charts series={store.historyByZone[zone] || {}} />
      </>}
    </section>
    <Measurements />
  </>;
}

export function Alerts({ admin, save }) {
  const [filter, setFilter] = useState("active");
  const items = store.alerts.filter(alert => filter === "all"
    || (filter === "active" ? alert.state !== "resolved" : alert.state === "resolved"));
  return <section className="panel">
    <h1>Waarschuwingen</h1>
    <label>Status <select className="form-select w-auto" value={filter} onChange={event => setFilter(event.target.value)}>
      <option value="active">Actief</option><option value="resolved">Afgehandeld</option><option value="all">Alles</option>
    </select></label>
    {!items.length && <p>Geen waarschuwingen.</p>}
    {items.map(alert => <article key={alert.id} className="panel my-3">
      <h2>{alert.title}</h2><p>{alert.description}</p>
      <p>{alert.zone} · {alert.state} · {dateLabel(alert.created)}</p>
      <a href={`/#sensors.html?alert=${encodeURIComponent(alert.id)}`}>Sensor bekijken</a>
      {admin && (alert.state === "resolved" ? ["open"] : ["working", "resolved"]).map(state =>
        <button key={state} className="btn btn-choice ms-2" disabled={alert.state === state} onClick={() => {
          alert.state = state;
          if (state === "resolved") alert.resolved = new Date().toISOString();
          else delete alert.resolved;
          save("Waarschuwing bijgewerkt.");
        }}>{{ open: "Heropenen", working: "In behandeling", resolved: "Afhandelen" }[state]}</button>)}
    </article>)}
  </section>;
}

function ZoneForm({ name, save, onSaved }) {
  const zone = store.zones[name] || START_ZONES.Noord;
  const [error, setError] = useState("");
  return <form className="panel" onSubmit={event => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const next = String(data.get("name")).trim();
    if (!next || zoneNames().some(key => key !== name && key.toLowerCase() === next.toLowerCase())) {
      return setError("Kies een unieke zonenaam.");
    }
    const limits = Object.fromEntries(Object.keys(TYPES).map(type => [
      type, [0, 1, 2, 3].map(index => Number(data.get(`${type}-${index}`)))
    ]));
    if (Object.values(limits).some(list => list.some((value, index) => index && value < list[index - 1]))) {
      return setError("Vul de grenswaarden in oplopende volgorde in.");
    }
    if (name && name !== next) {
      delete store.zones[name];
      for (const item of [...store.sensors, ...store.alerts]) if (item.zone === name) item.zone = next;
      store.historyByZone[next] = store.historyByZone[name];
      delete store.historyByZone[name];
    }
    Object.defineProperty(store.zones, next, {
      value: { ...(name ? zone : {}), greenhouse: data.get("greenhouse"), crop: data.get("crop"), limits },
      enumerable: true, configurable: true, writable: true
    });
    onSaved(next);
    setError("");
    save("Zone opgeslagen.");
  }}>
    <label>Naam<input name="name" className="form-control" defaultValue={name} required /></label>{" "}
    <label>Kastype<select name="greenhouse" className="form-select" defaultValue={zone.greenhouse}>
      {[...new Set([zone.greenhouse, "Glazen kas", "Foliekas"])].map(value => <option key={value}>{value}</option>)}
    </select></label>{" "}
    <label>Gewas<input name="crop" className="form-control" defaultValue={zone.crop} required /></label>
    {Object.entries(TYPES).map(([type, metric]) => <fieldset key={type} className="my-3">
      <legend>{metric.label} ({metric.unit})</legend>
      <div className="d-flex gap-2 flex-wrap">{["Gevaar onder", "Streefwaarde onder", "Streefwaarde boven", "Gevaar boven"]
        .map((label, index) => <label key={label}>{label}<input className="form-control" type="number" step="any"
          name={`${type}-${index}`} defaultValue={zone.limits?.[type]?.[index]} required /></label>)}</div>
    </fieldset>)}
    {error && <p role="alert">{error}</p>}
    <button className="btn btn-choice" type="submit">Zone opslaan</button>
  </form>;
}

export function Settings({ admin, save }) {
  const [zone, setZone] = useState(zoneNames()[0] || "");
  return <>
    <h1>Instellingen</h1>
    <section className="panel mb-4">
      <h2>Weergave</h2>
      <label>Thema <select className="form-select w-auto" value={store.theme}
        onChange={event => { store.theme = event.target.value; save("Thema opgeslagen."); }}>
        <option value="light">Licht</option><option value="dark">Donker</option>
      </select></label>{" "}
      <label>Demo verversen <select className="form-select w-auto" value={store.refreshInterval}
        onChange={event => { store.refreshInterval = event.target.value; save("Interval opgeslagen."); }}>
        <option value="manual">Handmatig</option>
        {[10, 15, 30, 60, 120, 300].map(seconds => <option key={seconds} value={seconds}>{seconds} seconden</option>)}
      </select></label>{" "}
      <label><input type="checkbox" checked={store.notifications}
        onChange={event => { store.notifications = event.target.checked; save("Meldingen bijgewerkt."); }} /> Demo-meldingen</label>
    </section>
    {admin && <section>
      <h2>Zones beheren</h2>
      <label>Zone <select className="form-select w-auto" value={zone} onChange={event => setZone(event.target.value)}>
        <option value="">Nieuwe zone</option>
        {zoneNames().map(name => <option key={name}>{name}</option>)}
      </select></label>
      <ZoneForm key={zone} name={zone} save={save} onSaved={setZone} />
    </section>}
  </>;
}

export function Management({ save }) {
  const [search, setSearch] = useState("");
  const [role, setRole] = useState("all");
  const [error, setError] = useState("");
  const owner = store.role === "owner";
  const roles = owner ? ["Viewer", "Admin"] : ["Viewer"];
  const users = store.users.filter(user => (role === "all" || user.role === role)
    && `${user.name} ${user.email}`.toLowerCase().includes(search.toLowerCase()));
  return <section className="panel">
    <h1>Beheer</h1>
    <label>Zoeken<input className="form-control" value={search} onChange={event => setSearch(event.target.value)} /></label>{" "}
    <label>Rol<select className="form-select" value={role} onChange={event => setRole(event.target.value)}>
      {["all", "Owner", "Admin", "Viewer"].map(value => <option key={value} value={value}>{value === "all" ? "Alle rollen" : value}</option>)}
    </select></label>
    <div className="table-responsive"><table className="table">
      <thead><tr><th>Naam</th><th>E-mail</th><th>Rol</th><th>Actie</th></tr></thead>
      <tbody>{users.map(user => {
        const editable = !user.locked && (owner || user.role === "Viewer");
        return <tr key={user.id}>
          <td>{user.name}</td><td>{user.email}</td><td>{editable
            ? <select aria-label={`Rol van ${user.name}`} value={user.role} onChange={event => {
              user.role = event.target.value;
              save("Rol opgeslagen.");
            }}>{roles.map(value => <option key={value}>{value}</option>)}</select> : user.role}</td>
          <td>{editable && <button className="btn btn-choice" onClick={() => {
            if (!window.confirm(`${user.name} verwijderen?`)) return;
            store.users = store.users.filter(item => item.id !== user.id);
            save("Gebruiker verwijderd.");
          }}>Verwijderen</button>}</td>
        </tr>;
      })}</tbody>
    </table></div>
    <h2>Gebruiker toevoegen</h2>
    <form className="d-flex gap-2 flex-wrap align-items-end" onSubmit={event => {
      event.preventDefault();
      const data = new FormData(event.currentTarget);
      const name = String(data.get("name")).trim();
      const email = String(data.get("email")).trim().toLowerCase();
      if (!name || store.users.some(user => user.email.toLowerCase() === email)) {
        return setError("Vul een naam en een uniek e-mailadres in.");
      }
      const selected = data.get("role");
      store.users.push({ id: crypto.randomUUID(), name, email, role: roles.includes(selected) ? selected : "Viewer" });
      event.currentTarget.reset();
      setError("");
      save("Gebruiker toegevoegd.");
    }}>
      <label>Naam<input className="form-control" name="name" required maxLength={60} /></label>
      <label>E-mail<input className="form-control" name="email" type="email" required /></label>
      <label>Rol<select className="form-select" name="role">{roles.map(value => <option key={value}>{value}</option>)}</select></label>
      <button type="submit" className="btn btn-choice">Toevoegen</button>
      {error && <p role="alert">{error}</p>}
    </form>
  </section>;
}
