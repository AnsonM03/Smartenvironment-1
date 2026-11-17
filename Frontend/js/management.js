import { store, persist } from './state.js';
import { $, pageStart, td, notify } from './common.js';
import { attachListMenuDismiss, showListMenu, makeCheckbox, updateSelectAll } from './list-tools.js';

// Management and selection operate on local demo data, not real accounts.
const CATEGORIES = ['gebruikers', 'sensoren', 'zones', 'waarschuwingen', 'instellingen'];
const STORAGE_KEY = 'smart-greenhouse-beheer-selectie';
const userSelection = new Set();
const zoneSelection = new Set();
let editUserId = null;
let editMode = 'view';
const isOwner = () => store.role === 'owner';
const canEdit = user => !user.locked && (isOwner() || user.role === 'Viewer');
const canRemove = user => canEdit(user);
const selectedUsers = () => store.users.filter(user => userSelection.has(user.id));
const userFilter = () => {
  const term = $('user-search').value.toLowerCase().trim();
  const role = $('user-role-filter').value;
  return store.users.filter(user => (role === 'all' || role === user.role) && `${user.name} ${user.email}`.toLowerCase().includes(term));
};

function restoreCategories() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
    if (Array.isArray(saved)) CATEGORIES.forEach(key => { $(`beheer-${key}`).checked = saved.includes(key); });
  } catch { /* No saved demo selection. */ }
}
function renderCategorySelection() {
  const selected = CATEGORIES.filter(key => $(`beheer-${key}`).checked);
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(selected)); } catch { /* Browser storage unavailable. */ }
  ['gebruikers', 'sensoren', 'zones', 'waarschuwingen', 'instellingen'].forEach(key => { $(`beheer-panel-${key}`).hidden = !selected.includes(key); });
  $('beheer-panel-gebruiker-toevoegen').hidden = !selected.includes('gebruikers') || $('beheer-panel-gebruiker-toevoegen').dataset.open !== 'true';
  $('beheer-empty').hidden = selected.length !== 0;
  $('beheer-selected-count').textContent = `${selected.length} ${selected.length === 1 ? 'onderdeel' : 'onderdelen'} geselecteerd`;
}
function refreshCounts() {
  $('beheer-count-gebruikers').textContent = `${store.users.length} gebruikers`;
  $('beheer-count-sensoren').textContent = `${store.sensors.length} sensoren`;
  $('beheer-count-zones').textContent = `${Object.keys(store.zones).length} zones`;
  const open = store.alerts.filter(alert => alert.state !== 'resolved').length;
  $('beheer-count-waarschuwingen').textContent = `${open} actief`;
  $('beheer-sensor-summary').textContent = `${store.sensors.length} sensoren verdeeld over ${Object.keys(store.zones).length} zones.`;
  $('beheer-alert-summary').textContent = `${open} meldingen om te bekijken.`;
}

