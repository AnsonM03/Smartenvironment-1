import { getIsometricScene } from "./isometric.js";

// Instellingen bewaart de indeling per zonenaam.
// Meetwaarden en zonekoppelingen blijven uit de database komen.
export function resolveZoneScene(
    zone,
    layoutZones = {},
    mapPreferences = {},
    measurements = []
) {
    if (!zone) return null;

    const layout = layoutZones[zone.name];
    const layoutScene = layout && getIsometricScene({
        ...layout,
        mapImage: layout.mapImage?.replace(/^img\//, "/img/"),
    });
    if (layoutScene) return layoutScene;

    const preference = mapPreferences[zone.id];
    const preferredScene = preference && getIsometricScene(preference);
    if (preferredScene) return preferredScene;

    const greenhouseName = zone.greenhouseName || measurements.find(
        row => row.zoneName === zone.name && row.greenhouseName
    )?.greenhouseName;
    return getIsometricScene({ greenhouse: greenhouseName });
}
