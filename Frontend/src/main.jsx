import React, { useEffect, useReducer, useState } from "react";
import { createRoot } from "react-dom/client";
import { store, persist } from "./state.js";
import { Sensors, Settings, Alerts, Management } from "./Pages.jsx";

const pages = [
  ["index.html", "Dashboard", Home],
  ["sensors.html", "Sensordata", Sensors],
  ["alerts.html", "Waarschuwingen", Alerts],
  ["settings.html", "Instellingen", Settings],
  ["management.html", "Beheer", Management],
];

function Home() {
  const active = store.alerts.filter(alert => alert.state !== "resolved").length;
  return <section className="home">
    <h1>Inzicht in het klimaat van de kas</h1>
    <div className="stat-strip">
      <a className="stat" href="/#sensors.html"><strong>{Object.keys(store.zones).length}</strong> Actieve zones</a>
      <a className="stat" href="/#sensors.html"><strong>{store.sensors.filter(sensor => sensor.online).length}</strong> Demo-sensoren online</a>
      <a className="stat" href="/#alerts.html"><strong>{active}</strong> Open waarschuwingen</a>
    </div>
  </section>;
}

function App() {
  const [, redraw] = useReducer(value => value + 1, 0);
  const [message, setMessage] = useState("");
  const currentPath = location.hash.slice(1).split("?")[0] || "index.html";
  const current = pages.find(([path]) => path === currentPath) || pages[0];
  const Page = current[2];
  useEffect(() => {
    window.addEventListener("hashchange", redraw);
    return () => window.removeEventListener("hashchange", redraw);
  }, []);
  const admin = ["owner", "admin"].includes(store.role);
  const activeAlerts = store.alerts.filter(alert => alert.state !== "resolved").length;

  function save(text = "") {
    persist();
    setMessage(text);
    redraw();
  }
  useEffect(() => {
    document.body.dataset.theme = store.theme;
    document.title = `Smart Greenhouse | ${current[1]}`;
  }, [store.theme, current]);

  return <>
    <header className="topbar">
      <nav className="navbar container d-flex gap-3 flex-wrap" aria-label="Hoofdnavigatie">
        <a className="brand" href="/#index.html">Smart Greenhouse</a>
        {pages.filter(([path]) => path !== "management.html" || admin).map(([path, label]) =>
          <a className="nav-link" key={path} href={`/#${path}`}
            aria-current={path === current[0] ? "page" : undefined}>
            {label}{path === "alerts.html" ? ` (${activeAlerts})` : ""}
          </a>)}
        <select className="role-picker" aria-label="Demo-gebruikersrol" value={store.role}
          onChange={event => { store.role = event.target.value; save(); }}>
          <option value="owner">Owner</option><option value="admin">Beheerder</option><option value="user">Gebruiker</option>
        </select>
      </nav>
    </header>
    <main className="container container-main page">
      {message && <p role="status">{message}</p>}
      {current[0] === "management.html" && !admin
        ? <p>Je hebt geen beheerrechten in deze demo.</p>
        : <Page save={save} admin={admin} />}
    </main>
    <footer className="footer">© {new Date().getFullYear()} Smart Greenhouse · HBO-ICT</footer>
  </>;
}

createRoot(document.getElementById("root")).render(<App />);
