import { store, persist } from "./state.js";
import { $, pageStart, td, notify } from "./common.js";
function render() {
  if (store.role !== "admin") { window.location.href = "index.html"; return; }
  const term = $("user-search").value.toLowerCase().trim(), filter = $("user-role-filter").value;
  const list = store.users.filter(user => (filter === "all" || user.role === filter) && `${user.name} ${user.email}`.toLowerCase().includes(term));
  const pages = Math.max(1, Math.ceil(list.length / 7)); store.userPage = Math.min(store.userPage, pages);
  const target = $("user-rows"); target.replaceChildren();
  list.slice((store.userPage - 1) * 7, store.userPage * 7).forEach(user => {
    const row = document.createElement("tr"); row.append(td(user.name), td(user.email));
    const roleCell = document.createElement("td"), select = document.createElement("select"); select.className = "form-select form-select-sm w-auto"; select.setAttribute("aria-label", `Rol van ${user.name}`);
    ["Viewer", "Operator", "Admin"].forEach(role => { const option = new Option(role, role, role === user.role, role === user.role); select.add(option); }); select.disabled = Boolean(user.locked); select.onchange = () => { user.role = select.value; persist(); render(); notify("Demo-rol aangepast."); }; roleCell.append(select); row.append(roleCell);
    const actionCell = document.createElement("td"); if (user.locked) actionCell.textContent = "Hoofdadmin"; else { const remove = document.createElement("button"); remove.className = "btn btn-outline-danger btn-sm"; remove.textContent = "Verwijder"; remove.onclick = () => { store.users = store.users.filter(item => item.id !== user.id); persist(); render(); notify("Gebruiker verwijderd."); }; actionCell.append(remove); } row.append(actionCell); target.append(row);
  });
  $("user-count").textContent = `${list.length} gebruiker(s) gevonden`; $("user-page-label").textContent = `${store.userPage} / ${pages}`; $("prev-users").disabled = store.userPage === 1; $("next-users").disabled = store.userPage >= pages;
}
function addUser(event) { event.preventDefault(); const name = $("user-name").value.trim(), email = $("user-email").value.trim().toLowerCase(); if (!name || !event.target.checkValidity()) return notify("Vul een geldige naam en e-mail in."); if (store.users.some(user => user.email === email)) return notify("E-mailadres bestaat al."); store.users.push({ id: `u-${Date.now()}`, name, email, role: $("user-new-role").value }); persist(); event.target.reset(); store.userPage = 1; render(); notify("Demo-gebruiker toegevoegd."); }
document.addEventListener("DOMContentLoaded", () => { pageStart(); $("user-search").oninput = () => { store.userPage = 1; render(); }; $("user-role-filter").onchange = () => { store.userPage = 1; render(); }; $("prev-users").onclick = () => { store.userPage--; render(); }; $("next-users").onclick = () => { store.userPage++; render(); }; $("user-form").onsubmit = addUser; render(); });
