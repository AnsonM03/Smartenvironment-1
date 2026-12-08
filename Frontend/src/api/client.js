const baseUrl = import.meta.env?.VITE_API_BASE_URL || "/api";

export class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

export async function apiRequest(path, { method = "GET", body, signal, headers, ...other } = {}) {
  const response = await fetch(`${baseUrl}${path}`, {
    method,
    signal,
    credentials: "include",
    headers: { Accept: "application/json", ...(body === undefined ? {} : { "Content-Type": "application/json" }), ...(method === "GET" ? {} : { "X-Dashboard-Request": "1" }), ...headers },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    ...other,
  });
  if (!response.ok) {
    if (response.status === 401 && !path.startsWith("/auth/")) window.dispatchEvent(new Event("sessionexpired"));
    let detail = "";
    try { const data = await response.json(); detail = data.message || data.title || data.error || ""; } catch { /* non-JSON */ }
    const message = detail || (response.status === 401 ? "Niet ingelogd." : response.status === 403 ? "Onvoldoende rechten." : `API-fout (${response.status}).`);
    throw new ApiError(response.status, message);
  }
  if (response.status === 204) return null;
  const contentType = response.headers.get("content-type") || "";
  return contentType.includes("json") ? response.json() : response.text();
}
