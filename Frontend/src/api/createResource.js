import { apiRequest } from "./client.js";

// Contract-first CRUD adapter. Supply the collection route only after backend
// controllers and request/response DTOs have been agreed upon.
export function createResource({ collectionPath, itemPath = id => `${collectionPath}/${encodeURIComponent(id)}` }) {
  if (!collectionPath || !collectionPath.startsWith("/")) throw new Error("Gebruik een bevestigde relatieve API-route, bijvoorbeeld /<resource>.");
  return {
    list: ({ signal } = {}) => apiRequest(collectionPath, { signal }),
    get: (id, { signal } = {}) => apiRequest(itemPath(id), { signal }),
    create: body => apiRequest(collectionPath, { method: "POST", body }),
    update: (id, body) => apiRequest(itemPath(id), { method: "PUT", body }),
    remove: id => apiRequest(itemPath(id), { method: "DELETE" }),
  };
}
