// Shared, accessible helpers for demo list selection and action menus.
// List actions affect browser demo data only. They do not call a server.
let openPopup = null;
let openTrigger = null;

export function closeListMenu(returnFocus = false) {
  if (!openPopup) return;
  openPopup.remove();
  openPopup = null;
  const trigger = openTrigger;
  openTrigger = null;
  if (trigger) {
    trigger.setAttribute('aria-expanded', 'false');
    if (returnFocus && trigger.isConnected) trigger.focus();
  }
}

export function showListMenu(trigger, label, actions) {
  if (openPopup && openTrigger === trigger) { closeListMenu(true); return; }
  closeListMenu();
  const popup = document.createElement('div');
  popup.className = 'sensor-actions-popup list-actions-popup';
  popup.setAttribute('role', 'menu');
  popup.setAttribute('aria-label', label);
  actions.forEach(({ label: title, onClick, danger = false }) => {
    const item = document.createElement('button');
    item.type = 'button';
    item.className = `sensor-actions-item${danger ? ' action-danger' : ''}`;
    item.setAttribute('role', 'menuitem');
    item.textContent = title;
    item.addEventListener('click', () => { closeListMenu(); onClick(); });
    popup.append(item);
  });
  popup.addEventListener('keydown', event => {
    if (event.key === 'Escape') { event.preventDefault(); closeListMenu(true); }
    if (event.key === 'Tab') closeListMenu();
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const items = [...popup.querySelectorAll('[role="menuitem"]')];
      const index = items.indexOf(document.activeElement);
      items[(index + (event.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length].focus();
    }
  });
  document.body.append(popup);
  const rect = trigger.getBoundingClientRect();
  const width = popup.offsetWidth, height = popup.offsetHeight;
  popup.style.left = `${Math.max(8, Math.min(rect.right - width, window.innerWidth - width - 8))}px`;
  popup.style.top = `${rect.bottom + height + 7 < window.innerHeight ? rect.bottom + 5 : Math.max(8, rect.top - height - 5)}px`;
  openPopup = popup;
  openTrigger = trigger;
  trigger.setAttribute('aria-expanded', 'true');
  popup.querySelector('[role="menuitem"]')?.focus();
}

let listenersReady = false;
export function attachListMenuDismiss() {
  if (listenersReady) return;
  listenersReady = true;
  document.addEventListener('click', event => {
    if (openPopup && !openPopup.contains(event.target) && !openTrigger?.contains(event.target)) closeListMenu();
  });
  document.addEventListener('scroll', () => closeListMenu(), true);
  window.addEventListener('resize', () => closeListMenu());
}

export function makeCheckbox(checked, accessibleLabel, onChange) {
  const input = document.createElement('input');
  input.type = 'checkbox';
  input.className = 'form-check-input row-check';
  input.checked = checked;
  input.setAttribute('aria-label', accessibleLabel);
  input.addEventListener('change', () => onChange(input.checked));
  return input;
}

export function updateSelectAll(input, allIds, selected) {
  if (!input) return;
  input.checked = allIds.length > 0 && allIds.every(id => selected.has(id));
  input.indeterminate = allIds.some(id => selected.has(id)) && !input.checked;
}
