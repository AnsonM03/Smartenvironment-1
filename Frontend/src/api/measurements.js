import { apiRequest } from "./client.js";
import { normalizeLatestMeasurements } from "../lib/latest-measurements.js";

export async function fetchLatestMeasurements({ signal } = {}) {
  const response = await apiRequest("/metingen/actueel", { signal });
  return normalizeLatestMeasurements(response);
}
