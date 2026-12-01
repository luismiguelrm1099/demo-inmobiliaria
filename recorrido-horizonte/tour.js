const rooms = [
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

const labels = Object.fromEntries(rooms.map(([id, name]) => [id, name]));
const floor = new URLSearchParams(location.search).get("piso");
const returnPrefix = /^(8|9|10|11)$/.test(floor) ? `../?piso=${floor}` : "../?piso=8";
document.querySelector("#back-to-tower").href = `${returnPrefix}#explorar`;
document.querySelector("#tour-fallback").href = `${returnPrefix}#galeria`;
document.querySelector("#tour-plan").href = `${returnPrefix}#residencia`;

const status = document.querySelector("#tour-status");
const roomList = document.querySelector("#rooms");
const panorama = document.querySelector("#panorama");
const fallback = document.querySelector("#tour-fallback");
function showFallback() {
  status.textContent = "La vista 360° no está disponible en este navegador.";
  fallback.hidden = false;
}
const scenes = Object.fromEntries(rooms.map(([id, name, position, heading, exits]) => [id, {
  title: name,
  type: "equirectangular",
  panorama: `../assets/360/${id}.jpg`,
  hfov: 100,
  pitch: -6,
  yaw: 0,
  hotSpots: exits.map(([destination, opening]) => {
    const angle = Math.atan2(opening[0] - position[0], opening[1] - position[1]) * 180 / Math.PI;
    return { pitch: -14, yaw: ((angle - heading + 540) % 360) - 180, type: "scene", text: labels[destination], sceneId: destination };
  }),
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
    button.disabled = !tour;
    button.addEventListener("click", () => {
      if (tour.getScene() === id) return;
      tour.loadScene(id);
      panorama.scrollIntoView({ block: "nearest" });
    });
    section.append(button);
  }
  roomList.append(section);
}
tour?.on("scenechange", selectRoom);
tour?.on("load", () => { status.textContent = `Estás en ${labels[tour.getScene()].toLowerCase()}.`; });
tour?.on("error", showFallback);
