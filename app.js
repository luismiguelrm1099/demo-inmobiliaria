const types = {
  a: {
    name: "Mirador", area: 86, beds: 2, baths: 2,
    description: "Sala y comedor junto a un balcón lineal, cocina abierta de un solo frente y dos recámaras.",
    gallery: [["living-a", "Sala y balcón lineal"], ["kitchen-a", "Comedor y cocina lineal"]],
  },
  b: {
    name: "Horizonte", area: 124, beds: 3, baths: 3,
    description: "Sala y comedor en esquina, cocina con isla, terraza envolvente y tres recámaras.",
    gallery: [
      ["living-b", "Sala y terraza envolvente"],
      ["kitchen-b", "Comedor y cocina con isla"],
      ["terrace-b", "Terraza y vista exterior"],
    ],
  },
};

const floors = Array.from({ length: 11 }, (_, index) => {
  const number = index + 1;
  return { number, type: number < 11 ? "a" : "b", reserved: [3, 7, 11].includes(number) };
});
const select = document.querySelector("#floor-select");
const hotspots = document.querySelector("#hotspots");
const availability = document.querySelector("#availability");
const plan = document.querySelector("#plan");
const planPreview = document.querySelector("#plan-preview");
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
const gallery = document.querySelector("#gallery-images");
const galleryDialog = document.querySelector("#gallery-dialog");
const galleryPreview = document.querySelector("#gallery-preview");
const galleryCaption = document.querySelector("#gallery-caption");
galleryDialog.addEventListener("click", (event) => {
  if (event.target === galleryDialog) galleryDialog.close();
});
const fields = Object.fromEntries(
  ["unit", "type-name", "area", "beds", "baths", "description", "plan-caption", "gallery-title"]
    .map((id) => [id, document.getElementById(id)]),
);
const viewerStage = document.querySelector("#viewer-stage");
const viewerLaunch = document.querySelector("#viewer-launch");
const viewerViews = document.querySelector("#viewer-views");
const viewerStatus = document.querySelector("#viewer-status");
const tourLaunch = document.querySelector("#tour-launch");
const explore = document.querySelector(".plan-preview");
const exploreDetail = document.querySelector("#explore-detail");
let viewerPromise;
let activeView = "plan";
let displayedType;
let viewerRevision = 0;
let floorEffect;
let currentFloor;
let currentType;

async function showViewer(view, motion) {
  const type = currentType;
  activeView = view;
  const revision = ++viewerRevision;
  const existingCanvas = viewerStage.querySelector("canvas");
  if (type !== displayedType) {
    if (existingCanvas) existingCanvas.hidden = true;
    plan.hidden = false;
    viewerStatus.textContent = "Cargando modelo 3D…";
  }
  try {
    viewerPromise ??= import("./viewer.js").then(({ createViewer }) => createViewer(viewerStage)).catch((error) => {
      viewerPromise = undefined;
      throw error;
    });
    const viewer = await viewerPromise;
    const model = await viewer.load(type);
    if (revision !== viewerRevision) return;
    const canvas = viewerStage.querySelector("canvas");
    viewer.show(type, model, view, motion && !reducedMotion.matches);
    displayedType = type;
    canvas.hidden = false;
    plan.hidden = true;
    let viewLabel;
    for (const button of viewerViews.children) {
      const selected = button.dataset.view === view;
      button.setAttribute("aria-pressed", selected);
      if (selected) viewLabel = button.textContent;
    }
    fields["plan-caption"].textContent = `${viewLabel} · Tipo ${types[type].name}`;
    viewerViews.hidden = false;
    const viewHints = {
      plan: "Arrastra para girar la maqueta. Usa la rueda o dos dedos para acercarte.",
      exterior: "Arrastra para mirar el horizonte. La vista ilustrativa se comparte entre todos los pisos.",
    };
    viewerStatus.textContent = viewHints[view] ?? "Arrastra para mirar alrededor.";
    viewerLaunch.textContent = "Volver a la maqueta 3D";
  } catch {
    if (revision !== viewerRevision) return;
    viewerViews.hidden = true;
    viewerStatus.textContent = "El visor 3D no está disponible en este navegador. Puedes consultar la maqueta y la galería de imágenes.";
  }
}

