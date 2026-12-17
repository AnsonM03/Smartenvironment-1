import { useSession } from "../context/Session.jsx";
import { Link, NavLink } from "react-router-dom";
import { useState } from "react";
import { useMeasurementAlerts } from "../context/MeasurementAlertsContext.jsx";
import { useApp } from "../context/AppContext.jsx";
import { canManage } from "../lib/domain.js";
const ICONS = {
  dashboard: (
    <path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" />
  ),
  sensors: (
    <>
      <circle cx="12" cy="15" r="2" />
      <path d="M12 17v4M7 10a6 6 0 0 0 0 9M17 10a6 6 0 0 1 0 9M4 7a10 10 0 0 0 0 15M20 7a10 10 0 0 1 0 15" />
    </>
  ),
  alerts: <path d="M18 8a6 6 0 0 0-12 0c0 7-3 8-3 9h18c0-1-3-2-3-9ZM10 21h4" />,
  settings: (
    <>
      <path d="M4 7h16M4 17h16M9 4v6M15 14v6" />
      <circle cx="9" cy="7" r="2" />
      <circle cx="15" cy="17" r="2" />
    </>
  ),
  management: (
    <>
      <circle cx="9" cy="8" r="3" />
      <path d="M3 20v-2a6 6 0 0 1 12 0v2M17 11a3 3 0 1 0-1-6M17 14c3 0 4 2 4 5v1" />
    </>
  ),
};
const links = [
  ["/", "Dashboard", "dashboard"],
  ["/sensors", "Sensordata", "sensors"],
  ["/alerts", "Waarschuwingen", "alerts"],
  ["/settings", "Instellingen", "settings"],
  ["/management", "Beheer", "management"],
];
export default function Shell({ children }) {
  const { data, notify, message, zoneConfigurationError } = useApp();
  const [menu, setMenu] = useState(false);
  const { user, logout } = useSession();
  const {
    alerts,
    error: alertsError,
    loading: alertsLoading,
    fetchedAt,
  } = useMeasurementAlerts();
  const count = alerts.filter((alert) => alert.state !== "resolved").length;
  return (
    <>
      <header className="topbar">
        <nav className="navbar navbar-expand-lg" aria-label="Hoofdnavigatie">
          <div className="container-fluid px-3 px-md-5">
            <Link to="/" className="brand" onClick={() => setMenu(false)}>
              Smart Greenhouse
            </Link>
            <button
              className="navbar-toggler"
              aria-label="Open navigatie"
              aria-expanded={menu}
              onClick={() => setMenu(!menu)}
              type="button"
            >
              <span className="navbar-toggler-icon" />
            </button>
            <div
              className={`collapse navbar-collapse ${menu ? "show" : ""}`}
              id="navigation"
            >
              <div className="navbar-nav ms-auto align-items-lg-center sg-nav">
                {links
                  .filter(
                    ([path]) => path !== "/management" || canManage(data.role),
                  )
                  .map(([path, label, icon]) => (
                    <NavLink
                      key={path}
                      to={path}
                      end={path === "/"}
                      onClick={() => setMenu(false)}
                      data-tooltip={label}
                      aria-label={
                        path === "/alerts" &&
                        !alertsError &&
                        !alertsLoading &&
                        fetchedAt &&
                        count > 0
                          ? `${label} ${count} actieve waarschuwingen`
                          : label
                      }
                      className={({ isActive }) =>
                        `nav-link sg-nav-link ${isActive ? "active" : ""}`
                      }
                    >
                      <svg
                        className="nav-icon"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                        strokeWidth="1.8"
                        fill="none"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                      >
                        {ICONS[icon]}
                      </svg>
                      <span className="sg-nav-label">{label}</span>
                      {path === "/alerts" &&
                        !alertsError &&
                        !alertsLoading &&
                        fetchedAt &&
                        count > 0 && (
                          <span
                            className="sg-alert-badge"
                            aria-label={`${count} actieve waarschuwingen`}
                          >
                            {count}
                          </span>
                        )}
                    </NavLink>
                  ))}
                <NavLink
                  to="/account"
                  className="btn btn-choice btn-sm ms-lg-2"
                  onClick={() => setMenu(false)}
                >
                  Mijn account · {user.name}
                </NavLink>
                <button
                  type="button"
                  className="btn btn-choice btn-sm"
                  onClick={async () => {
                    try {
                      await logout();
                    } catch {
                      notify("Uitloggen mislukt. Probeer opnieuw.");
                    }
                  }}
                >
                  Uitloggen
                </button>
              </div>
            </div>
          </div>
        </nav>
      </header>
      {zoneConfigurationError && (
        <div className="container pt-3">
          <p className="alert alert-danger" role="alert">
            {zoneConfigurationError}
          </p>
        </div>
      )}
      {children}
      <footer className="footer">
        © {new Date().getFullYear()} Smart Greenhouse
      </footer>
      {message && (
        <div className="react-toast" role="status" aria-live="polite">
          {message}
        </div>
      )}
    </>
  );
}
