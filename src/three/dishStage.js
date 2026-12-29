import {
  ACESFilmicToneMapping, DirectionalLight, DoubleSide, ExtrudeGeometry, Group, HemisphereLight, LatheGeometry, MathUtils,
  Mesh, MeshBasicMaterial, MeshPhysicalMaterial, PerspectiveCamera, Scene, Shape, SRGBColorSpace, TextureLoader,
  Vector2, Vector3, WebGLRenderer,
} from "three";
import { layoutIngredients } from "../dish/layout";
import { buildEnvironment } from "./environment";
import { buildIngredient, disposeIngredient } from "./ingredientModels";

const { lerp, smootherstep } = MathUtils;
const UNIT = 100; // CSS pixels per scene unit at the depth of the plate

// Seconds
const WHOLE = 1.1; // the finished dish is shown first
const FLIGHT = 1.5; // one piece on its way
const STAGGER = 0.16; // between two pieces
const READ = 2.4; // time to look, plus a little for every label
const READ_EACH = 0.6;

export const EMPTY_PLATE = 0.42; // size of the plate once the ingredients have left it

const nextFrame = () => new Promise((resolve) => requestAnimationFrame(resolve));

/** One portion of the photo, cut like a slice of cake. */
function buildPortion(angle, span, photo, crust) {
  const shape = new Shape();
  shape.moveTo(0, 0);
  shape.absarc(0, 0, 1, angle - span * 0.503, angle + span * 0.503, false);
  shape.lineTo(0, 0);
  const geo = new ExtrudeGeometry(shape, { depth: 0.09, bevelEnabled: false, curveSegments: 28 });
  const { position, uv } = geo.attributes;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (position.getX(i) + 1) / 2, (position.getY(i) + 1) / 2);
  // Turn around its own middle instead of the tip.
  const mid = new Vector2(Math.cos(angle), Math.sin(angle)).multiplyScalar(0.55);
  geo.translate(-mid.x, -mid.y, 0);
  return { mesh: new Mesh(geo, [photo, crust]), mid };
}

/**
 * The dish that comes apart into its ingredients and back again.
 *
 * @param {HTMLCanvasElement} canvas
 * @param {Object} options
 * @param {string} options.image
 * @param {string[]} options.keys ingredient keys, one per piece
 * @param {(phase: "whole" | "opening" | "apart" | "closing") => void} options.onPhase
 */
