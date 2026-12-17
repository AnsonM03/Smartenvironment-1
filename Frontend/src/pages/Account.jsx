import { useState } from "react";
import { apiRequest } from "../api/client.js";
import { PageIntro } from "../components/Common.jsx";
import { useSession } from "../context/Session.jsx";

export default function Account() {
  const { user, updateProfile } = useSession();
  const [email, setEmail] = useState(user.email);
  const [pending, setPending] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const changingEmail = email.trim() !== user.email;

  async function submit(event) {
    event.preventDefault();
    if (pending) return;
    const form = event.currentTarget;
    const section = form.getAttribute("name");
    const fields = new FormData(form);
    setError("");
    setSuccess("");
    setPending(section);
    try {
      if (section === "profile") {
        const updated = await apiRequest("/account/profile", {
          method: "PUT",
          body: { name: fields.get("name"), email: email.trim(), currentPassword: fields.get("currentPassword") },
        });
        updateProfile(updated);
        setEmail(updated.email);
        setSuccess(changingEmail ? "Opgeslagen. Log voortaan in met je nieuwe e-mailadres." : "Je naam is opgeslagen.");
      } else {
        const newPassword = fields.get("newPassword");
        if (newPassword !== fields.get("repeat")) throw new Error("De nieuwe wachtwoorden komen niet overeen.");
        await apiRequest("/account/password", {
          method: "POST", body: { currentPassword: fields.get("currentPassword"), newPassword },
        });
        form.reset();
        setSuccess("Je wachtwoord is gewijzigd.");
      }
    } catch (e) {
      setError(e.message);
    } finally { setPending(""); }
  }

  return <main className="container container-main page">
    <PageIntro title="Mijn account" badge={user.role} />
    {error && <p className="alert alert-danger" role="alert">{error}</p>}
    {success && <p className="alert alert-success" role="status">{success}</p>}
    <div className="row g-4 align-items-start">
      <div className="col-12 col-lg-6"><form name="profile" className="panel p-4" onSubmit={submit}>
        <h2 className="h4">Persoonlijke gegevens</h2>
        <label className="form-label mt-3" htmlFor="account-name">Naam</label>
        <input id="account-name" className="form-control" name="name" autoComplete="name" required maxLength={60} key={user.name} defaultValue={user.name} />
        <label className="form-label mt-3" htmlFor="account-email">E-mailadres voor inloggen</label>
        <input id="account-email" className="form-control" type="email" name="email" autoComplete="username" required maxLength={120} value={email} onChange={e => setEmail(e.target.value)} />
        {changingEmail && <>
          <label className="form-label mt-3" htmlFor="confirm-email-password">Bevestig met je huidige wachtwoord</label>
          <input id="confirm-email-password" className="form-control" name="currentPassword" type="password" autoComplete="current-password" required />
        </>}
        <button className="btn btn-green mt-4" disabled={!!pending}>{pending === "profile" ? "Opslaan…" : "Gegevens opslaan"}</button>
      </form></div>
      <div className="col-12 col-lg-6"><form name="password" className="panel p-4" onSubmit={submit}>
        <h2 className="h4">Wachtwoord wijzigen</h2>
        <label className="form-label mt-3" htmlFor="account-current">Huidig wachtwoord</label>
        <input id="account-current" className="form-control" name="currentPassword" type="password" autoComplete="current-password" required />
        <label className="form-label mt-3" htmlFor="account-new">Nieuw wachtwoord</label>
        <input id="account-new" className="form-control" name="newPassword" type="password" autoComplete="new-password" required minLength={12} aria-describedby="account-rules" />
        <small id="account-rules">Minimaal 12 tekens met een hoofdletter, kleine letter, cijfer en speciaal teken.</small>
        <label className="form-label mt-3 d-block" htmlFor="account-repeat">Herhaal het nieuwe wachtwoord</label>
        <input id="account-repeat" className="form-control" name="repeat" type="password" autoComplete="new-password" required minLength={12} />
        <button className="btn btn-green mt-4" disabled={!!pending}>{pending === "password" ? "Wijzigen…" : "Wachtwoord wijzigen"}</button>
      </form></div>
    </div>
  </main>;
}
