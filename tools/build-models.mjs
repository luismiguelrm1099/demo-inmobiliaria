import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { GLTFExporter } from "three/addons/exporters/GLTFExporter.js";
import { NodeIO } from "@gltf-transform/core";
import { KHRDracoMeshCompression } from "@gltf-transform/extensions";
import { draco } from "@gltf-transform/functions";
import draco3d from "draco3dgltf";
import { fileURLToPath } from "node:url";

// GLTFExporter uses FileReader to assemble its binary output.
globalThis.FileReader = class {
  readAsArrayBuffer(blob) {
    blob.arrayBuffer().then((bytes) => {
      this.result = bytes;
      this.onloadend?.();
    });
  }
};

const output = fileURLToPath(new URL("../assets/3d/", import.meta.url));
const io = new NodeIO()
  .registerExtensions([KHRDracoMeshCompression])
  .registerDependencies({
    "draco3d.encoder": await draco3d.createEncoderModule(),
    "draco3d.decoder": await draco3d.createDecoderModule(),
  });
const palette = {
  plaster: 0xe5d9c9, oak: 0xb68f63, lightOak: 0xc8a47e, stone: 0xd6c8b7,
  linen: 0xe6dcc5, olive: 0x6f7248, bronze: 0x40382d, charcoal: 0x212821,
  tile: 0xb8aa95, white: 0xf4eee4, leaf: 0x55674b, terracotta: 0x926a50,
};
const materials = Object.fromEntries(Object.entries(palette).map(([name, color]) => [
  name, new THREE.MeshStandardMaterial({ name, color, roughness: .8 }),
]));

