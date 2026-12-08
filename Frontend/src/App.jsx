import Account from "./pages/Account.jsx";
import { Routes, Route, Navigate } from "react-router-dom";
import Shell from "./components/Shell.jsx";
import { useApp } from "./context/AppContext.jsx";
import { canManage } from "./lib/domain.js";
import Dashboard from "./pages/Dashboard.jsx";
import Sensors from "./pages/Sensors.jsx";
import Alerts from "./pages/Alerts.jsx";
import Management from "./pages/Management.jsx";
import Settings from "./pages/Settings.jsx";
function ManageOnly({ children }) { const { data } = useApp(); return canManage(data.role) ? children : <Navigate to="/" replace />; }
export default function App() { return <Shell><Routes>
  <Route path="/" element={<Dashboard/>} />
  <Route path="/sensors" element={<Sensors/>} />
  <Route path="/alerts" element={<Alerts/>} />
  <Route path="/account" element={<Account/>} />
  <Route path="/settings" element={<Settings/>} />
  <Route path="/management" element={<ManageOnly><Management/></ManageOnly>} />
  <Route path="*" element={<main className="container container-main page"><h1>Pagina niet gevonden</h1><p>Deze pagina bestaat niet.</p><a className="btn btn-green" href="/">Terug naar dashboard</a></main>} />
</Routes></Shell>; }