export async function createDishStage(canvas, { image, keys, onPhase }) {
  const photoMap = await new TextureLoader().setCrossOrigin("anonymous").loadAsync(image);
  photoMap.colorSpace = SRGBColorSpace;
  photoMap.anisotropy = 4;
  // Square crop from the middle, like the photo on the card.
  const aspect = photoMap.image.width / photoMap.image.height;
  photoMap.repeat.set(Math.min(1, 1 / aspect), Math.min(1, aspect));
  photoMap.offset.set((1 - photoMap.repeat.x) / 2, (1 - photoMap.repeat.y) / 2);

  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "high-performance" });
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  renderer.setClearColor(0x000000, 0);

  const scene = new Scene();
  scene.environment = buildEnvironment(renderer);
  scene.environmentIntensity = 0.6;
  scene.add(new HemisphereLight(0xfff4e0, 0x6b4426, 1.5));
  const key = new DirectionalLight(0xfff0d8, 2.6);
  key.position.set(-3, 5, 6);
  scene.add(key);

  const camera = new PerspectiveCamera(24, 1, 0.1, 60);

  const plate = new Group();
  const rim = new Mesh(
    new LatheGeometry([[0, -0.12], [0.62, -0.12], [0.72, -0.08], [1.1, 0.03], [1.13, 0.06], [1.1, 0.075], [0.98, 0.03], [0.72, -0.03], [0, -0.03]]
      .map(([x, y]) => new Vector2(x, y)), 96),
    new MeshPhysicalMaterial({ color: 0x4a2c1a, roughness: 0.32, clearcoat: 0.9, clearcoatRoughness: 0.2, side: DoubleSide })
  );
  rim.rotation.x = Math.PI / 2;
  plate.add(rim);
  scene.add(plate);

  const photo = new MeshBasicMaterial({ map: photoMap, toneMapped: false });
  const crust = new MeshPhysicalMaterial({ color: 0x8a5a30, roughness: 0.7 });
  const count = keys.length;
  const span = (Math.PI * 2) / count;
  const pieces = [];
  for (let i = 0; i < count; i++) {
    // The slots run clockwise from the top.
    const angle = Math.PI / 2 - (i + (count % 2 === 0 ? 0.5 : 0)) * span;
    const { mesh, mid } = buildPortion(angle, span, photo, crust);
    const holder = new Group();
    const model = buildIngredient(keys[i]);
    model.visible = false;
    holder.add(mesh, model);
    scene.add(holder);
    pieces.push({ holder, mesh, model, mid, x: 0, y: 0 });
    await nextFrame(); // keep the page responsive while the models are made
  }

  const home = new Vector3();
  let layout = null;
  let width = 0;
  let height = 0;
  let disposed = false;
  let raf = 0;
  let last = 0;
  let clock = 0;
  let phase = "whole";
  let phaseTime = 0;
  let hasPlayed = false; // it opens by itself once; after that the guest decides
  let open = 0; // seconds into the opening, runs backwards while closing
  const full = FLIGHT + STAGGER * (count - 1);

  function setPhase(next) {
    phase = next;
    phaseTime = 0;
    onPhase(next);
  }

  function resize() {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (!w || !h || (w === width && h === height)) return;
    width = w;
    height = h;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.position.z = h / UNIT / 2 / Math.tan(MathUtils.degToRad(camera.fov / 2));
    camera.updateProjectionMatrix();
    layout = layoutIngredients(count, w, h);
    layout.slots.forEach((slot, i) => {
      pieces[i].x = (slot.x - w / 2) / UNIT;
      pieces[i].y = (h / 2 - slot.y) / UNIT;
    });
  }

  function draw() {
    const plateRadius = layout.plate / UNIT / 1.13;
    const size = layout.radius / UNIT;
    const all = smootherstep(open / full, 0, 1);
    // Once empty, the plate makes room for the ingredients.
    const plateScale = plateRadius * lerp(1, EMPTY_PLATE, all);
    const centerY = lerp(0, (height / 2 - layout.center) / UNIT, all);
    plate.scale.setScalar(plateScale);
    plate.position.set(0, centerY, -0.25 * all);
    plate.rotation.set(-0.16 * (1 - all) + Math.sin(clock * 0.8) * 0.035, Math.sin(clock * 0.6) * 0.09, 0);

    pieces.forEach((piece, i) => {
      const e = smootherstep((open - i * STAGGER) / FLIGHT, 0, 1);
      const { holder, mesh, model, mid } = piece;
      const start = plateRadius;
      // On the plate all portions sway together, as one photo.
      home.set(mid.x * start, mid.y * start, 0.02).applyEuler(plate.rotation);
      holder.position.set(
        lerp(home.x, piece.x, e),
        lerp(home.y, piece.y, e),
        home.z * (1 - e) + Math.sin(Math.PI * e) * 0.9
      );
      // The portion turns over like a card, and the ingredient is on its other side.
      const isPortion = e < 0.5;
      mesh.visible = isPortion;
      model.visible = !isPortion;
      if (isPortion) {
        mesh.rotation.set(plate.rotation.x, plate.rotation.y + e * Math.PI, 0);
        mesh.scale.setScalar(start * lerp(1, 0.55, e * 2));
      } else {
        const grow = smootherstep(e, 0.45, 1);
        model.rotation.y = (e - 1) * Math.PI * 1.5 + Math.sin(clock * 0.9 + i * 1.7) * 0.4;
        model.position.y = Math.sin(clock * 1.1 + i) * 0.018 * e;
        model.scale.setScalar(size * lerp(0.45, 1, grow));
      }
    });
    renderer.render(scene, camera);
  }

  function tick(now) {
    if (disposed) return;
    raf = requestAnimationFrame(tick);
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    if (document.hidden || !layout) return;
    clock += dt;
    phaseTime += dt;
    if (phase === "whole" && phaseTime > WHOLE && !hasPlayed) {
      hasPlayed = true;
      setPhase("opening");
    } else if (phase === "opening") {
      open = Math.min(full, open + dt);
      if (open >= full) setPhase("apart");
    } else if (phase === "apart" && phaseTime > READ + READ_EACH * count) {
      setPhase("closing");
    } else if (phase === "closing") {
      open = Math.max(0, open - dt);
      if (open <= 0) setPhase("whole");
    }
    draw();
  }

  resize();
  if (layout) {
    pieces.forEach((p) => {
      p.model.visible = true;
    });
    await renderer.compileAsync(scene, camera);
    // Upload everything now, not in the middle of the flight.
    renderer.render(scene, camera);
    draw();
  }

  const observer = new ResizeObserver(resize);
  observer.observe(canvas);

  return {
    start() {
      last = performance.now();
      raf = requestAnimationFrame(tick);
    },
    /** Takes the dish apart, or puts it back together, from wherever it is now. */
    toggle() {
      hasPlayed = true;
      setPhase(phase === "whole" || phase === "closing" ? "opening" : "closing");
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(raf);
      observer.disconnect();
      pieces.forEach(({ mesh, model }) => {
        mesh.geometry.dispose();
        disposeIngredient(model);
      });
      rim.geometry.dispose();
      rim.material.dispose();
      photo.dispose();
      crust.dispose();
      photoMap.dispose();
      scene.environment.dispose();
      renderer.dispose();
      renderer.forceContextLoss(); // phones allow only a few live contexts
    },
  };
}
