import assert from "node:assert/strict";
import test from "node:test";
import { mapDatabaseZones } from "../src/lib/zone-settings.js";

test("database zone settings map to the shared frontend shape", () => {
  const zones = mapDatabaseZones([{
    id: 7,
    name: "Kas Oost",
    greenhouseName: "Foliekas",
    cropName: "Komkommer",
    mapImage: "/img/foliekas-isometrisch.svg",
    limits: { temperature: [15, 18, 28, 33] },
  }]);

  assert.deepEqual(zones["Kas Oost"], {
    id: 7,
    name: "Kas Oost",
    greenhouse: "Foliekas",
    crop: "Komkommer",
    mapImage: "/img/foliekas-isometrisch.svg",
    limits: { temperature: [15, 18, 28, 33] },
  });
  assert.deepEqual(mapDatabaseZones([]), {});
});

test("optional database zone fields map to safe empty frontend values", () => {
  assert.deepEqual(mapDatabaseZones([{
    id: 8,
    name: "Kas West",
    greenhouseName: null,
    cropName: null,
    mapImage: null,
    limits: null,
  }])["Kas West"], {
    id: 8,
    name: "Kas West",
    greenhouse: "",
    crop: "",
    mapImage: "",
    limits: {},
  });
});
