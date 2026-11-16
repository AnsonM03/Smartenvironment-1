// US3.3 - Validatie en wijzigen van sensorinformatie in de lokale demo.
// Dit is geen server-side autorisatie. Voor echte gebruikers moet de backend
// de rol controleren en de wijziging permanent opslaan.

export function canEditSensors(role) {
  return role === "owner" || role === "admin";
}

export function updateSensorDetails(store, originalId, changes) {
  if (!canEditSensors(store.role)) return { ok: false, error: "Geen toestemming om sensorgegevens te wijzigen." };

  const sensor = store.sensors.find(item => item.id === originalId);
  if (!sensor) return { ok: false, error: "De sensor bestaat niet (meer)." };

  const id = String(changes.id ?? "").trim();
  const displayName = String(changes.displayName ?? "").trim();
  const zone = String(changes.zone ?? "").trim();
  const x = Number(changes.location?.x);
  const y = Number(changes.location?.y);

  if (!id) return { ok: false, error: "Vul een sensoridentificatie in." };
  if (id.length > 50) return { ok: false, error: "Sensoridentificatie is te lang (maximaal 50 tekens)." };
  if (displayName.length > 40) return { ok: false, error: "Sensornaam is te lang (maximaal 40 tekens)." };
  if (!Object.hasOwn(store.zones, zone)) return { ok: false, error: "De gekozen zone bestaat niet." };
  if (!changes.location || changes.location.x === "" || changes.location.y === "" ||
      !Number.isFinite(x) || !Number.isFinite(y) || x < 0 || x > 100 || y < 0 || y > 100) {
    return { ok: false, error: "Vul een geldige positie tussen 0 en 100% in." };
  }
  if (store.sensors.some(item => item !== sensor && String(item.id).toLowerCase() === id.toLowerCase())) {
    return { ok: false, error: "Deze sensoridentificatie bestaat al." };
  }

  // Een sensorhernoeming mag de bestaande waarschuwinglinks niet breken.
  if (sensor.id !== id) {
    store.alerts.forEach(alert => {
      if (alert.sensorId === sensor.id) {
        alert.sensorId = id;
        if (typeof alert.key === "string" && alert.key.startsWith(`${sensor.id}-`)) {
          alert.key = `${id}${alert.key.slice(sensor.id.length)}`;
        }
      }
    });
  }
  Object.assign(sensor, { id, displayName, zone, location: { x, y } });
  return { ok: true, sensor };
}
