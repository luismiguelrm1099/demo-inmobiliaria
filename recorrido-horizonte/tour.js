const horizonteRooms = [
  ["sala", "Sala", [2.60, -2.15], 158, [["cocina", [2.8, .3]], ["terraza", [3.72, -5.6]]]],
  ["cocina", "Comedor y cocina", [2.80, 1.63], 0, [["sala", [2.8, -.44]], ["pasillo", [-.85, 1.46]]]],
  ["terraza", "Terraza", [3.72, -6.48], -84, [["sala", [3.72, -5.6]]]],
  ["pasillo", "Pasillo", [-1.45, 1.67], 0, [
    ["cocina", [-.85, 1.46]], ["recamara-1", [-2.12, -4.9]],
    ["recamara-2", [-2.12, -1.34]], ["recamara-3", [-2.12, 2.27]],
  ]],
  ["recamara-1", "Recámara 1", [-3.05, -4.93], -105, [["pasillo", [-2.12, -4.9]], ["bano-1", [-3.64, -2.62]]]],
  ["bano-1", "Baño 1", [-3.07, -2.70], 102, [["recamara-1", [-3.64, -2.62]]]],
  ["recamara-2", "Recámara 2", [-3.04, -1.40], -105, [["pasillo", [-2.12, -1.34]], ["bano-2", [-3.64, .96]]]],
  ["bano-2", "Baño 2", [-3.07, .90], 102, [["recamara-2", [-3.64, .96]]]],
  ["recamara-3", "Recámara 3", [-3.04, 2.20], -105, [["pasillo", [-2.12, 2.27]], ["bano-3", [-3.64, 4.61]]]],
  ["bano-3", "Baño 3", [-3.07, 4.55], 102, [["recamara-3", [-3.64, 4.61]]]],
];

const floorParam = new URLSearchParams(location.search).get("piso");
const floor = /^(?:[1-9]|10|11)$/.test(floorParam) ? Number(floorParam) : 11;
const isMirador = floor < 11;
const typeName = isMirador ? "Mirador" : "Horizonte";
const modelType = isMirador ? "a" : "b";
const panoramaFolder = isMirador ? "360-mirador" : "360";
const rooms = isMirador ? [
  horizonteRooms[0],
  horizonteRooms[1],
  ["terraza", "Balcón", [3.72, -6.48], -84, [["sala", [3.72, -5.6]]]],
  ["pasillo", "Pasillo", [-1.45, 1.67], 0, [
    ["cocina", [-.85, 1.46]], ["recamara-1", [-2.12, -4.9]], ["recamara-2", [-2.12, .45]],
  ]],
  ["recamara-1", "Recámara 1", [-3.05, -4.93], -105, [["pasillo", [-2.12, -4.9]], ["bano-1", [-3.64, -.82]]]],
  ["bano-1", "Baño 1", [-3.07, -.85], 102, [["recamara-1", [-3.64, -.82]]]],
  ["recamara-2", "Recámara 2", [-3.04, .45], -105, [["pasillo", [-2.12, .45]], ["bano-2", [-3.64, 4.61]]]],
  ["bano-2", "Baño 2", [-3.07, 4.55], 102, [["recamara-2", [-3.64, 4.61]]]],
] : horizonteRooms;
document.title = `${typeName} · Recorrido 360°`;
document.querySelector("#tour-type").textContent = typeName;
const labels = Object.fromEntries(rooms.map(([id, name]) => [id, name]));
const returnPrefix = `../?piso=${floor}`;
document.querySelector("#back-to-tower").href = `${returnPrefix}#explorar`;
document.querySelector("#tour-fallback").href = `${returnPrefix}#galeria`;
document.querySelector("#tour-plan").href = `${returnPrefix}#residencia`;

const status = document.querySelector("#tour-status");
const roomList = document.querySelector("#rooms");
const panorama = document.querySelector("#panorama");
if (isMirador) panorama.style.backgroundImage = 'url("../assets/living-a.webp?v=foto")';
const fallback = document.querySelector("#tour-fallback");
const liveStage = document.querySelector("#tour-live");
const liveToggle = document.querySelector("#tour-live-toggle");
const panoToggle = document.querySelector("#tour-pano-toggle");
let currentRoom = "sala";
let liveMode = false;
let liveAsset;
let liveViewer;
let liveRevision = 0;
const heightByRoom = { cocina: 1.58, terraza: 1.61 };
function showFallback() {
  if (liveMode) return;
  status.textContent = "La vista 360° no está disponible en este navegador.";
  fallback.hidden = false;
}
const scenes = Object.fromEntries(rooms.map(([id, name, position, heading, exits]) => [id, {
  title: name,
  type: "equirectangular",
  panorama: `../assets/${panoramaFolder}/${id}.jpg?v=detalle`,
  hfov: 100,
  pitch: -6,
  yaw: 0,
  hotSpots: [...exits.map(([destination, opening]) => {
    const angle = Math.atan2(opening[0] - position[0], opening[1] - position[1]) * 180 / Math.PI;
    return { pitch: -14, yaw: ((angle - heading + 540) % 360) - 180, type: "scene", text: labels[destination], sceneId: destination };
  }), ...(id === "pasillo" ? [{ pitch: -4, yaw: 0, type: "info", text: "Puerta principal" }] : [])],
}]));

