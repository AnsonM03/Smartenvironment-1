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
