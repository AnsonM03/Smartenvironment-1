import { store, STATUS, persist } from './state.js';
import { $, pageStart, tag, notify, applySharedUi } from './common.js';
import { makeCheckbox, updateSelectAll } from './list-tools.js';

// Batch actions affect the current browser demo only.
const selectedAlerts = new Set();
const filteredAlerts = () => {
  const filter = $('alert-filter').value;
  return store.alerts.filter(a => filter === 'all' || (filter === 'active' ? a.state !== 'resolved' : a.state === 'resolved'))
    .sort((a, b) => new Date(b.created) - new Date(a.created));
};
function syncSelection() {
  const ids = new Set(store.alerts.map(a => a.id));
  [...selectedAlerts].forEach(id => { if (!ids.has(id)) selectedAlerts.delete(id); });
  updateSelectAll($('select-all-alerts'), filteredAlerts().map(a => a.id), selectedAlerts);
  $('alerts-selected-count').textContent = `${selectedAlerts.size} melding(en) geselecteerd`;
  for (const id of ['alerts-working', 'alerts-resolve']) $(id).disabled = selectedAlerts.size === 0;
}
function setState(alert, state) {
  alert.state = state;
  if (state === 'resolved') alert.resolved = new Date().toISOString();
  else delete alert.resolved;
}
function commitChanges(message) {
  persist(); render(); applySharedUi(); notify(message);
}
function render() {
  const list = filteredAlerts();
  const target = $('alert-list'); target.replaceChildren();
  if (!list.length) {
    const empty = document.createElement('p'); empty.className = 'hint mb-0';
    empty.textContent = 'Geen meldingen in deze categorie.'; target.append(empty);
  }
  list.forEach(alert => {
    const card = document.createElement('article'); card.className = `warning-card severity-${alert.level}`;
    const select = document.createElement('div'); select.className = 'alert-select';
    select.append(makeCheckbox(selectedAlerts.has(alert.id), `Selecteer melding ${alert.title}`, checked => {
      if (checked) selectedAlerts.add(alert.id); else selectedAlerts.delete(alert.id);
      syncSelection();
    }));
    const detail = document.createElement('div'); detail.className = 'alert-body';
    const title = document.createElement('h3'); title.textContent = alert.title || `${alert.sensorId} · Zone ${alert.zone}`;
    const description = document.createElement('p'); description.textContent = alert.description || `Controleer sensor ${alert.sensorId} in zone ${alert.zone}.`;
    const meta = document.createElement('div'); meta.className = 'd-flex flex-wrap gap-2 align-items-center';
    meta.append(tag(STATUS[alert.level]?.[0] || 'Melding', STATUS[alert.level]?.[1] || 'warning'));
    const state = alert.state === 'resolved' ? 'Afgehandeld' : alert.state === 'working' ? 'In behandeling' : 'Open';
    meta.append(tag(state, alert.state === 'resolved' ? 'good' : 'warning'));
    const date = document.createElement('small'); date.className = 'hint';
    date.textContent = `Gemeld: ${new Date(alert.created).toLocaleString('nl-NL')}`; meta.append(date);
    if (alert.resolved) {
      const resolved = document.createElement('small'); resolved.className = 'hint';
      resolved.textContent = `Afgehandeld: ${new Date(alert.resolved).toLocaleString('nl-NL')}`; meta.append(resolved);
    }
    detail.append(title, description, meta);
    const actions = document.createElement('div'); actions.className = 'actions';
    actions.append(action('Details', 'btn btn-choice btn-sm', () => {
      location.href = `sensors.html?zone=${encodeURIComponent(alert.zone)}&alert=${encodeURIComponent(alert.id)}`;
    }));
    if (alert.state === 'open') actions.append(action('In behandeling', 'btn btn-choice btn-sm', () => { setState(alert, 'working'); commitChanges('Melding in behandeling.'); }));
    if (alert.state !== 'resolved') actions.append(action('Afhandelen', 'btn btn-green btn-sm', () => { setState(alert, 'resolved'); commitChanges('Melding afgehandeld.'); }));
    else actions.append(action('Heropenen', 'btn btn-choice btn-sm', () => { setState(alert, 'open'); commitChanges('Melding heropend.'); }));
    card.append(select, detail, actions); target.append(card);
  });
  syncSelection();
}
function action(text, classes, callback) {
  const button = document.createElement('button'); button.type = 'button'; button.className = classes;
  button.textContent = text; button.addEventListener('click', callback); return button;
}
function selectAll(checked) {
  filteredAlerts().forEach(alert => { if (checked) selectedAlerts.add(alert.id); else selectedAlerts.delete(alert.id); });
  render();
}
function bulkUpdate(status) {
  const alerts = store.alerts.filter(alert => selectedAlerts.has(alert.id));
  const changeable = alerts.filter(alert => alert.state !== status);
  if (!changeable.length) return notify('Geselecteerde meldingen hebben deze status al.');
  const label = status === 'resolved' ? 'afhandelen' : 'in behandeling zetten';
  if (!confirm(`${changeable.length} demo-melding(en) ${label}?`)) return;
  changeable.forEach(alert => { setState(alert, status); selectedAlerts.delete(alert.id); });
  commitChanges(`${changeable.length} demo-melding(en) bijgewerkt.`);
}
document.addEventListener('DOMContentLoaded', () => {
  pageStart();
  $('alert-filter').addEventListener('change', render);
  $('select-all-alerts').addEventListener('change', e => selectAll(e.target.checked));
  $('alerts-select-filtered').addEventListener('click', () => selectAll(true));
  $('alerts-clear').addEventListener('click', () => { selectedAlerts.clear(); render(); });
  $('alerts-working').addEventListener('click', () => bulkUpdate('working'));
  $('alerts-resolve').addEventListener('click', () => bulkUpdate('resolved'));
  render();
});