viewerLaunch.addEventListener("click", (event) => showViewer("plan", event.detail > 0));
for (const button of viewerViews.children) {
  button.addEventListener("click", (event) => showViewer(button.dataset.view, event.detail > 0));
}
let planAnimations = [];
let planRevision = 0;

function renderFloor(floor, animatePlan = false) {
  const type = types[floor.type];
  select.value = floor.number;
  const floorChanged = currentFloor !== floor.number;
  currentFloor = floor.number;
  for (const button of hotspots.children) {
    const selected = Number(button.dataset.floor) === floor.number;
    button.setAttribute("aria-pressed", selected);
    if (selected && floorChanged && animatePlan && !reducedMotion.matches) {
      floorEffect?.cancel();
      floorEffect = button.animate([{ opacity: .5 }, { opacity: 1 }], {
        duration: 150,
        easing: "cubic-bezier(0.23, 1, 0.32, 1)",
      });
    }
  }
  availability.textContent = floor.reserved ? "Reservado" : "Disponible";
  availability.dataset.reserved = floor.reserved;
  fields.unit.textContent = `Departamento ${floor.number}01`;
  fields["type-name"].textContent = `Tipo ${type.name}`;
  fields.area.textContent = `${type.area} m²`;
  fields.beds.textContent = type.beds;
  fields.baths.textContent = type.baths;
  const tourUrl = `recorrido-horizonte/?piso=${floor.number}`;
  tourLaunch.hidden = false;
  tourLaunch.href = tourUrl;
  explore.href = tourUrl;
  exploreDetail.textContent = floor.type === "b" ? "Sala, terraza, recámaras y baños" : "Sala, balcón, recámaras y baños";
  if (currentType === floor.type) return;

  currentType = floor.type;
  if (viewerPromise) showViewer(activeView, false);
  fields.description.textContent = type.description;
  viewerLaunch.textContent = "Ver maqueta 3D";
  fields["plan-caption"].textContent = `Maqueta amueblada · Tipo ${type.name}`;
  fields["gallery-title"].textContent = `Galería · ${type.name}`;
  const revision = ++planRevision;
  for (const animation of planAnimations) animation.cancel();
  planAnimations = [];
  plan.src = planPreview.src = `assets/plan-${floor.type}.webp`;
  if (animatePlan && !reducedMotion.matches) {
    planPreview.decode().then(() => {
      if (revision !== planRevision || reducedMotion.matches) return;
      planAnimations = [planPreview, plan].map((image) =>
        image.animate([{ opacity: 0.65 }, { opacity: 1 }], {
          duration: 150,
          easing: "cubic-bezier(0.23, 1, 0.32, 1)",
        }),
      );
    }, () => {});
  }
  plan.alt = `Maqueta amueblada de la tipología ${type.name}`;
  gallery.replaceChildren(...type.gallery.map(([file, label]) => {
    const figure = document.createElement("figure");
    const image = document.createElement("img");
    image.loading = "lazy";
    image.width = 1280;
    image.height = 854;
    image.src = `assets/${file}.webp?v=foto`;
    image.alt = label;
    const button = document.createElement("button");
    button.type = "button";
    button.className = "gallery-image-link";
    button.setAttribute("aria-label", `Ampliar imagen de ${label.toLowerCase()}`);
    button.append(image);
    button.addEventListener("click", () => {
      galleryPreview.src = image.src;
      galleryPreview.alt = label;
      galleryCaption.textContent = label;
      galleryDialog.showModal();
    });
    const caption = document.createElement("figcaption");
    caption.textContent = label;
    figure.append(button, caption);
    return figure;
  }));
}

for (const floor of [...floors].reverse()) {
  const option = new Option(`Piso ${floor.number} · ${types[floor.type].name}`, floor.number);
  select.add(option);
  const button = document.createElement("button");
  button.type = "button";
  button.dataset.floor = floor.number;
  button.setAttribute("aria-label", `Piso ${floor.number}`);
  button.addEventListener("click", (event) => renderFloor(floor, event.detail > 0));
  hotspots.append(button);
}
select.addEventListener("change", () => renderFloor(floors[Number(select.value) - 1], !select.matches(":focus-visible")));
const requestedFloor = Number(new URLSearchParams(location.search).get("piso"));
renderFloor(floors[requestedFloor - 1] ?? floors[5]);
