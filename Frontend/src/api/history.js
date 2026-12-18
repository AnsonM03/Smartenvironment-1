import { apiRequest } from "./client.js";

const measurementTypes = new Set(["temperature", "humidity", "pressure"]);

export async function fetchAvailableMeasurementDays(deviceId, metric, { signal } = {}) {
  if (!measurementTypes.has(metric)) {
    throw new Error("Kies een geldige meetwaarde.");
  }

  const response = await apiRequest(
    `/metingen/${encodeURIComponent(deviceId)}/beschikbare-dagen?metric=${encodeURIComponent(metric)}`,
    { signal }
  );
  if (!response || !Array.isArray(response.dates)
    || response.dates.some(date =>
      typeof date !== "string"
      || !/^\d{4}-\d{2}-\d{2}$/.test(date)
      || !Number.isFinite(Date.parse(`${date}T00:00:00Z`))
    )) {
    throw new Error("De backend heeft geen geldige lijst met beschikbare meetdagen teruggegeven.");
  }

  return [...new Set(response.dates)].sort();
}

export async function fetchMeasurementHistory(deviceId, range, { signal } = {}) {
  const query = new URLSearchParams({
    startUtc: new Date(range.start).toISOString(),
    endUtc: new Date(range.end).toISOString()
  });
  const response = await apiRequest(
    `/metingen/${encodeURIComponent(deviceId)}/historie?${query}`,
    { signal }
  );
  if (!Array.isArray(response)
    || response.some(row =>
      !row
      || typeof row !== "object"
      || typeof row.timestampUtc !== "string"
      || !Number.isFinite(Date.parse(row.timestampUtc))
    )) {
    throw new Error("De backend heeft geen geldige historische metingen teruggegeven.");
  }

  return response;
}
