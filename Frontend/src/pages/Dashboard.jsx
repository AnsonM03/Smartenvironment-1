import { Link, useNavigate } from "react-router-dom";
import { useMeasurementAlerts } from "../context/MeasurementAlertsContext.jsx";
import { useDemo } from "../context/DemoContext.jsx";
import { canManage } from "../lib/domain.js";

export default function Dashboard() {
  const { data } = useDemo();
  const navigate = useNavigate();
  const { alerts, loading: alertsLoading, error: alertsError, fetchedAt } = useMeasurementAlerts();
  const warnings = alerts.filter(alert => alert.state !== "resolved");
  return <>
    {data.notifications && !alertsError && !alertsLoading && fetchedAt && warnings.length > 0 && <button className="alert-banner" onClick={() => navigate("/alerts")} type="button">⚠️ {warnings.length} waarschuwingen bekijken →</button>}
    <main className="container container-main"><section className="home" aria-labelledby="page-title">
      <div className="home-hero"><div className="home-hero-content"><p className="eyebrow">KASMONITORING / PROTOTYPE</p><h1 id="page-title">Inzicht in het klimaat van de kas</h1><p className="hint home-intro">Sensoren en kaszones in één overzicht.</p></div><div className="home-hero-visual" aria-hidden="true"><img src="/img/glazen-kas-isometrisch.svg" alt="" /><span className="hero-visual-label">Glazen kas · Isometrisch</span></div></div>
      <div className="rule" />
      <div className="stat-strip" aria-label="Kasoverzicht">
        <Link className="stat" to="/sensors"><strong>{Object.keys(data.zones).length}</strong><span>Actieve zones</span></Link>
        <Link className="stat" to="/sensors?status=good"><strong>{data.sensors.filter(s => s.online).length}</strong><span>Sensoren online</span></Link>
        <Link className="stat" to="/alerts"><strong className="warn-text">{alertsError ? "Onbekend" : alertsLoading || !fetchedAt ? "…" : warnings.length}</strong><span className="warn-text">Open waarschuwingen</span></Link>
        <Link className="stat" to="/sensors"><strong className="good-text">DEMO</strong><span>Laatste sync: {new Date(data.lastUpdated).toLocaleTimeString("nl-NL", { hour: "2-digit", minute: "2-digit" })}</span></Link>
      </div>
      <div className="rule mt-4" />
      <div className="row g-4 features">
        <div className="col-12 col-lg-6"><Link className="feature feature-sensors" to="/sensors"><span className="feature-icon">01</span><span><strong>Sensordata</strong></span><span className="arrow" aria-hidden="true"><svg viewBox="0 0 24 24" focusable="false"><path d="M5 12h14m-6-6 6 6-6 6" /></svg></span></Link></div>
        {canManage(data.role) && <div className="col-12 col-lg-6"><Link className="feature feature-admin" to="/management"><span className="feature-icon">02</span><span><strong>Beheer</strong></span><span className="arrow" aria-hidden="true"><svg viewBox="0 0 24 24" focusable="false"><path d="M5 12h14m-6-6 6 6-6 6" /></svg></span></Link></div>}
        <div className="col-12 col-lg-6"><Link className="feature feature-settings" to="/settings"><span className="feature-icon">03</span><span><strong>Instellingen</strong></span><span className="arrow" aria-hidden="true"><svg viewBox="0 0 24 24" focusable="false"><path d="M5 12h14m-6-6 6 6-6 6" /></svg></span></Link></div>
        <div className="col-12"><aside className="prototype-note" aria-label="Status van het prototype"><strong>Over deze demo</strong><p>Meldingen zijn gebaseerd op ontbrekende en verouderde meetgegevens uit Azure SQL. De overige dashboardstatistieken gebruiken nog de bestaande lokale datalaag.</p></aside></div>
      </div>
    </section></main>
  </>;
}
