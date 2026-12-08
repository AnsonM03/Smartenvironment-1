export const STALE_AFTER_MS = 15 * 60 * 1000;

export const TYPES = {
  temperature: { label: "Temperatuur", unit: "°C", decimals: 1, color: "#e58b48" },
  humidity: { label: "Luchtvochtigheid", unit: "%", decimals: 0, color: "#4b9bd4" },
  pressure: { label: "Luchtdruk", unit: "hPa", decimals: 0, color: "#9b83d5" }
};

export const START_ZONES = {
  Noord: { greenhouse: "Glazen kas", crop: "Tomaat", limits: { temperature: [15, 18, 28, 33], humidity: [40, 55, 80, 92], pressure: [970, 990, 1040, 1070] } },
  Zuid: { greenhouse: "Foliekas", crop: "Komkommer", limits: { temperature: [15, 18, 28, 33], humidity: [42, 52, 78, 90], pressure: [970, 990, 1040, 1070] } }
};

export const MANAGEMENT_USERS = [
  { id: "owner-1", name: "Mark de Vries", email: "mark@example.com", role: "Owner", locked: true },
  { id: "u-2", name: "Sanne Bakker", email: "sanne@example.com", role: "Viewer" },
  { id: "u-3", name: "Liam Jansen", email: "liam@example.com", role: "Admin" },
  { id: "u-4", name: "Noor Visser", email: "noor@example.com", role: "Viewer" }
];
