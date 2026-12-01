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
    exterior: [[1.5, 1.53, 5.12], [1.5, 1.6, 24]],
  },
  b: {
    plan: [[11.5, 14, 13.8], [2.5, .35, .78], 43],
    living: [[4.79, 1.49, -.03], [1.94, 1.16, 5.5], 59],
    kitchen: [[.1, 1.54, 2.21], [2.55, 1.24, -4.37], 55],
    exterior: [[2.25, 1.53, 6.05], [2.25, 1.6, 24], 57],
  },
};

export function createViewer(stage) {
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.22;
  renderer.transmissionResolutionScale = .5;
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
  sun.shadow.mapSize.set(1024, 1024);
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

  let horizonPromise;
  function loadHorizon() {
    horizonPromise ??= new THREE.TextureLoader()
      .loadAsync(new URL("./assets/exterior-neutro.webp", import.meta.url).href)
      .then((texture) => {
        texture.mapping = THREE.EquirectangularReflectionMapping;
        texture.colorSpace = THREE.SRGBColorSpace;
        return texture;
      })
      .catch((error) => {
        horizonPromise = undefined;
        throw error;
      });
    return horizonPromise;
  }

  const warmFill = new THREE.PointLight(0xffd6a8, 17, 13, 2);
  warmFill.position.set(2.2, 2.45, -.33);
  scene.add(warmFill);

  const draco = new DRACOLoader().setDecoderPath(new URL("./vendor/three/draco/", import.meta.url).href);
  const loader = new GLTFLoader().setDRACOLoader(draco);
  let detailedLoader;
  function loadDetailed() {
    detailedLoader ??= import("./vendor/three/loaders/KTX2Loader.js").then(({ KTX2Loader }) => {
      const ktx = new KTX2Loader()
        .setTranscoderPath(new URL("./vendor/three/libs/basis/", import.meta.url).href)
        .setWorkerLimit(2)
        .detectSupport(renderer);
      return new GLTFLoader().setDRACOLoader(draco).setKTX2Loader(ktx);
    }).catch((error) => {
      detailedLoader = undefined;
      throw error;
    });
    return detailedLoader;
  }
  const models = new Map();
  let model;
  let type;
  let view;
  let horizon;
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
    const pitchLimit = view === "exterior" ? .42 : 1;
    rotation.x = THREE.MathUtils.clamp(rotation.x - (event.clientY - drag.y) * .005, -pitchLimit, pitchLimit);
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
        const modelLoader = nextType === "b" ? loadDetailed() : Promise.resolve(loader);
        models.set(nextType, modelLoader.then((selected) => selected.loadAsync(asset.href)).then(({ scene: apartment }) => {
          apartment.traverse((object) => {
            if (object.isMesh) object.castShadow = object.receiveShadow = true;
            if (/^(Plafón|Aro_empotrado|Difusor_empotrado|Cable_colgante|Campana_de_vidrio_opal)/.test(object.name)) {
              object.castShadow = false;
            }
          });
          apartment.getObjectByName("Ceiling")?.traverse((object) => { object.castShadow = false; });
          return apartment;
        }).catch((error) => {
          models.delete(nextType);
          throw error;
        }));
      }
      const [apartment, panorama] = await Promise.all([models.get(nextType), loadHorizon()]);
      horizon = panorama;
      return apartment;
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
      const [position, target, fov = overview ? 43 : 62] = views[type][view];
      if (type === "a") {
        model.getObjectByName("UpperWalls").visible = !overview;
        model.getObjectByName("Ceiling").visible = !overview;
      } else {
        model.traverse((object) => {
          if (/^(Plafón|Aro_empotrado|Difusor_empotrado|Cable_colgante|Campana_de_vidrio_opal)/.test(object.name)) {
            object.visible = !overview;
          }
        });
      }
      warmFill.visible = type === "b" && !overview && view !== "exterior";
      floor.visible = overview;
      scene.background = overview ? new THREE.Color(0xc4b6a3) : horizon;
      scene.backgroundIntensity = 1;
      scene.environment = type === "b" ? horizon : null;
      scene.environmentIntensity = .52;
      controls.enabled = overview;
      camera.fov = fov;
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
