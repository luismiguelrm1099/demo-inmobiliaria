import * as THREE from "three";
import { OrbitControls } from "./vendor/three/controls/OrbitControls.js";
import { DRACOLoader } from "./vendor/three/loaders/DRACOLoader.js";
import { GLTFLoader } from "./vendor/three/loaders/GLTFLoader.js";

const views = {
  a: {
    plan: [[10, 13.3, 14.2], [0, 0, .4]],
    living: [[2.44, 1.48, -.17], [1.72, .93, 4.3]],
    kitchen: [[2.8, 1.55, 1.12], [2.14, 1.05, -4.45]],
    bedroom: [[-1.95, 1.55, 4.06], [-3.26, .95, 1.05]],
  },
  b: {
    plan: [[10.9, 15.1, 16], [.35, 0, .58]],
    living: [[2.57, 1.48, -.05], [2.02, .97, 5.18]],
    kitchen: [[2.89, 1.55, 1.08], [2.48, 1.02, -4.35]],
    bedroom: [[-2.22, 1.58, 5.22], [-4.1, 1.02, 2.72]],
  },
};

export function createViewer(stage) {
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.22;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  const canvas = renderer.domElement;
  canvas.hidden = true;
  canvas.setAttribute("role", "img");
  canvas.setAttribute("aria-label", "Modelo tridimensional del departamento");
  stage.append(canvas);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(44, 1, .035, 100);
  const controls = new OrbitControls(camera, canvas);
  controls.enablePan = false;
  controls.minDistance = 12;
  controls.maxDistance = 34;
  controls.maxPolarAngle = Math.PI * .48;
  const render = () => renderer.render(scene, camera);
  controls.addEventListener("change", render);
  const updateSize = () => {
    if (!stage.clientWidth || !stage.clientHeight) return;
    renderer.setSize(stage.clientWidth, stage.clientHeight, false);
    camera.aspect = stage.clientWidth / stage.clientHeight;
    camera.updateProjectionMatrix();
    render();
  };
  new ResizeObserver(updateSize).observe(stage);

  scene.add(new THREE.HemisphereLight(0xfff8ec, 0xa5a69c, 1.65));
  const sun = new THREE.DirectionalLight(0xffe1ba, 2.2);
  sun.position.set(3, 7.7, 4);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, { left: -10, right: 10, top: 10, bottom: -10, far: 32 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.normalBias = .024;
  scene.add(sun);
  const fill = new THREE.DirectionalLight(0xc9daf8, .65);
  fill.position.set(-4, 3, -4);
  scene.add(fill);

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(150, 150), new THREE.MeshStandardMaterial({ color: 0xb9ad9a }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -.33;
  floor.receiveShadow = true;
  scene.add(floor);

  const city = new THREE.Group();
  scene.add(city);
  const buildings = new THREE.InstancedMesh(
    new THREE.BoxGeometry(1, 1, 1),
    new THREE.MeshStandardMaterial({ roughness: .9 }),
    54,
  );
  const building = new THREE.Object3D();
  for (let i = 0; i < buildings.count; i++) {
    const angle = i * Math.PI * 2 / buildings.count;
    const radius = 26 + (i % 7) * 2.2;
    const height = 4 + (i * 19 % 25) * .29;
    building.position.set(Math.sin(angle) * radius, height / 2 - 9, Math.cos(angle) * radius);
    building.rotation.y = angle * .4;
    building.scale.set(1.2 + (i % 5) * .5, height, 1.6 + (i % 4) * .4);
    building.updateMatrix();
    buildings.setMatrixAt(i, building.matrix);
    buildings.setColorAt(i, new THREE.Color().setHSL(.61, .13, .3 + (i % 6) * .038));
  }
  city.add(buildings);

  const draco = new DRACOLoader().setDecoderPath(new URL("./vendor/three/draco/", import.meta.url).href);
  const loader = new GLTFLoader().setDRACOLoader(draco);
  const models = new Map();
  let model;
  let type;
  let view;
  let transition;
  let drag;
  const rotation = new THREE.Euler(0, 0, 0, "YXZ");

  canvas.addEventListener("pointerdown", (event) => {
    if (view === "plan" || event.button !== 0 || !event.isPrimary) return;
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY };
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener("pointermove", (event) => {
    if (drag?.id !== event.pointerId) return;
    rotation.setFromQuaternion(camera.quaternion);
    rotation.y -= (event.clientX - drag.x) * .005;
    rotation.x = THREE.MathUtils.clamp(rotation.x - (event.clientY - drag.y) * .005, -1, 1);
    camera.quaternion.setFromEuler(rotation);
    drag.x = event.clientX;
    drag.y = event.clientY;
    render();
  });
  for (const eventName of ["pointerup", "pointercancel", "lostpointercapture"]) {
    canvas.addEventListener(eventName, (event) => {
      if (drag?.id === event.pointerId) drag = undefined;
    });
  }

  return {
    async load(nextType) {
      if (!models.has(nextType)) {
        const asset = new URL(`./assets/3d/departamento-${nextType}.glb`, import.meta.url);
        models.set(nextType, loader.loadAsync(asset.href).then(({ scene: apartment }) => {
          apartment.traverse((object) => {
            if (object.isMesh) object.castShadow = object.receiveShadow = true;
          });
          apartment.getObjectByName("Ceiling").traverse((object) => {
            object.castShadow = false;
          });
          return apartment;
        }).catch((error) => {
          models.delete(nextType);
          throw error;
        }));
      }
      return models.get(nextType);
    },
    show(nextType, nextModel, nextView, motion) {
      const previousView = view;
      transition?.cancel();
      drag = undefined;
      if (model !== nextModel) {
        if (model) scene.remove(model);
        model = nextModel;
        scene.add(model);
      }
      type = nextType;
      view = nextView;
      const overview = view === "plan";
      const [position, target] = views[type][view];
      model.getObjectByName("UpperWalls").visible = !overview;
      model.getObjectByName("Ceiling").visible = !overview;
      city.visible = !overview;
      floor.visible = overview;
      scene.background = new THREE.Color(overview ? 0xc4b6a3 : 0x879bb3);
      controls.enabled = overview;
      camera.fov = overview ? 43 : 62;
      camera.position.fromArray(position);
      controls.target.fromArray(target);
      if (overview) controls.update();
      else camera.lookAt(controls.target);
      renderer.shadowMap.needsUpdate = true;
      updateSize();
      if (motion && previousView && previousView !== view) {
        transition = canvas.animate([{ opacity: .35 }, { opacity: 1 }], {
          duration: 220,
          easing: "cubic-bezier(0.23, 1, 0.32, 1)",
        });
      }
    },
  };
}
