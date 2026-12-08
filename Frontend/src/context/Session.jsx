import { Modal } from "../components/Common.jsx";
import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { apiRequest } from "../api/client.js";

const Session = createContext(null);
export const useSession = () => useContext(Session);

function FirstPasswordDialog({ email, refresh, logout }) {
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function leave() {
    if (busy) return;
    setBusy(true);
    try { await logout(); }
    catch (e) { setMessage(e.message); }
    finally { setBusy(false); }
  }

  async function save(event) {
    event.preventDefault();
    if (busy) return;
    const fields = new FormData(event.currentTarget);
    const currentPassword = fields.get("current");
    const newPassword = fields.get("next");
    if (newPassword !== fields.get("repeat")) {
      setMessage("De nieuwe wachtwoorden komen niet overeen.");
      return;
    }
    setBusy(true);
    setMessage("");
    try {
      await apiRequest("/auth/first-password", { method: "POST", body: { currentPassword, newPassword } });
      await refresh();
    } catch (e) {
      if (e.status === 401 || e.status === 409) await refresh();
      else setMessage(e.message);
    } finally { setBusy(false); }
  }

  return <Modal title="Kies je eigen wachtwoord" onClose={leave}>
    <form onSubmit={save}>
      <div className="modal-body">
        <p>Je bent ingelogd als <strong>{email}</strong> met een tijdelijk wachtwoord.
          Kies een eigen wachtwoord om het dashboard te openen.</p>
        <label className="form-label" htmlFor="temporary">Tijdelijk wachtwoord</label>
        <input id="temporary" className="form-control mb-3" type="password" name="current" required autoComplete="current-password" />
        <label className="form-label" htmlFor="next">Nieuw wachtwoord</label>
        <input id="next" className="form-control" type="password" name="next" required minLength={12}
          autoComplete="new-password" aria-describedby="password-rules" />
        <p className="hint" id="password-rules">Gebruik minimaal 12 tekens met een hoofdletter, kleine letter, cijfer en speciaal teken.</p>
        <label className="form-label" htmlFor="repeat">Herhaal het nieuwe wachtwoord</label>
        <input id="repeat" className="form-control" type="password" name="repeat" required autoComplete="new-password" />
        {message && <p role="alert" className="text-danger mt-3">{message}</p>}
      </div>
      <div className="modal-footer">
        <button type="button" className="btn btn-choice" disabled={busy} onClick={leave}>Uitloggen</button>
        <button className="btn btn-green" disabled={busy}>Opslaan en doorgaan</button>
      </div>
    </form>
  </Modal>;
}

export default function SessionGate({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const refresh = useCallback(async () => {
    try {
      setUser(await apiRequest("/auth/me"));
      setError("");
    } catch (e) {
      setUser(null);
      setError(e.status === 401 ? "" : "De backend is niet bereikbaar. Probeer opnieuw in te loggen.");
    } finally { setLoading(false); }
  }, []);
  useEffect(() => {
    refresh();
    const expired = () => { setUser(null); setError("Je sessie is verlopen. Log opnieuw in."); };
    window.addEventListener("sessionexpired", expired);
    return () => window.removeEventListener("sessionexpired", expired);
  }, [refresh]);

  async function login(event) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    setLoading(true);
    try {
      await apiRequest("/auth/login", { method: "POST", body: Object.fromEntries(fields) });
      await refresh();
    } catch (e) {
      setError(e.status === 401 ? "Inloggen mislukt. Controleer je gegevens of probeer het later opnieuw." : e.message);
      setLoading(false);
    }
  }
  async function logout() {
    try { await apiRequest("/auth/logout", { method: "POST" }); }
    catch (e) { if (e.status !== 401) throw e; }
    setError("");
    setUser(null);
  }
  if (loading) return <main className="container py-5" role="status">Sessie controleren…</main>;
  if (!user) return <main className="container py-5">
    <section className="panel mx-auto p-4" style={{ maxWidth: "28rem" }}>
      <p className="eyebrow">Smart Greenhouse</p><h1>Inloggen</h1>
      <form onSubmit={login}>
        <label className="form-label mt-3" htmlFor="email">E-mailadres</label>
        <input id="email" name="email" className="form-control" type="email" autoComplete="username" required />
        <label className="form-label mt-3" htmlFor="password">Wachtwoord</label>
        <input id="password" name="password" className="form-control" type="password" autoComplete="current-password" required />
        {error && <p className="alert alert-danger mt-3" role="alert">{error}</p>}
        <button className="btn btn-green mt-3">Inloggen</button>
      </form>
    </section>
  </main>;
  if (user.mustChangePassword) return <FirstPasswordDialog email={user.email} refresh={refresh} logout={logout} />;
  return <Session.Provider value={{ user, logout, updateProfile: setUser }}>{children}</Session.Provider>;
}
