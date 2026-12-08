import { apiRequest } from "../api/client.js";
import { useEffect, useMemo, useState } from "react";
import { useApp } from "../context/AppContext.jsx";
import { Modal, PageIntro, SelectionBar } from "../components/Common.jsx";

const blankUser = { name: "", email: "", role: "Viewer" };

export default function Management() {
  const { data, notify } = useApp();
  const [query, setQuery] = useState("");
  const [role, setRole] = useState("all");
  const [selectedUsers, setSelectedUsers] = useState([]);
  const [page, setPage] = useState(1);
  const [editor, setEditor] = useState(null);
  const [form, setForm] = useState(blankUser);
  const [error, setError] = useState("");

  const [accounts, setAccounts] = useState([]);
  const [listError, setListError] = useState("");
  const [loading, setLoading] = useState(true);
  async function refreshAccounts() {
    try { setAccounts(await apiRequest("/management/users")); setListError(""); }
    catch (e) { setAccounts([]); setListError(e.message); }
    finally { setLoading(false); }
  }
  useEffect(() => { refreshAccounts(); }, []);

  const isOwner = data.role === "owner";
  const canEdit = user => !user.locked && (isOwner || user.role === "Viewer");
  const users = useMemo(
    () => accounts.filter(user =>
      (role === "all" || user.role === role)
      && `${user.name} ${user.email}`.toLowerCase().includes(query.trim().toLowerCase())
    ),
    [accounts, role, query]
  );
  const pages = Math.max(1, Math.ceil(users.length / 7));
  const currentPage = Math.min(page, pages);
  const filtered = users.slice((currentPage - 1) * 7, currentPage * 7);

  const selectUsers = checked => setSelectedUsers(previous =>
    checked
      ? [...new Set([...previous, ...users.map(user => user.id)])]
      : previous.filter(id => !users.some(user => user.id === id))
  );

  function newUser() {
    setEditor({ mode: "new" });
    setForm(blankUser);
    setError("");
  }

  function openUser(user) {
    setEditor({ mode: "edit", id: user.id });
    setForm({ name: user.name, email: user.email, role: user.role });
    setError("");
  }

  async function deleteUsers(ids) {
    const targets = accounts.filter(user => ids.includes(user.id) && canEdit(user));
    if (!targets.length || !window.confirm(`${targets.length} gebruiker(s) verwijderen?`)) return;
    let removed = 0;
    try {
      for (const user of targets) {
        await apiRequest(`/management/users/${encodeURIComponent(user.id)}`, { method: "DELETE" });
        removed++;
      }
      notify(`${removed} gebruiker(s) verwijderd.`);
    } catch (e) { notify(`${removed} verwijderd. ${e.message}`); }
    setSelectedUsers([]);
    await refreshAccounts();
  }

  async function saveUser(event) {
    event.preventDefault();
    const newAccount = editor.mode === "new";
    try {
      await apiRequest(newAccount ? "/management/users" : `/management/users/${encodeURIComponent(editor.id)}`, {
        method: newAccount ? "POST" : "PUT", body: form
      });
    } catch (e) { setError(e.message); return; }
    setEditor(null);
    setForm(blankUser);
    setQuery("");
    setRole("all");
    setPage(1);
    await refreshAccounts();
    notify(newAccount ? "Gebruiker toegevoegd." : "Gebruiker bijgewerkt.");
  }

  return (
    <main className="container container-main page">
      <PageIntro title="Beheer" badge="" />
      <section className="panel mb-4">
        <div className="section-bar users-heading">
          <h2>Gebruikers</h2>
          <div className="users-toolbar-actions">
            <select
              className="form-select"
              aria-label="Filter op rol"
              value={role}
              onChange={event => {
                setRole(event.target.value);
                setPage(1);
              }}
            >
              <option value="all">Alle rollen</option>
              <option>Owner</option>
              <option>Admin</option>
              <option>Viewer</option>
            </select>
            <button className="btn btn-green" type="button" onClick={newUser}>
              + Nieuwe gebruiker
            </button>
          </div>
        </div>
        <div className="list-controls users-search">
          <input
            className="form-control"
            aria-label="Zoek gebruikers"
            placeholder="Zoek op naam of e-mail"
            value={query}
            onChange={event => {
              setQuery(event.target.value);
              setPage(1);
            }}
          />
        </div>
        {loading && <p role="status">Gebruikers laden…</p>}
        {listError && <p role="alert">{listError} <button type="button" onClick={refreshAccounts}>Opnieuw laden</button></p>}
        <SelectionBar
          count={selectedUsers.length}
          noun="gebruikers"
          onSelectAll={() => selectUsers(true)}
          onClear={() => setSelectedUsers([])}
        >
          <button
            type="button"
            className="btn btn-outline-danger btn-sm"
            disabled={!selectedUsers.some(id => accounts.some(user => user.id === id && canEdit(user)))}
            onClick={() => deleteUsers(selectedUsers)}
          >
            Verwijder geselecteerde
          </button>
        </SelectionBar>
        <div className="table-responsive">
          <table className="table align-middle compact-table">
            <thead>
              <tr>
                <th>
                  <input
                    className="form-check-input row-check"
                    type="checkbox"
                    aria-label="Alle gefilterde gebruikers selecteren"
                    checked={users.length > 0 && users.every(user => selectedUsers.includes(user.id))}
                    onChange={event => selectUsers(event.target.checked)}
                  />
                </th>
                <th>NAAM</th>
                <th>E-MAIL</th>
                <th>ROL</th>
                <th>ACTIES</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map(user => (
                <tr key={user.id}>
                  <td>
                    <input
                      type="checkbox"
                      className="form-check-input row-check"
                      aria-label={`Selecteer ${user.name}`}
                      checked={selectedUsers.includes(user.id)}
                      onChange={event => setSelectedUsers(previous => event.target.checked
                        ? [...new Set([...previous, user.id])]
                        : previous.filter(id => id !== user.id))}
                    />
                  </td>
                  <td>{user.name}</td>
                  <td>{user.email}</td>
                  <td><span className="role-chip">{user.role}</span></td>
                  <td className="actions-column">
                    {canEdit(user) && (
                      <div className="d-flex align-items-center gap-2">
                        <button
                          type="button"
                          className="btn btn-choice btn-sm user-row-action"
                          aria-label={`Gebruiker ${user.name} wijzigen`}
                          title={`Gebruiker ${user.name} wijzigen`}
                          onClick={() => openUser(user)}
                        >
                          <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
                            <path d="M12 20h9" />
                            <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4Z" />
                          </svg>
                        </button>
                        <button
                          type="button"
                          className="btn btn-outline-danger btn-sm user-row-action"
                          aria-label={`Gebruiker ${user.name} verwijderen`}
                          title={`Gebruiker ${user.name} verwijderen`}
                          onClick={() => deleteUsers([user.id])}
                        >
                          <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
                            <path d="M3 6h18" />
                            <path d="M8 6V4h8v2" />
                            <path d="m19 6-1 14H6L5 6" />
                            <path d="M10 11v5M14 11v5" />
                          </svg>
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="list-footer">
          <span className="hint">{users.length} gebruiker(s) in dit filter</span>
          <div className="pager">
            <button type="button" className="btn btn-choice btn-sm" disabled={currentPage <= 1} onClick={() => setPage(value => value - 1)}>
              ← Vorige
            </button>
            <span>{currentPage} / {pages}</span>
            <button type="button" className="btn btn-choice btn-sm" disabled={currentPage >= pages} onClick={() => setPage(value => value + 1)}>
              Volgende →
            </button>
          </div>
        </div>
      </section>
      {editor && (
        <Modal title={editor.mode === "new" ? "Nieuwe gebruiker" : "Gebruiker wijzigen"} onClose={() => setEditor(null)}>
          <form onSubmit={saveUser}>
            <div className="modal-body">
              {editor.mode === "new" && <>
                <label className="form-label" htmlFor="new-password">{form.role === "Viewer" ? "Tijdelijk wachtwoord" : "Wachtwoord"}</label>
                {form.role === "Viewer" && <p className="hint">De Viewer kiest bij de eerste login een eigen wachtwoord.</p>}
                <input className="form-control" id="new-password" type="password" autoComplete="new-password" minLength={12}
                  required value={form.password || ""} onChange={event => setForm({ ...form, password: event.target.value })} />
                <p className="hint">Minimaal 12 tekens met een hoofdletter, kleine letter, cijfer en speciaal teken.</p>
              </>}
              <label className="form-label" htmlFor="user-name">Naam</label>
              <input
                id="user-name"
                className="form-control mb-3"
                value={form.name}
                maxLength={60}
                required
                onChange={event => setForm({ ...form, name: event.target.value })}
              />
              <label className="form-label" htmlFor="user-email">E-mail</label>
              <input
                id="user-email"
                type="email"
                className="form-control mb-3"
                value={form.email}
                maxLength={120}
                required
                onChange={event => setForm({ ...form, email: event.target.value })}
              />
              <label className="form-label" htmlFor="user-role">Rol</label>
              <select
                id="user-role"
                className="form-select"
                value={form.role}
                disabled={!isOwner}
                onChange={event => setForm({ ...form, role: event.target.value })}
              >
                <option>Viewer</option>
                <option>Admin</option>
                {editor.mode !== "new" && form.role === "Owner" && <option>Owner</option>}
              </select>
              {error && <p role="alert" className="text-danger mt-3">{error}</p>}
            </div>
            <div className="modal-footer">
              <button type="button" className="btn btn-choice" onClick={() => setEditor(null)}>
                Annuleren
              </button>
              <button className="btn btn-green" type="submit">
                {editor.mode === "new" ? "Toevoegen" : "Opslaan"}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </main>
  );
}
