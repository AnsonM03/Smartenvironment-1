const measurementTypes = new Set(["temperature", "humidity", "pressure"]);
const measurementStatuses = new Set(["current", "stale", "missing"]);

export function normalizeLatestMeasurements(payload) {
  if (!Array.isArray(payload)) {
    throw new Error("De backend heeft geen lijst met metingen teruggegeven.");
  }

  return payload.map((row, index) => {
    const validRow = row !== null
      && typeof row === "object"
      && typeof row.deviceId === "string"
      && typeof row.sensorName === "string"
      && measurementTypes.has(row.measurementType)
      && (row.value === null || (typeof row.value === "number" && Number.isFinite(row.value)))
      && typeof row.unit === "string"
      && (row.timestampUtc === null
        || (typeof row.timestampUtc === "string" && Number.isFinite(Date.parse(row.timestampUtc))))
      && (row.greenhouseName === null || typeof row.greenhouseName === "string")
      && (row.zoneName === null || typeof row.zoneName === "string")
      && measurementStatuses.has(row.status)
      && (row.status === "missing"
        ? row.value === null && row.timestampUtc === null
        : row.value !== null && row.timestampUtc !== null);

    if (!validRow) {
      throw new Error(`De backend heeft een ongeldige meetregel teruggegeven (regel ${index + 1}).`);
    }

    return row;
  });
}

export function getMeasurementsForZone(rows, zone) {
  if (!zone) return [];
  return rows.filter(row => row.zoneName === zone.zoneName);
}
