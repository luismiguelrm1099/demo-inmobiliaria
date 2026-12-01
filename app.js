const types = {
  a: {
    name: "Mirador", area: 86, beds: 2, baths: 2,
    description: "Sala y comedor junto a un balcón lineal, cocina abierta de un solo frente y dos recámaras.",
    gallery: [["living-a", "Sala y balcón lineal"], ["kitchen-a", "Comedor y cocina lineal"]],
  },
  b: {
    name: "Horizonte", area: 124, beds: 3, baths: 3,
    description: "Sala y comedor en esquina, cocina con isla, terraza envolvente y tres recámaras.",
    gallery: [["living-b", "Sala y terraza envolvente"], ["kitchen-b", "Comedor y cocina con isla"]],
  },
};

const floors = Array.from({ length: 11 }, (_, index) => {
  const number = index + 1;
  return { number, type: number < 8 ? "a" : "b", reserved: [3, 7, 11].includes(number) };
});
const select = document.querySelector("#floor-select");
const hotspots = document.querySelector("#hotspots");
const availability = document.querySelector("#availability");
const plan = document.querySelector("#plan");
const planPreview = document.querySelector("#plan-preview");
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
const gallery = document.querySelector("#gallery-images");
const fields = Object.fromEntries(
  ["unit", "type-name", "area", "beds", "baths", "description", "plan-caption", "gallery-title"]
    .map((id) => [id, document.getElementById(id)]),
);
let currentType;
let planAnimations = [];
let planRevision = 0;

function renderFloor(floor, animatePlan = false) {
  const type = types[floor.type];
  select.value = floor.number;
  for (const button of hotspots.children) {
    button.setAttribute("aria-pressed", Number(button.dataset.floor) === floor.number);
  }
  availability.textContent = floor.reserved ? "Reservado" : "Disponible";
  availability.dataset.reserved = floor.reserved;
  fields.unit.textContent = `Departamento ${floor.number}01`;
  fields["type-name"].textContent = `Tipo ${type.name}`;
  fields.area.textContent = `${type.area} m²`;
  fields.beds.textContent = type.beds;
  fields.baths.textContent = type.baths;
  if (currentType === floor.type) return;

  currentType = floor.type;
  fields.description.textContent = type.description;
  fields["plan-caption"].textContent = `Maqueta amueblada · Tipo ${type.name}`;
  fields["gallery-title"].textContent = `Interiores · ${type.name}`;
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
  plan.alt = `Vista isométrica del departamento ${type.name}, con ${type.beds} recámaras`;
  gallery.replaceChildren(...type.gallery.map(([file, label]) => {
    const figure = document.createElement("figure");
    const image = document.createElement("img");
    image.loading = "lazy";
    image.width = 780;
    image.height = 780;
    image.src = `assets/${file}.webp`;
    image.alt = label;
    const caption = document.createElement("figcaption");
    caption.textContent = label;
    figure.append(image, caption);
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
renderFloor(floors[5]);