function openUser(user, mode) {
  editUserId = user.id;
  editMode = mode;
  $('user-editor-title').textContent = `${mode === 'edit' ? 'Gebruiker wijzigen' : 'Gebruiker bekijken'} — ${user.name}`;
  $('edit-user-name').value = user.name;
  $('edit-user-email').value = user.email;
  const select = $('edit-user-role');
  select.replaceChildren(...(isOwner() ? ['Viewer', 'Admin'] : [user.role]).map(role => new Option(role, role)));
  select.value = user.role;
  ['edit-user-name', 'edit-user-email', 'edit-user-role'].forEach(id => { $(id).disabled = mode !== 'edit'; });
  $('edit-user-save').hidden = mode !== 'edit';
  $('edit-user-error').hidden = true;
  bootstrap.Modal.getOrCreateInstance($('user-editor')).show();
}
function removeUser(user) {
  if (!canRemove(user)) return notify('Je mag dit account niet verwijderen.');
  if (!confirm(`Gebruiker ${user.name} verwijderen uit de lokale demo?`)) return;
  store.users = store.users.filter(item => item.id !== user.id);
  userSelection.delete(user.id);
  persist(); renderUsers(); refreshCounts(); notify('Demo-gebruiker verwijderd.');
}
function showUserActions(trigger, user) {
  const actions = [{ label: 'Inzien', onClick: () => openUser(user, 'view') }];
  if (canEdit(user)) actions.push({ label: 'Wijzigen', onClick: () => openUser(user, 'edit') });
  if (canRemove(user)) actions.push({ label: 'Verwijderen', danger: true, onClick: () => removeUser(user) });
  showListMenu(trigger, `Acties voor gebruiker ${user.name}`, actions);
}
function makeMore(label, callback) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'sensor-actions-trigger';
  button.textContent = '⋮';
  button.setAttribute('aria-label', label);
  button.setAttribute('aria-haspopup', 'menu');
  button.setAttribute('aria-expanded', 'false');
  button.addEventListener('click', () => callback(button));
  return button;
}
function refreshUserSelection(list) {
  const all = list.map(user => user.id);
  updateSelectAll($('select-all-users'), all, userSelection);
  $('users-selected-count').textContent = `${selectedUsers().length} gebruiker(s) geselecteerd`;
  $('users-delete').disabled = !selectedUsers().some(canRemove);
}
function renderUsers() {
  [...userSelection].forEach(id => { if (!store.users.some(u => u.id === id)) userSelection.delete(id); });
  const list = userFilter();
  const totalPages = Math.max(1, Math.ceil(list.length / 7));
  store.userPage = Math.max(1, Math.min(store.userPage, totalPages));
  $('user-rows').replaceChildren();
  list.slice((store.userPage - 1) * 7, store.userPage * 7).forEach(user => {
    const tr = document.createElement('tr');
    const checkboxCell = document.createElement('td');
    checkboxCell.append(makeCheckbox(userSelection.has(user.id), `Selecteer gebruiker ${user.name}`, checked => {
      if (checked) userSelection.add(user.id); else userSelection.delete(user.id);
      refreshUserSelection(list);
    }));
    const roleCell = document.createElement('td');
    const badge = document.createElement('span'); badge.className = 'role-chip'; badge.textContent = user.role;
    roleCell.append(badge);
    const more = document.createElement('td');
    more.className = 'actions-column';
    more.append(makeMore(`Acties voor ${user.name}`, trigger => showUserActions(trigger, user)));
    tr.append(checkboxCell, td(user.name), td(user.email), roleCell, more);
    $('user-rows').append(tr);
  });
  $('user-count').textContent = `${list.length} gebruiker(s) in dit filter`;
  $('user-page-label').textContent = `${store.userPage} / ${totalPages}`;
  $('prev-users').disabled = store.userPage <= 1;
  $('next-users').disabled = store.userPage >= totalPages;
  refreshUserSelection(list);
}
function renderZones() {
  const names = Object.keys(store.zones);
  [...zoneSelection].forEach(name => { if (!Object.hasOwn(store.zones, name)) zoneSelection.delete(name); });
  $('zone-rows').replaceChildren();
  names.forEach(name => {
    const info = store.zones[name];
    const tr = document.createElement('tr');
    const cell = document.createElement('td');
    cell.append(makeCheckbox(zoneSelection.has(name), `Selecteer Zone ${name}`, checked => {
      if (checked) zoneSelection.add(name); else zoneSelection.delete(name);
      refreshZones();
    }));
    const actions = document.createElement('td');
    const link = document.createElement('a');
    link.className = 'btn btn-choice btn-sm';
    link.href = `sensors.html?zone=${encodeURIComponent(name)}`;
    link.textContent = 'Bekijken';
    actions.append(link);
    tr.append(cell, td(`Zone ${name}`), td(info.greenhouse), td(info.crop), td(store.sensors.filter(sensor => sensor.zone === name).length), actions);
    $('zone-rows').append(tr);
  });
  refreshZones();
}
function refreshZones() {
  updateSelectAll($('select-all-zones'), Object.keys(store.zones), zoneSelection);
  $('zones-selected-count').textContent = `${zoneSelection.size} zone(s) geselecteerd`;
}
function addUser(event) {
  event.preventDefault();
  const name = $('user-name').value.trim();
  const email = $('user-email').value.trim().toLowerCase();
  if (!name || !$('user-email').checkValidity()) return notify('Vul een naam en een geldig e-mailadres in.');
  if (store.users.some(user => user.email.toLowerCase() === email)) return notify('Dit e-mailadres bestaat al.');
  const role = isOwner() ? $('user-new-role').value : 'Viewer';
  store.users.push({ id: `u-${crypto.randomUUID?.() || Date.now()}`, name, email, role });
  persist(); event.target.reset(); $('user-new-role').value = 'Viewer';
  $('user-search').value = ''; $('user-role-filter').value = 'all'; store.userPage = 1;
  renderUsers(); refreshCounts(); notify(`${name} toegevoegd aan de demo.`);
}
function saveEditedUser(event) {
  event.preventDefault();
  const user = store.users.find(item => item.id === editUserId);
  if (!user || editMode !== 'edit' || !canEdit(user)) return;
  const name = $('edit-user-name').value.trim();
  const email = $('edit-user-email').value.trim().toLowerCase();
  const role = $('edit-user-role').value;
  const error = $('edit-user-error');
  let message = '';
  if (!name || !$('edit-user-email').checkValidity()) message = 'Vul een naam en een geldig e-mailadres in.';
  else if (store.users.some(item => item.id !== user.id && item.email.toLowerCase() === email)) message = 'Dit e-mailadres bestaat al.';
  else if (!['Admin', 'Viewer'].includes(role) || (!isOwner() && role !== 'Viewer')) message = 'Je hebt geen toestemming voor deze rol.';
  if (message) { error.textContent = message; error.hidden = false; return; }
  Object.assign(user, { name, email, role });
  persist(); bootstrap.Modal.getOrCreateInstance($('user-editor')).hide();
  renderUsers(); refreshCounts(); notify('Demo-gebruiker bijgewerkt.');
}