function apartment(horizonte) {
  const group = new THREE.Group();
  const upper = new THREE.Group();
  upper.name = "UpperWalls";
  const ceiling = new THREE.Group();
  ceiling.name = "Ceiling";
  group.add(upper, ceiling);
  const left = horizonte ? -5.9 : -4.8;
  const right = horizonte ? 5.3 : 4.4;
  const front = horizonte ? 5.6 : 4.5;
  const rear = -5.2;
  const middle = -1.35;

  function mesh(geometry, material, x, y, z, parent = group) {
    const object = new THREE.Mesh(geometry, materials[material]);
    object.position.set(x, y, z);
    parent.add(object);
    return object;
  }
  function box(x, y, z, w, h, d, material, parent) {
    return mesh(new THREE.BoxGeometry(w, h, d), material, x, y, z, parent);
  }
  function round(x, y, z, radius, height, material, depth = 1) {
    const object = mesh(new THREE.CylinderGeometry(radius, radius, height, 20), material, x, y, z);
    object.scale.z = depth;
    return object;
  }
  function wall(x, z, w, d) {
    box(x, .55, z, w, 1.1, d, "plaster");
    box(x, 1.97, z, w, 1.74, d, "plaster", upper);
    box(x, .045, z, w + .025, .09, d + .025, "stone");
  }
  function windowLine(x, z, length, alongX) {
    const dimensions = (across, thickness) => alongX ? [across, thickness] : [thickness, across];
    for (const y of [.05, 2.58]) {
      const [w, d] = dimensions(length, .08);
      box(x, y, z, w, .09, d, "bronze", y > 1 ? upper : group);
    }
    for (let i = 0; i <= 5; i++) {
      const offset = length * (i / 5 - .5);
      const px = x + (alongX ? offset : 0);
      const pz = z + (alongX ? 0 : offset);
      box(px, .55, pz, .065, 1.1, .065, "bronze");
      box(px, 1.84, pz, .065, 1.48, .065, "bronze", upper);
    }
  }
  function rail(x, z, length, alongX) {
    box(x, .95, z, alongX ? length : .065, .055, alongX ? .065 : length, "bronze");
    for (let i = 0; i <= Math.ceil(length); i++) {
      const step = length * (i / Math.ceil(length) - .5);
      box(x + (alongX ? step : 0), .47, z + (alongX ? 0 : step), .04, .92, .04, "bronze");
    }
  }
  function plant(x, z, size = 1) {
    round(x, .18 * size, z, .22 * size, .36 * size, "terracotta");
    for (let i = 0; i < 5; i++) {
      const angle = i * Math.PI * .8;
      mesh(new THREE.IcosahedronGeometry(.24 * size, 1), "leaf",
        x + Math.cos(angle) * .17 * size, (.55 + i * .08) * size, z + Math.sin(angle) * .17 * size);
    }
  }
  function bed(x, z) {
    box(x, .2, z, 1.65, .34, 2.05, "oak");
    box(x, .42, z, 1.62, .22, 2.03, "linen");
    box(x, .58, z - .99, 1.75, .82, .14, "oak");
    box(x, .55, z + .34, 1.65, .06, 1.29, "olive");
    for (const side of [-1, 1]) {
      box(x + side * .42, .56, z - .57, .66, .12, .38, "white");
      box(x + side * 1.12, .23, z - .7, .42, .45, .46, "lightOak");
      round(x + side * 1.12, .61, z - .7, .13, .18, "linen");
    }
  }

  box((left + right) / 2, -.15, (rear + front) / 2, right - left, .3, front - rear, "oak");
  for (let x = left + .09, i = 0; x < right - .05; x += .18, i++) {
    box(x, -.006, (rear + front) / 2, .174, .015, front - rear, i % 5 ? "lightOak" : "oak");
  }
  box((left + right) / 2, 2.84, (rear + front) / 2, right - left, .1, front - rear, "white", ceiling);
  for (const z of [-3.8, -1.5, .9, 3.4]) {
    box(2.15, 2.784, z, .17, .03, .17, "linen", ceiling);
  }
  wall(left, (rear + front) / 2, .15, front - rear);
  wall((left + right) / 2, rear, right - left, .15);
  windowLine((left + right) / 2, front, right - left, true);
  if (horizonte) windowLine(right, (front + rear) / 2, front - rear, false);
  else wall(right, (rear + front) / 2, .15, front - rear);

  const terraceEdge = front + 1.45;
  const terraceSide = horizonte ? right + 1.38 : right;
  box((left + terraceSide) / 2, -.12, front + .725, terraceSide - left, .22, 1.45, "tile");
  rail((left + terraceSide) / 2, terraceEdge, terraceSide - left, true);
  rail(left, front + .725, 1.45, false);
  if (horizonte) {
    box(right + .69, -.12, (rear + front) / 2, 1.38, .22, front - rear, "tile");
    rail(terraceSide, (rear + terraceEdge) / 2, terraceEdge - rear, false);
    rail(right + .69, rear, 1.38, true);
    plant(right + .7, -3.8, 1.25);
    plant(right + .7, 2.25);
  } else rail(right, front + .725, 1.45, false);
  for (const x of [left + .45, right - .45]) plant(x, front + .9, 1.1);
  round(1.6, .7, front + .73, .34, .06, "oak");
  round(1.6, .36, front + .73, .065, .7, "bronze");

  const roomLength = (front - rear) / (horizonte ? 3 : 2);
  for (let index = 0; index < (horizonte ? 3 : 2); index++) {
    const start = rear + index * roomLength;
    if (index) wall((left + middle) / 2, start, middle - left, .13);
    wall(middle, start + roomLength * .3, .13, roomLength * .6);
    bed(left + 1.72, start + 1.55);
    const bathZ = start + roomLength - .55;
    box(middle + .54, .005, bathZ, 1.08, .024, 1.02, "tile");
    wall(middle + .54, bathZ - .53, 1.1, .08);
    box(middle + .22, .34, bathZ, .36, .61, .48, "white");
    round(middle + .78, .25, bathZ + .13, .17, .43, "white", 1.18);
  }

  // The same living and kitchen meshes appear in the cutaway and all camera views.
  box(2.05, .017, 2.75, 3.75, .035, 2.9, "stone");
  box(.42, .34, 2.72, .98, .44, 2.62, "linen");
  box(.03, .7, 2.72, .22, .56, 2.72, "linen");
  for (const z of [1.63, 2.44, 3.25]) {
    box(.48, .58, z, .72, .16, .77, "white");
    const pillow = box(.21, .83, z, .22, .36, .39, "olive");
    pillow.rotation.z = -.25;
  }
  box(.49, .62, 3.95, 1, .4, .21, "linen");
  if (horizonte) box(.95, .51, 1.58, 1.35, .28, .78, "white");
  round(1.94, .4, 2.69, .56, .09, "lightOak");
  round(1.94, .205, 2.69, .31, .37, "oak");
  round(1.94, .49, 2.69, .13, .095, "white");
  box(3.01, .32, 3.73, .73, .38, .7, "olive").rotation.y = -.22;
  box(3.01, .63, 4.04, .73, .51, .15, "olive").rotation.y = -.22;
  box(right - .48, .32, 2.7, .43, .52, 2.23, "oak");
  box(right - .48, .96, 2.7, .1, .77, 1.42, "charcoal");
  plant(right - .6, .85, 1.2);

  const diningZ = horizonte ? -.72 : -.84;
  round(2.19, .76, diningZ, .9, .09, "lightOak", .58);
  round(2.19, .37, diningZ, .13, .73, "oak");
  for (const x of [1.66, 2.7]) for (const side of [-1, 1]) {
    const z = diningZ + side * .78;
    box(x, .46, z, .42, .09, .43, "olive");
    box(x, .68, z + side * .18, .42, .43, .08, "olive");
    for (const dx of [-.14, .14]) for (const dz of [-.14, .14]) {
      box(x + dx, .22, z + dz, .04, .44, .04, "oak");
    }
  }
  const kitchenX = 2.35;
  box(kitchenX, .44, rear + .43, 3.55, .88, .7, "stone");
  box(kitchenX, .91, rear + .42, 3.63, .08, .78, "white");
  box(kitchenX, 1.91, rear + .28, 3.55, .66, .47, "stone");
  for (const x of [1.05, 1.9, 2.8, 3.65]) {
    box(x, .48, rear + .803, .52, .025, .032, "bronze");
    box(x, 1.68, rear + .53, .53, .025, .032, "bronze");
  }
  box(.15, 1.02, rear + .42, .76, 2.04, .71, "stone");
  box(.15, horizonte ? 1.22 : .66, rear + .792, .58, .37, .025, "charcoal");
  box(3.28, .97, rear + .39, .52, .03, .38, "charcoal");
  if (horizonte) {
    box(2.19, .45, -3.06, 2.04, .9, .86, "stone");
    box(2.19, .93, -3.06, 2.19, .08, .96, "white");
    for (const x of [1.53, 2.19, 2.85]) {
      round(x, .54, -2.29, .2, .1, "linen");
      round(x, .24, -2.29, .051, .47, "oak");
    }
  }

  group.updateMatrixWorld(true);
  for (const parent of [group, upper, ceiling]) {
    const byMaterial = new Map();
    for (const child of [...parent.children]) {
      if (!child.isMesh) continue;
      const geometry = child.geometry.clone().applyMatrix4(child.matrixWorld);
      if (!byMaterial.has(child.material)) byMaterial.set(child.material, []);
      byMaterial.get(child.material).push(geometry);
      parent.remove(child);
    }
    for (const [material, geometries] of byMaterial) {
      parent.add(new THREE.Mesh(mergeGeometries(geometries), material));
    }
  }
  return group;
}

for (const [type, isHorizonte] of [["a", false], ["b", true]]) {
  const binary = await new GLTFExporter().parseAsync(apartment(isHorizonte), { binary: true });
  const document = await io.readBinary(new Uint8Array(binary));
  await document.transform(draco({ method: "edgebreaker" }));
  await io.write(`${output}departamento-${type}.glb`, document);
}
