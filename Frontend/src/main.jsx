import SessionGate from "./context/Session.jsx";
import React from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { AppProvider } from "./context/AppContext.jsx";
import App from "./App.jsx";
import { MeasurementAlertsProvider } from "./context/MeasurementAlertsContext.jsx";
import "./styles/bootstrap.min.css";
import "./styles/app.css";
import "./styles/react-bridge.css";

createRoot(document.getElementById("root")).render(
  <React.StrictMode><BrowserRouter><SessionGate><AppProvider><MeasurementAlertsProvider><App /></MeasurementAlertsProvider></AppProvider></SessionGate></BrowserRouter></React.StrictMode>
);
