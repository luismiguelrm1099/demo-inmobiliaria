import * as THREE from "three";
import { OrbitControls } from "./vendor/three/controls/OrbitControls.js";
import { DRACOLoader } from "./vendor/three/loaders/DRACOLoader.js";
import { GLTFLoader } from "./vendor/three/loaders/GLTFLoader.js";

const views = {
  a: {
    plan: [[13.4, 19.4, 14.2], [.13, .35, .58], 39],
    living: [[4.07, 1.49, -.03], [1.65, 1.16, 4.62], 59],
    kitchen: [[.09, 1.54, 1.86], [2.17, 1.24, -3.67], 55],
    bedroom: [[-2.59, 1.55, 4.14], [-4.30, .95, 3.1], 65],
    bathroom: [[-2.61, 1.55, .68], [-2.0, 1.04, 1.43], 71],
    exterior: [[1.91, 1.53, 5.09], [1.91, 1.6, 24], 57],
  },
  b: {
    plan: [[15.8, 21.5, 16.9], [.15, .35, .7], 39],
    living: [[4.79, 1.49, -.03], [1.94, 1.16, 5.5], 59],
    kitchen: [[.1, 1.54, 2.21], [2.55, 1.24, -4.37], 55],
    bedroom: [[-3.05, 1.57, 4.93], [-4.85, .93, 4.21], 65],
    bathroom: [[-3.07, 1.57, 2.7], [-2.4, 1.04, 3.62], 71],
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
        models.set(nextType, loadDetailed().then((selected) => selected.loadAsync(asset.href)).then(({ scene: apartment }) => {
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
    show(nextType, nextModel, nextView, motion, cameraPreset) {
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
      const [position, target, fov = overview ? 43 : 62] = cameraPreset ?? views[type][view];
      model.traverse((object) => {
        if (/^(Plafón|Aro_empotrado|Difusor_empotrado|Cable_colgante|Campana_de_vidrio_opal)/.test(object.name)) {
          object.visible = !overview;
        }
      });
      warmFill.visible = !overview && view !== "exterior";
      floor.visible = overview;
      scene.background = overview ? new THREE.Color(0xc4b6a3) : horizon;
      scene.backgroundIntensity = 1;
      scene.environment = horizon;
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