function bindSelectionControls() {
  $('select-all-users').addEventListener('change', event => {
    userFilter().forEach(user => { if (event.target.checked) userSelection.add(user.id); else userSelection.delete(user.id); });
    renderUsers();
  });
  $('users-select-filtered').addEventListener('click', () => { userFilter().forEach(user => userSelection.add(user.id)); renderUsers(); });
  $('users-clear').addEventListener('click', () => { userSelection.clear(); renderUsers(); });
  $('users-delete').addEventListener('click', () => {
    const removable = selectedUsers().filter(canRemove);
    if (!removable.length) return notify('Geen verwijderbare gebruikers geselecteerd.');
    if (!confirm(`${removable.length} demo-gebruiker(s) verwijderen? Vergrendelde accounts blijven staan.`)) return;
    const ids = new Set(removable.map(u => u.id));
    store.users = store.users.filter(user => !ids.has(user.id));
    ids.forEach(id => userSelection.delete(id));
    persist(); renderUsers(); refreshCounts(); notify(`${ids.size} demo-gebruiker(s) verwijderd.`);
  });
  $('select-all-zones').addEventListener('change', event => {
    Object.keys(store.zones).forEach(zone => { if (event.target.checked) zoneSelection.add(zone); else zoneSelection.delete(zone); });
    renderZones();
  });
  $('zones-select-all').addEventListener('click', () => { Object.keys(store.zones).forEach(z => zoneSelection.add(z)); renderZones(); });
  $('zones-clear').addEventListener('click', () => { zoneSelection.clear(); renderZones(); });
}

document.addEventListener('DOMContentLoaded', () => {
  pageStart(); attachListMenuDismiss();
  if (!['owner', 'admin'].includes(store.role)) { location.href = 'index.html'; return; }
  $('user-search').addEventListener('input', () => { store.userPage = 1; renderUsers(); });
  $('user-role-filter').addEventListener('change', () => { store.userPage = 1; renderUsers(); });
  $('prev-users').addEventListener('click', () => { store.userPage--; renderUsers(); });
  $('next-users').addEventListener('click', () => { store.userPage++; renderUsers(); });
  $('user-form').addEventListener('submit', addUser);
  $('user-editor-form').addEventListener('submit', saveEditedUser);
  $('toggle-add-user').addEventListener('click', () => {
    const panel = $('beheer-panel-gebruiker-toevoegen');
    panel.dataset.open = panel.dataset.open === 'true' ? 'false' : 'true';
    renderCategorySelection();
    if (!panel.hidden) { panel.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); $('user-name').focus({ preventScroll: true }); }
  });
  if (!isOwner()) { $('user-new-role').value = 'Viewer'; $('user-new-role').disabled = true; }
  restoreCategories();
  CATEGORIES.forEach(key => $(`beheer-${key}`).addEventListener('change', renderCategorySelection));
  $('beheer-selecteer-alles').addEventListener('click', () => { CATEGORIES.forEach(key => { $(`beheer-${key}`).checked = true; }); renderCategorySelection(); });
  $('beheer-wis-selectie').addEventListener('click', () => { CATEGORIES.forEach(key => { $(`beheer-${key}`).checked = false; }); renderCategorySelection(); });
  bindSelectionControls();
  renderCategorySelection(); renderUsers(); renderZones(); refreshCounts();
});
