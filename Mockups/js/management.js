import { store, persist } from "./state.js";
import { $, pageStart, td, notify } from "./common.js";
function render() {
  if (!["owner", "admin"].includes(store.role)) { location.href = "index.html"; return; }
  const term = $("user-search").value.toLowerCase().trim(), filter = $("user-role-filter").value;
  const list = store.users.filter(user => (filter === "all" || user.role === filter) && `${user.name} ${user.email}`.toLowerCase().includes(term));
  const pages = Math.max(1, Math.ceil(list.length / 7)); store.userPage = Math.max(1, Math.min(store.userPage, pages));
  const target = $("user-rows"); target.replaceChildren();
  list.slice((store.userPage - 1) * 7, store.userPage * 7).forEach(user => {
    const row = document.createElement("tr"); row.append(td(user.name), td(user.email));
    const roleCell = document.createElement("td"), select = document.createElement("select"); select.className = "form-select form-select-sm w-auto"; select.setAttribute("aria-label", `Rol van ${user.name}`);
    const allowedRoles = store.role === "owner" ? ["Viewer", "Admin"] : ["Viewer"];
    (user.locked ? ["Owner"] : allowedRoles).forEach(role => select.add(new Option(role, role, role === user.role, role === user.role)));
    select.disabled = Boolean(user.locked) || (store.role !== "owner" && user.role === "Admin");
    select.onchange = () => { if (store.role !== "owner" && select.value === "Admin") { notify("Alleen de owner kan beheerdersrechten toekennen."); render(); return; } user.role = select.value; persist(); render(); notify("Demo-rol opgeslagen."); };
    roleCell.append(select); row.append(roleCell);
    const actionCell = document.createElement("td");
    if (user.locked) actionCell.textContent = "Vast account";
    else if (store.role === "owner" || user.role === "Viewer") {
      const remove = document.createElement("button"); remove.type = "button"; remove.className = "btn btn-outline-danger btn-sm"; remove.textContent = "Verwijderen"; remove.setAttribute("aria-label", `Verwijder gebruiker ${user.name}`);
      remove.onclick = () => { if (!confirm(`Gebruiker ${user.name} uit deze demo verwijderen?`)) return; store.users = store.users.filter(item => item.id !== user.id); persist(); render(); notify("Gebruiker verwijderd."); }; actionCell.append(remove);
    } else actionCell.textContent = "Alleen owner";
    row.append(actionCell); target.append(row);
  });
  $("user-count").textContent = `${list.length} gebruiker(s)`; $("user-page-label").textContent = `${store.userPage} / ${pages}`; $("prev-users").disabled = store.userPage === 1; $("next-users").disabled = store.userPage >= pages;
}
function addUser(event) {
  event.preventDefault(); const name = $("user-name").value.trim(), email = $("user-email").value.trim().toLowerCase();
  if (!name || !$("user-email").checkValidity()) return notify("Vul een naam en geldig e-mailadres in.");
  if (store.users.some(user => user.email.toLowerCase() === email)) return notify("Dit e-mailadres bestaat al.");
  const role = store.role === "owner" ? $("user-new-role").value : "Viewer";
  store.users.push({ id: `u-${crypto.randomUUID ? crypto.randomUUID() : Date.now()}`, name, email, role });
  persist(); event.target.reset(); $("user-new-role").value = "Viewer"; store.userPage = 1; $("user-search").value = ""; $("user-role-filter").value = "all"; render(); notify(`${name} toegevoegd aan de demo-gebruikers.`);
}
document.addEventListener("DOMContentLoaded", () => {
  pageStart(); $("user-search").oninput = () => { store.userPage = 1; render(); }; $("user-role-filter").onchange = () => { store.userPage = 1; render(); };
  $("prev-users").onclick = () => { store.userPage--; render(); }; $("next-users").onclick = () => { store.userPage++; render(); }; $("user-form").onsubmit = addUser;
  if (store.role !== "owner") { $("user-new-role").value = "Viewer"; $("user-new-role").disabled = true; }
  render();
});
