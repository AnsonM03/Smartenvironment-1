import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { describeAlert, paginateAlerts, sortAlertsNewestFirst } from "../lib/measurement-alerts.js";
import { Badge, PageIntro, Modal, SelectionBar } from "../components/Common.jsx";
import { useMeasurementAlerts } from "../context/MeasurementAlertsContext.jsx";
import { useApp } from "../context/AppContext.jsx";
import { TYPES } from "../lib/domain.js";
import AlertDetailContent from "../components/AlertDetailContent.jsx";
import "../styles/alert-details.css";

const stateLabels = { open: "Open", working: "In behandeling", resolved: "Afgehandeld" };
const PAGE_SIZE = 10;

function timeLabel(value) {
  return value ? new Date(value).toLocaleString("nl-NL", {
    timeZone: "Europe/Amsterdam",
  }) : "Geen meettijd beschikbaar";
}

export default function Alerts() {
  const { data: settings } = useApp();
  const greenhouseType = alert =>
    settings.zones[alert.zoneName]?.greenhouse || alert.greenhouseName || "";
  const { alerts, loading, error, fetchedAt, refresh, update } = useMeasurementAlerts();
  const [filter, setFilter] = useState("active");
  const [selected, setSelected] = useState([]);
  const [page, setPage] = useState(1);
  const [searchParams, setSearchParams] = useSearchParams();
  const detailId = searchParams.get("melding");

  function openDetails(id) {
    setSearchParams(previous => {
      const next = new URLSearchParams(previous);
      next.set("melding", id);
      return next;
    });
  }

  function closeDetails() {
    setSearchParams(previous => {
      const next = new URLSearchParams(previous);
      next.delete("melding");
      return next;
    }, { replace: true });
  }
  const [message, setMessage] = useState("");
  const [saveError, setSaveError] = useState("");

  const items = useMemo(() => alerts.filter(alert => filter === "all"
    || (filter === "active" ? alert.state !== "resolved" : alert.state === "resolved")
  ), [alerts, filter]);
  const sortedItems = useMemo(() => sortAlertsNewestFirst(items), [items]);
  const pageCount = Math.max(1, Math.ceil(sortedItems.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);
  const pageItems = useMemo(
    () => paginateAlerts(sortedItems, currentPage, PAGE_SIZE),
    [sortedItems, currentPage]
  );
  useEffect(() => {
    if (page !== currentPage) setPage(currentPage);
  }, [page, currentPage]);
  const detail = alerts.find(alert => alert.id === detailId);
  const explanation = detail ? describeAlert(detail) : null;
  const zoneLimits = detail
    ? settings.zones[detail.zoneName]?.limits?.[detail.measurementType]
    : null;
  const visibleIds = items.map(alert => alert.id);
  const selectedIds = visibleIds.filter(id => selected.includes(id));
  const allChecked = visibleIds.length > 0 && selectedIds.length === visibleIds.length;

  function selectVisible(checked) {
    setSelected(previous => checked
      ? [...new Set([...previous, ...visibleIds])]
      : previous.filter(id => !visibleIds.includes(id)));
  }

  function changeState(ids, state, confirmBulk = false) {
    if (confirmBulk && state !== "resolved"
      && !window.confirm(`${ids.length} melding(en) bijwerken?`)) return;
    setSaveError("");
    try {
      if (!update(ids, state)) return;
      setSelected(previous => previous.filter(id => !ids.includes(id)));
      setMessage("Afhandelstatus opgeslagen in deze browser.");
    } catch {
      setSaveError("De afhandelstatus kon niet worden opgeslagen. Controleer de browseropslag.");
    }
  }

  return <main className="container container-main page">
    <PageIntro title="Waarschuwingen" badge="DATABASE" />
    <section className="panel mb-4">
      <div className="d-flex flex-wrap gap-3 justify-content-between align-items-end">
        <label htmlFor="alert-filter">
          Toon meldingen
          <select className="form-select" id="alert-filter" value={filter}
            onChange={event => { setFilter(event.target.value); setSelected([]); setPage(1); }}>
            <option value="active">Open en in behandeling</option>
            <option value="all">Alle huidige meldingen</option>
            <option value="resolved">Lokaal afgehandeld</option>
          </select>
        </label>
        <button className="btn btn-green" type="button" disabled={loading} onClick={refresh}>
          Vernieuwen
        </button>
      </div>
      <p className="hint mt-3 mb-0">
        Gebaseerd op metingen uit Azure SQL en de ingestelde zonegrenzen.
        Afhandelstatussen worden alleen in deze browser opgeslagen.
      </p>
      {fetchedAt && <p className="hint mb-0">Laatst opgehaald: {timeLabel(fetchedAt)}</p>}
      {loading && <p role="status">Databasegegevens laden…</p>}
      {error && <p className="alert alert-danger" role="alert">
        Meldingen konden niet worden bijgewerkt: {error}.
        {fetchedAt && " De getoonde meldingen zijn gebaseerd op de vorige geslaagde ophaalactie."}
      </p>}
      {message && <p role="status">{message}</p>}
      {saveError && <p role="alert">{saveError}</p>}
    </section>

    <SelectionBar checkbox noun="meldingen" count={selectedIds.length}
      checked={allChecked} indeterminate={selectedIds.length > 0 && !allChecked}
      onToggle={selectVisible} onSelectAll={() => selectVisible(true)} onClear={() => setSelected([])}>
      <button className="btn btn-choice btn-sm" type="button" disabled={!selectedIds.length || loading || Boolean(error)}
        onClick={() => changeState(selectedIds, "working", true)}>In behandeling</button>
      <button className="btn btn-green btn-sm" type="button" disabled={!selectedIds.length || loading || Boolean(error)}
        onClick={() => changeState(selectedIds, "resolved", true)}>Afhandelen</button>
    </SelectionBar>

    <section className="panel alerts-panel" aria-live="polite">
      {!loading && !error && !items.length && <p className="hint mb-0">
        {alerts.length === 0
          ? "Geen ontbrekende, verouderde of afwijkende meetgegevens gevonden."
          : "Geen meldingen in deze categorie."}
      </p>}
      {pageItems.map(alert => <article key={alert.id} className={`warning-card severity-${alert.level}`}>
        <div className="alert-select"><input className="form-check-input row-check" type="checkbox"
          aria-label={`Selecteer ${alert.title} voor ${alert.sensorName}`}
          checked={selected.includes(alert.id)} onChange={event => setSelected(previous =>
            event.target.checked ? [...new Set([...previous, alert.id])] : previous.filter(id => id !== alert.id)
          )} /></div>
        <div className="alert-body">
          <h3>
            <button type="button" className="btn btn-choice text-start"
              onClick={() => openDetails(alert.id)}>
              {alert.title} · {alert.sensorName}
            </button>
          </h3>
          <p>{alert.description}</p>
          <p>{TYPES[alert.measurementType]?.label || alert.measurementType}
            {" · "}{alert.zoneName ? `Zone ${alert.zoneName}` : "Sensor nog niet aan een zone gekoppeld"}
            {greenhouseType(alert) && <>{" · "}{greenhouseType(alert)}</>}</p>
          <div className="d-flex flex-wrap gap-2 align-items-center">
            <Badge type={alert.level}>{alert.level === "stale" ? "Verouderd" : alert.level === "danger" ? "Buiten grenswaarde" : alert.level === "warning" ? "Buiten streefgebied" : "Geen meetgegevens"}</Badge>
            <Badge type={alert.state === "resolved" ? "good" : "warning"}>{stateLabels[alert.state]}</Badge>
            <small className="hint">Meetmoment: {timeLabel(alert.timestampUtc)}</small>
          </div>
        </div>
        <div className="actions">
          <button className="btn btn-choice btn-sm" type="button" onClick={() => openDetails(alert.id)}>Details</button>
          {alert.state === "open" && <button className="btn btn-choice btn-sm" type="button" disabled={loading || Boolean(error)}
            onClick={() => changeState([alert.id], "working")}>In behandeling</button>}
          <button className="btn btn-green btn-sm" type="button" disabled={loading || Boolean(error)}
            onClick={() => changeState([alert.id], alert.state === "resolved" ? "open" : "resolved")}>
            {alert.state === "resolved" ? "Heropenen" : "Afhandelen"}
          </button>
        </div>
      </article>)}
      {pageCount > 1 && <nav className="alert-pagination" aria-label="Paginering waarschuwingen">
        <button className="btn btn-choice btn-sm" type="button" disabled={currentPage === 1}
          onClick={() => setPage(currentPage - 1)}>← Vorige</button>
        <span aria-live="polite">Pagina {currentPage} van {pageCount}</span>
        <button className="btn btn-choice btn-sm" type="button" disabled={currentPage === pageCount}
          onClick={() => setPage(currentPage + 1)}>Volgende →</button>
      </nav>}
    </section>

    {detailId && !detail && !loading && !error && (
      <section className="panel" role="status">
        <p>Deze waarschuwing staat niet meer in de laatste databasegegevens.</p>
        <button className="btn btn-choice" type="button" onClick={closeDetails}>
          Terug naar waarschuwingen
        </button>
      </section>
    )}

    {detail && <Modal title={detail.title} wide onClose={closeDetails}>
      <div className="modal-body">
        <AlertDetailContent
          alert={detail}
          explanation={explanation}
          limits={zoneLimits}
          greenhouseType={greenhouseType(detail)}
          metricLabel={TYPES[detail.measurementType]?.label || detail.measurementType}
          timeLabel={timeLabel}
          stateLabel={stateLabels[detail.state]}
        />
      </div>
      <div className="modal-footer">
        <Link className="btn btn-green"
          to={`/sensors?device=${encodeURIComponent(detail.deviceId)}&metric=${encodeURIComponent(detail.measurementType)}&melding=${encodeURIComponent(detail.id)}`}>
          Bijbehorende sensorgegevens
        </Link>
        <button className="btn btn-choice" type="button" onClick={closeDetails}>
          Terug naar waarschuwingen
        </button>
      </div>
    </Modal>}
  </main>;
}
