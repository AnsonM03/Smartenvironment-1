// Illustratieve kasweergaven. De echte X/Y-positie blijft gebaseerd op de 2D-plattegrond.
// De isometrische modellen zijn prototypes, geen gevalideerde bouwtekeningen.
const SCENES = {
  glazen: {
    name: "Glazen kas",
    image: "img/glazen-kas-isometrisch.svg",
    floor: { x: 153, y: 530, widthX: 280, widthY: 148, lengthX: 407, lengthY: -214 }
  },
  folie: {
    name: "Foliekas",
    image: "img/foliekas-isometrisch.svg",
    floor: { x: 185, y: 517, widthX: 248, widthY: 139, lengthX: 400, lengthY: -214 }
  }
};

export function getIsometricScene(zoneInfo) {
<<<<<<< HEAD
=======
  const chosen = zoneInfo?.mapImage;
  if (chosen === SCENES.glazen.image) return SCENES.glazen;
  if (chosen === SCENES.folie.image) return SCENES.folie;
>>>>>>> main
  const greenhouse = String(zoneInfo?.greenhouse ?? "").toLowerCase();
  if (greenhouse.includes("glazen")) return SCENES.glazen;
  if (greenhouse.includes("folie")) return SCENES.folie;
  return null;
}

function positionPercent(value) {
  const valueAsNumber = Number(value);
  const safeValue = value == null || value === "" || !Number.isFinite(valueAsNumber)
    ? 50
    : valueAsNumber;
  return Math.max(0, Math.min(100, safeValue)) / 100;
}

export function projectSensorToIsometric(location, scene) {
  if (!scene?.floor) return null;
  const x = 0.05 + 0.9 * positionPercent(location?.x);
  const depth = 0.05 + 0.9 * (1 - positionPercent(location?.y));
  const f = scene.floor;
  return {
    x: f.x + f.widthX * x + f.lengthX * depth,
    y: f.y + f.widthY * x + f.lengthY * depth
  };
}
<<<<<<< HEAD
=======

// Inverse van de isometrische projectie. Hiermee komen de wizard-markers
// op dezelfde positie terecht als de sensoren op de kas in Sensordata.
export function unprojectSensorFromIsometric(point, scene) {
  if (!scene?.floor) return null;
  const f = scene.floor;
  const dx = Number(point?.x) - f.x;
  const dy = Number(point?.y) - f.y;
  const determinant = f.widthX * f.lengthY - f.widthY * f.lengthX;
  if (!Number.isFinite(dx) || !Number.isFinite(dy) || !determinant) return null;
  const width = (dx * f.lengthY - dy * f.lengthX) / determinant;
  const depth = (f.widthX * dy - f.widthY * dx) / determinant;
  const clamp = value => Math.max(0, Math.min(100, value));
  return {
    x: clamp((width - .05) / .9 * 100),
    y: clamp((1 - (depth - .05) / .9) * 100)
  };
}
>>>>>>> main
