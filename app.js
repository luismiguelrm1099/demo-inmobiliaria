const types = {
  a: {
    name: "Mirador", area: 86, beds: 2, baths: 2,
    description: "Sala y comedor conectados con el balcón, cocina abierta y dos recámaras.",
    gallery: [["living-a", "Sala con vista a la ciudad"], ["kitchen-a", "Cocina abierta"]],
  },
  b: {
    name: "Horizonte", area: 124, beds: 3, baths: 3,
    description: "Sala y comedor en esquina, terraza envolvente y tres recámaras.",
    gallery: [["living-b", "Sala y comedor"], ["bedroom-b", "Recámara principal"]],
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
const gallery = document.querySelector("#gallery-images");
const fields = Object.fromEntries(
  ["unit", "type-name", "area", "beds", "baths", "description", "plan-caption"]
    .map((id) => [id, document.getElementById(id)]),
);
let currentType;

function renderFloor(floor) {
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
  plan.src = `assets/plan-${floor.type}.webp`;
  plan.alt = `Vista isométrica del departamento ${type.name}, con ${type.beds} recámaras`;
  gallery.replaceChildren(...type.gallery.map(([file, label]) => {
    const figure = document.createElement("figure");
    const image = document.createElement("img");
    image.loading = "lazy";
    image.width = 768;
    image.height = 512;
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
  button.addEventListener("click", () => renderFloor(floor));
  hotspots.append(button);
}
select.addEventListener("change", () => renderFloor(floors[Number(select.value) - 1]));
renderFloor(floors[5]);
