import { useMemo, useState } from "react";
import { Badge, PageIntro, Modal, SelectionBar } from "../components/Common.jsx";
import { useMeasurementAlerts } from "../context/MeasurementAlertsContext.jsx";
import { useDemo } from "../context/DemoContext.jsx";
import { TYPES, fmt } from "../lib/domain.js";

const stateLabels = { open: "Open", working: "In behandeling", resolved: "Afgehandeld" };
function timeLabel(value) {
  return value ? new Date(value).toLocaleString("nl-NL", {
    timeZone: "Europe/Amsterdam",
  }) : "Geen meettijd beschikbaar";
}

export default function Alerts() {
  const { data: settings } = useDemo();
  const greenhouseType = alert =>
    settings.zones[alert.zoneName]?.greenhouse || alert.greenhouseName || "";
  const { alerts, loading, error, fetchedAt, refresh, update } = useMeasurementAlerts();
  const [filter, setFilter] = useState("active");
  const [selected, setSelected] = useState([]);
  const [detailId, setDetailId] = useState(null);
  const [message, setMessage] = useState("");
  const [saveError, setSaveError] = useState("");

  const items = useMemo(() => alerts.filter(alert => filter === "all"
    || (filter === "active" ? alert.state !== "resolved" : alert.state === "resolved")
  ).sort((a, b) => Date.parse(b.timestampUtc || 0) - Date.parse(a.timestampUtc || 0)), [alerts, filter]);
  const detail = alerts.find(alert => alert.id === detailId);
  const visibleIds = items.map(alert => alert.id);
  const selectedIds = visibleIds.filter(id => selected.includes(id));
  const allChecked = visibleIds.length > 0 && selectedIds.length === visibleIds.length;

  function selectVisible(checked) {
    setSelected(previous => checked
      ? [...new Set([...previous, ...visibleIds])]
      : previous.filter(id => !visibleIds.includes(id)));
  }

  function changeState(ids, state, confirmBulk = false) {
    if (confirmBulk && !window.confirm(`${ids.length} melding(en) bijwerken?`)) return;
    setSaveError("");
    try {
      update(ids, state);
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
            onChange={event => { setFilter(event.target.value); setSelected([]); }}>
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
        Gebaseerd op ontbrekende en verouderde metingen uit Azure SQL.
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
          ? "Geen ontbrekende of verouderde meetgegevens gemeld door de backend."
          : "Geen meldingen in deze categorie."}
      </p>}
      {items.map(alert => <article key={alert.id} className={`warning-card severity-${alert.level}`}>
        <div className="alert-select"><input className="form-check-input row-check" type="checkbox"
          aria-label={`Selecteer ${alert.title} voor ${alert.sensorName}`}
          checked={selected.includes(alert.id)} onChange={event => setSelected(previous =>
            event.target.checked ? [...new Set([...previous, alert.id])] : previous.filter(id => id !== alert.id)
          )} /></div>
        <div className="alert-body">
          <h3>{alert.title} · {alert.sensorName}</h3>
          <p>{alert.description}</p>
          <p>{TYPES[alert.measurementType]?.label || alert.measurementType}
            {" · "}{alert.zoneName ? `Zone ${alert.zoneName}` : "Sensor nog niet aan een zone gekoppeld"}
            {greenhouseType(alert) && <>{" · "}{greenhouseType(alert)}</>}</p>
          <div className="d-flex flex-wrap gap-2 align-items-center">
            <Badge type={alert.level}>{alert.level === "stale" ? "Verouderd" : "Geen meetgegevens"}</Badge>
            <Badge type={alert.state === "resolved" ? "good" : "warning"}>{stateLabels[alert.state]}</Badge>
            <small className="hint">Meetmoment: {timeLabel(alert.timestampUtc)}</small>
          </div>
        </div>
        <div className="actions">
          <button className="btn btn-choice btn-sm" type="button" onClick={() => setDetailId(alert.id)}>Details</button>
          {alert.state === "open" && <button className="btn btn-choice btn-sm" type="button" disabled={loading || Boolean(error)}
            onClick={() => changeState([alert.id], "working")}>In behandeling</button>}
          <button className="btn btn-green btn-sm" type="button" disabled={loading || Boolean(error)}
            onClick={() => changeState([alert.id], alert.state === "resolved" ? "open" : "resolved")}>
            {alert.state === "resolved" ? "Heropenen" : "Afhandelen"}
          </button>
        </div>
      </article>)}
    </section>

    {detail && <Modal title={detail.title} onClose={() => setDetailId(null)}>
      <div className="modal-body">
        <dl>
          <dt>Sensor</dt><dd>{detail.sensorName} · {detail.deviceId}</dd>
          <dt>Meettype</dt><dd>{TYPES[detail.measurementType]?.label || detail.measurementType}</dd>
          <dt>Waarde</dt><dd>{detail.value === null ? "Geen meetgegevens" : `${fmt(detail.value, TYPES[detail.measurementType]?.decimals ?? 1)} ${detail.unit} (verouderd)`}</dd>
          <dt>Eenheid</dt><dd>{detail.unit}</dd>
          <dt>Zone</dt>
          <dd>{detail.zoneName || "Sensor nog niet aan een zone gekoppeld"}</dd>
          {greenhouseType(detail) && <>
            <dt>Kastype van de zone</dt>
            <dd>{greenhouseType(detail)}</dd>
          </>}
          <dt>Meetmoment</dt><dd>{timeLabel(detail.timestampUtc)}</dd>
          <dt>Afhandelstatus</dt><dd>{stateLabels[detail.state]}</dd>
        </dl>
        <p>{detail.description}</p>
      </div>
      <div className="modal-footer"><button className="btn btn-choice" type="button" onClick={() => setDetailId(null)}>Sluiten</button></div>
    </Modal>}
  </main>;
}