function createTour() {
  return pannellum.viewer(panorama, {
    default: {
      firstScene: "sala", autoLoad: true,
      sceneFadeDuration: matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 200,
      mouseZoom: false, showFullscreenCtrl: true, draggable: true, compass: false,
      strings: { loadingLabel: "Cargando vista…", bylineLabel: "Por %s" },
    },
    scenes,
  });
}
let tour;
try {
  tour = createTour();
} catch {
  showFallback();
}
function selectRoom(id) {
  currentRoom = id;
  for (const button of roomList.querySelectorAll("button")) {
    button.setAttribute("aria-pressed", button.dataset.room === id);
  }
  status.textContent = `Cargando ${labels[id].toLowerCase()}…`;
  fallback.hidden = true;
}
for (const [label, group] of [["Zona social", rooms.slice(0, 4)], ["Zona privada", rooms.slice(4)]]) {
  const section = document.createElement("section");
  section.className = "room-group";
  const title = document.createElement("h3");
  title.textContent = label;
  section.append(title);
  for (const [id, name] of group) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = name;
    button.dataset.room = id;
    button.setAttribute("aria-pressed", id === "sala");
    button.addEventListener("click", () => {
      if (currentRoom === id) return;
      if (liveMode) {
        selectRoom(id);
        void showLiveRoom();
        liveStage.scrollIntoView({ block: "nearest" });
      } else if (tour) {
        tour.loadScene(id);
        panorama.scrollIntoView({ block: "nearest" });
      }
    });
    section.append(button);
  }
  roomList.append(section);
}
tour?.on("scenechange", (id) => { if (!liveMode) selectRoom(id); });
tour?.on("load", () => { if (!liveMode) status.textContent = `Estás en ${labels[tour.getScene()].toLowerCase()}.`; });
tour?.on("error", showFallback);

function setMode(enabled) {
  liveMode = enabled;
  liveStage.hidden = !enabled;
  panorama.hidden = enabled;
  liveToggle.setAttribute("aria-pressed", enabled);
  panoToggle.setAttribute("aria-pressed", !enabled);
}

async function showLiveRoom() {
  const revision = ++liveRevision;
  liveAsset ??= import("../viewer.js?v=detalle").then(async ({ createViewer }) => {
    liveViewer ??= createViewer(liveStage);
    return { viewer: liveViewer, model: await liveViewer.load(modelType) };
  }).catch((error) => {
    liveAsset = undefined;
    throw error;
  });
  try {
    const { viewer, model } = await liveAsset;
    if (!liveMode || revision !== liveRevision) return;
    const [id, , [x, y], heading] = rooms.find(([room]) => room === currentRoom);
    const height = heightByRoom[id] ?? 1.57;
    const yaw = heading * Math.PI / 180;
    const fov = 2 * Math.atan(Math.tan(50 * Math.PI / 180) * liveStage.clientHeight / liveStage.clientWidth) * 180 / Math.PI;
    const sx = isMirador ? .85 : 1;
    const sy = isMirador ? .84 : 1;
    const position = [sx * x, height, -sy * y];
    const target = [sx * (x + Math.sin(yaw)), height - .105, -sy * (y + Math.cos(yaw))];
    viewer.show(modelType, model, id, false, [position, target, fov]);
    liveStage.querySelector("canvas").hidden = false;
    status.textContent = `Estás en ${labels[id].toLowerCase()} · maqueta 3D.`;
  } catch {
    if (!liveMode || revision !== liveRevision) return;
    showPanorama();
    status.textContent = "La maqueta 3D no pudo cargar. Puedes continuar con el panorama.";
  }
}

function showPanorama() {
  setMode(false);
  if (!tour) { showFallback(); return; }
  const id = currentRoom;
  tour.resize();
  if (tour.getScene() === id) {
    status.textContent = `Estás en ${labels[id].toLowerCase()}.`;
  } else {
    tour.loadScene(id);
  }
}

liveToggle.addEventListener("click", () => {
  if (liveMode) return;
  setMode(true);
  status.textContent = "Cargando maqueta 3D…";
  void showLiveRoom();
});
panoToggle.addEventListener("click", () => { if (liveMode) showPanorama(); });
