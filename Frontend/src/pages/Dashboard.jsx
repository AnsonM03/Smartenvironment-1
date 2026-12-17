import { Link, useNavigate } from "react-router-dom";
import { useMeasurementAlerts } from "../context/MeasurementAlertsContext.jsx";
import { useApp } from "../context/AppContext.jsx";
import { canManage } from "../lib/domain.js";

export default function Dashboard() {
  const { data } = useApp();
  const navigate = useNavigate();
  const { alerts, loading: alertsLoading, error: alertsError, fetchedAt } = useMeasurementAlerts();
  const warnings = alerts.filter(alert => alert.state !== "resolved");
  return <>
    {data.notifications && !alertsError && !alertsLoading && fetchedAt && warnings.length > 0 && <button className="alert-banner" onClick={() => navigate("/alerts")} type="button">⚠️ {warnings.length} waarschuwingen bekijken →</button>}
    <main className="container container-main"><section className="home" aria-labelledby="page-title">
      <div className="home-hero"><div className="home-hero-content"><p className="eyebrow">KASMONITORING</p><h1 id="page-title">Inzicht in het klimaat van de kas</h1><p className="hint home-intro">Bekijk zones, meetgegevens en waarschuwingen.</p></div><div className="home-hero-visual" aria-hidden="true"><img src="/img/glazen-kas-isometrisch.svg" alt="" /><span className="hero-visual-label">Glazen kas · Isometrisch</span></div></div>
      <div className="rule" />
      <div className="stat-strip" aria-label="Kasoverzicht">
        <Link className="stat" to="/sensors"><strong>{Object.keys(data.zones).length}</strong><span>Actieve zones</span></Link>
        <Link className="stat" to="/alerts"><strong className="warn-text">{alertsError ? "Onbekend" : alertsLoading || !fetchedAt ? "…" : warnings.length}</strong><span className="warn-text">Open waarschuwingen</span></Link>
      </div>
      {alertsError && <p className="alert alert-danger mt-3" role="alert">
        Open waarschuwingen konden niet uit de database worden geladen: {alertsError}
      </p>}
      <div className="rule mt-4" />
      <div className="row g-4 features">
        <div className="col-12 col-lg-6"><Link className="feature feature-sensors" to="/sensors"><span className="feature-icon">01</span><span><strong>Sensordata</strong></span><span className="arrow" aria-hidden="true"><svg viewBox="0 0 24 24" focusable="false"><path d="M5 12h14m-6-6 6 6-6 6" /></svg></span></Link></div>
        {canManage(data.role) && <div className="col-12 col-lg-6"><Link className="feature feature-admin" to="/management"><span className="feature-icon">02</span><span><strong>Beheer</strong></span><span className="arrow" aria-hidden="true"><svg viewBox="0 0 24 24" focusable="false"><path d="M5 12h14m-6-6 6 6-6 6" /></svg></span></Link></div>}
        <div className="col-12 col-lg-6"><Link className="feature feature-settings" to="/settings"><span className="feature-icon">03</span><span><strong>Instellingen</strong></span><span className="arrow" aria-hidden="true"><svg viewBox="0 0 24 24" focusable="false"><path d="M5 12h14m-6-6 6 6-6 6" /></svg></span></Link></div>
      </div>
    </section></main>
  </>;
}
