export function mapDatabaseZones(zones = []) {
  return Object.fromEntries(zones.map(zone => [zone.name, {
    id: zone.id,
    name: zone.name,
    greenhouse: zone.greenhouseName || "",
    crop: zone.cropName || "",
    mapImage: zone.mapImage || "",
    limits: zone.limits || {},
  }]));
}
