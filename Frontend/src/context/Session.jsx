import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { apiRequest } from "../api/client.js";

const Session = createContext(null);
export const useSession = () => useContext(Session);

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
    await apiRequest("/auth/logout", { method: "POST" });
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
  return <Session.Provider value={{ user, logout }}>{children}</Session.Provider>;
}
