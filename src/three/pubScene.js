import {
  ACESFilmicToneMapping, AdditiveBlending, AmbientLight, BoxGeometry, BufferAttribute, BufferGeometry,
  CanvasTexture, CircleGeometry, Color, ConeGeometry, CylinderGeometry, DirectionalLight, DoubleSide, Fog, Group, HalfFloatType,
  InstancedMesh, LatheGeometry, MathUtils, Mesh, MeshBasicMaterial, MeshStandardMaterial, NoToneMapping, Object3D,
  PCFShadowMap, PerspectiveCamera, PlaneGeometry, PMREMGenerator, PointLight, Points, PointsMaterial,
  RepeatWrapping, Scene, SphereGeometry, SpotLight, Sprite, SpriteMaterial, SRGBColorSpace,
  TextureLoader, TorusGeometry, Vector2, WebGLRenderer, WebGLRenderTarget,
} from "three";
import { buildBottles, buildMug, createMugKit } from "./glassware";
import { buildTree } from "./newYear";

const { lerp, clamp, damp } = MathUtils;
const BRASS = 0xc99a45;
const PACE = 0.6; // speed of everything that moves in the bar; 1 is brisk, lower is calmer
const SHELVES = [1.45, 2.85, 4.25];

/* ── Small helpers ─────────────────────────────────────────────────────── */

function canvasTexture(w, h, draw) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d"), w, h);
  const tex = new CanvasTexture(c);
  tex.colorSpace = SRGBColorSpace;
  return tex;
}

const lathe = (pts, seg = 32) => new LatheGeometry(pts.map(([x, y]) => new Vector2(x, y)), seg);

// Repeatable pseudo-random numbers so the bar looks the same on every visit.
function seeded(seed) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/** Warm interior used only for reflections in glass and brass. */
function buildEnvironment(renderer) {
  const room = new Scene();
  room.background = new Color(0x1a120b);
  const panel = (color, power, w, h, x, y, z) => {
    const m = new Mesh(
      new PlaneGeometry(w, h),
      new MeshBasicMaterial({ color: new Color(color).multiplyScalar(power), side: DoubleSide })
    );
    m.position.set(x, y, z);
    m.lookAt(0, 0, 0);
    room.add(m);
  };
  panel(0xffc070, 9, 2.4, 1.6, -4, 5, 3);
  panel(0xffd9a0, 7, 1.2, 4, 5.5, 1.5, 3);
  panel(0xffffff, 3, 0.7, 5, -6, 1, 1);
  panel(0xffe6c0, 12, 0.35, 3.4, 3.2, 3, 5);
  panel(0xffe6c0, 12, 0.35, 3.4, 4.1, 3, 4.6);
  panel(0x2f6b4a, 1.2, 12, 5, 0, 1, -7);
  panel(0x6b3a18, 1, 12, 12, 0, -4, 0);
  const pmrem = new PMREMGenerator(renderer);
  const env = pmrem.fromScene(room, 0, 0.1, 100, { size: 512 }).texture;
  pmrem.dispose();
  room.traverse((o) => {
    o.geometry?.dispose();
    o.material?.dispose();
  });
  return env;
}

/* ── Props ─────────────────────────────────────────────────────────────── */

function buildSign(emblem) {
  // The pub's own emblem, cut out along its brass oval and hung on chains.
  const pivot = new Group();
  const rx = 1.28;
  const ry = 0.86;
  const face = new CircleGeometry(1, 72);
  const uv = face.attributes.uv;
  const fp = face.attributes.position;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.501 + fp.getX(i) * 0.466, 0.53 + fp.getY(i) * 0.308);
  const board = new Group();
  const front = new Mesh(face, new MeshStandardMaterial({ map: emblem, roughness: 0.55, metalness: 0.15, emissive: 0xffffff, emissiveMap: emblem, emissiveIntensity: 0.22 }));
  front.scale.set(rx, ry, 1);
  front.position.z = 0.061;
  const body = new Mesh(new CylinderGeometry(1, 1, 0.12, 72), new MeshStandardMaterial({ color: 0x0c2a1c, roughness: 0.6 }));
  body.rotation.x = Math.PI / 2;
  body.scale.set(rx, 1, ry);
  const brass = new MeshStandardMaterial({ color: BRASS, metalness: 1, roughness: 0.28 });
  const rim = new Mesh(new TorusGeometry(1, 0.035, 14, 96), brass);
  rim.scale.set(rx, ry, 1.6);
  rim.position.z = 0.04;
  body.castShadow = true;
  board.add(body, front, rim);
  board.position.y = -1.95;
  pivot.add(board);
  const link = new TorusGeometry(0.055, 0.014, 8, 14);
  const links = new InstancedMesh(link, brass, 28);
  const o = new Object3D();
  for (let i = 0; i < 28; i++) {
    const side = i < 14 ? -1 : 1;
    const j = i % 14;
    o.position.set(side * 0.72, -0.08 - j * 0.088, 0);
    o.rotation.set(0, j % 2 ? Math.PI / 2 : 0, 0);
    o.scale.set(0.8, 1.15, 1);
    o.updateMatrix();
    links.setMatrixAt(i, o.matrix);
  }
  pivot.add(links);
  return pivot;
}

function buildLamp(glowTex) {
  const pivot = new Group();
  const cord = new Mesh(new CylinderGeometry(0.014, 0.014, 2, 6), new MeshStandardMaterial({ color: 0x120c08 }));
  cord.position.y = -1;
  const shade = new Mesh(
    lathe([[0.07, 0.34], [0.1, 0.3], [0.13, 0.2], [0.34, 0.1], [0.5, -0.05], [0.53, -0.1]], 40),
    new MeshStandardMaterial({ color: 0x1c5a3d, roughness: 0.22, metalness: 0.35, side: DoubleSide, emissive: 0x3a2408, emissiveIntensity: 0.5 })
  );
  const rim = new Mesh(new TorusGeometry(0.53, 0.018, 8, 48), new MeshStandardMaterial({ color: BRASS, metalness: 1, roughness: 0.3 }));
  rim.rotation.x = Math.PI / 2;
  rim.position.y = -0.1;
  const bulb = new Mesh(new SphereGeometry(0.13, 18, 14), new MeshBasicMaterial({ color: new Color(0xffd58a).multiplyScalar(2.2) }));
  bulb.position.y = -0.07;
  const cone = new Mesh(
    new ConeGeometry(1.25, 2.6, 40, 1, true),
    new MeshBasicMaterial({
      color: 0xffb95a, transparent: true, opacity: 0.075, side: DoubleSide, depthWrite: false, blending: AdditiveBlending,
      alphaMap: canvasTexture(4, 128, (g, w, h) => {
        const grad = g.createLinearGradient(0, 0, 0, h);
        grad.addColorStop(0, "#fff");
        grad.addColorStop(1, "#000");
        g.fillStyle = grad;
        g.fillRect(0, 0, w, h);
      }),
    })
  );
  cone.position.y = -1.35;
  const glow = new Sprite(new SpriteMaterial({ map: glowTex, color: 0xffb050, transparent: true, opacity: 0.6, depthWrite: false, blending: AdditiveBlending }));
  glow.scale.setScalar(2);
  glow.position.y = -0.1;
  const head = new Group();
  head.position.y = -2.3;
  head.add(shade, rim, bulb, cone, glow);
  pivot.add(cord, head);
  return { pivot, glow, cone };
}

function buildBarrel(wood) {
  const g = new Group();
  const L = 1.7;
  const radius = (t) => 0.72 + 0.2 * Math.sin(t * Math.PI);
  const staves = new Mesh(
    lathe(Array.from({ length: 17 }, (_, i) => [radius(i / 16), (i / 16 - 0.5) * L]), 44),
    new MeshStandardMaterial({ map: wood.barrel, color: 0xd8a878, roughness: 0.7, side: DoubleSide })
  );
  const head = new Mesh(new CircleGeometry(0.7, 40), new MeshStandardMaterial({ map: wood.head, color: 0xe2b27e, roughness: 0.7 }));
  head.rotation.x = -Math.PI / 2;
  head.position.y = L / 2 - 0.07;
  g.add(staves, head);
  const hoopMat = new MeshStandardMaterial({ color: 0x9c6a3a, metalness: 0.95, roughness: 0.38 });
  for (const t of [0.0, 0.14, 0.36, 0.64, 0.86, 1]) {
    const hoop = new Mesh(new CylinderGeometry(radius(t) + 0.014, radius(t) + 0.014, 0.085, 44, 1, true), hoopMat);
    hoop.position.y = (t - 0.5) * L;
    g.add(hoop);
  }
  const brass = new MeshStandardMaterial({ color: BRASS, metalness: 1, roughness: 0.28 });
  const spigot = new Mesh(new CylinderGeometry(0.05, 0.06, 0.36, 14), brass);
  spigot.position.set(0, L / 2 + 0.1, 0.42);
  const key = new Mesh(new BoxGeometry(0.22, 0.05, 0.05), brass);
  key.position.set(0, L / 2 + 0.2, 0.34);
  g.add(spigot, key);
  g.rotation.x = Math.PI / 2; // lying down, head towards the guest
  g.traverse((o) => {
    if (o.isMesh) o.castShadow = true;
  });
  const wrap = new Group();
  wrap.add(g);
  return wrap;
}

function buildTaps() {
  const g = new Group();
  const brass = new MeshStandardMaterial({ color: BRASS, metalness: 1, roughness: 0.22 });
  const column = new Mesh(lathe([[0, 0], [0.34, 0], [0.34, 0.06], [0.2, 0.12], [0.15, 0.25], [0.15, 1.25], [0.2, 1.34]], 32), brass);
  const bar = new Mesh(new CylinderGeometry(0.16, 0.16, 1.9, 28), brass);
  bar.rotation.z = Math.PI / 2;
  bar.position.y = 1.42;
  g.add(column, bar);
  [0x14492f, 0x8c2f1e, 0x14492f].forEach((color, i) => {
    const x = (i - 1) * 0.62;
    const nozzle = new Mesh(new CylinderGeometry(0.045, 0.035, 0.34, 14), brass);
    nozzle.position.set(x, 1.24, 0.27);
    const neck = new Mesh(new CylinderGeometry(0.05, 0.05, 0.3, 14), brass);
    neck.rotation.x = Math.PI / 2;
    neck.position.set(x, 1.4, 0.2);
    const lever = new Mesh(lathe([[0, 0], [0.035, 0], [0.04, 0.12], [0.075, 0.3], [0.085, 0.5], [0.05, 0.62], [0, 0.64]], 20), new MeshStandardMaterial({ color, roughness: 0.25 }));
    lever.position.set(x, 1.5, 0.24);
    lever.rotation.x = 0.16;
    g.add(nozzle, neck, lever);
  });
  g.traverse((o) => {
    if (o.isMesh) o.castShadow = true;
  });
  return g;
}

function buildShelves(scene, woodMat, random) {
  const plank = new BoxGeometry(17, 0.12, 0.8);
  const ledTex = canvasTexture(4, 64, (g, w, h) => {
    const grad = g.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, "#000");
    grad.addColorStop(1, "#fff");
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);
  });
  const leds = [];
  for (const y of SHELVES) {
    const shelf = new Mesh(plank, woodMat);
    shelf.position.set(0, y, -2.75);
    shelf.receiveShadow = true;
    const led = new Mesh(
      new PlaneGeometry(17, 1.1),
      new MeshBasicMaterial({ map: ledTex, color: 0xd98a34, transparent: true, opacity: 0.5, blending: AdditiveBlending, depthWrite: false })
    );
    led.rotation.z = Math.PI;
    led.position.set(0, y + 0.61, -3.1);
    leds.push(led);
    scene.add(shelf, led);
  }
  return { leds, backlight: buildBottles(scene, SHELVES.map((y) => y + 0.06), -2.68, random) };
}

/* ── Scene ─────────────────────────────────────────────────────────────── */

/**
 * Builds the pub and starts rendering it into `canvas`.
 * Throws when WebGL is unavailable; the caller keeps the CSS backdrop then.
 */
export async function createPubScene(canvas, { view, isDark, reducedMotion, isNewYear }) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: "low-power" });
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.transmissionResolutionScale = 0.5;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;

  const loader = new TextureLoader();
  let planks;
  let emblem;
  try {
    [planks, emblem] = await Promise.all([
      loader.loadAsync("/textures/wood.webp"),
      loader.loadAsync("/textures/emblem.webp"),
    ]);
  } catch (err) {
    renderer.dispose();
    throw err;
  }
  planks.colorSpace = emblem.colorSpace = SRGBColorSpace;
  emblem.anisotropy = 4;
  const wood = (rx, ry, rot = 0) => {
    const t = planks.clone();
    t.wrapS = t.wrapT = RepeatWrapping;
    t.repeat.set(rx, ry);
    t.rotation = rot;
    t.anisotropy = 4;
    t.needsUpdate = true;
    return t;
  };

  const random = seeded(42);
  const scene = new Scene();
  scene.background = new Color(0x0a1710);
  scene.fog = new Fog(0x0a1710, 9, 19);
  scene.environment = buildEnvironment(renderer);
  scene.environmentIntensity = 0.55;

  // Bottle-green wall with a faint damask, as on the pub's emblem.
  const wallTex = canvasTexture(256, 256, (g, w, h) => {
    g.fillStyle = "#1d5439";
    g.fillRect(0, 0, w, h);
    g.strokeStyle = "rgba(214,170,84,.2)";
    g.lineWidth = 2.5;
    const motif = (cx, cy) => {
      for (const s of [-1, 1]) {
        g.beginPath();
        g.moveTo(cx, cy + 52);
        g.bezierCurveTo(cx + s * 62, cy + 22, cx + s * 40, cy - 30, cx, cy - 56);
        g.moveTo(cx, cy + 30);
        g.bezierCurveTo(cx + s * 32, cy + 8, cx + s * 18, cy - 14, cx, cy - 26);
        g.stroke();
      }
    };
    for (const [x, y] of [[64, 64], [192, 192], [64, 320], [192, -64], [-64, 192], [320, 64]]) motif(x, y);
  });
  wallTex.wrapS = wallTex.wrapT = RepeatWrapping;
  wallTex.repeat.set(14, 6);
  const wall = new Mesh(new PlaneGeometry(24, 10), new MeshStandardMaterial({ map: wallTex, roughness: 0.85 }));
  wall.position.set(0, 3, -3.2);
  wall.receiveShadow = true;
  scene.add(wall);

  const shelfMat = new MeshStandardMaterial({ map: wood(4, 0.25), color: 0x9a6a48, roughness: 0.6 });
  const { leds, backlight } = buildShelves(scene, shelfMat, random);

  // Counter with a brass foot rail along the front edge.
  const top = new Mesh(new BoxGeometry(20, 0.22, 3), new MeshStandardMaterial({ map: wood(5, 1), color: 0xb98a62, roughness: 0.34, envMapIntensity: 0.8 }));
  top.position.set(0, -0.11, 0);
  top.receiveShadow = true;
  const front = new Mesh(new BoxGeometry(20, 4, 0.2), new MeshStandardMaterial({ map: wood(2, 4, Math.PI / 2), color: 0x7c5238, roughness: 0.6 }));
  front.position.set(0, -2.2, 1.25);
  const brass = new MeshStandardMaterial({ color: BRASS, metalness: 1, roughness: 0.25 });
  const edge = new Mesh(new CylinderGeometry(0.05, 0.05, 20, 16), brass);
  edge.rotation.z = Math.PI / 2;
  edge.position.set(0, -0.12, 1.53);
  scene.add(top, front, edge);

  const taps = buildTaps();
  taps.position.set(3.1, 0, -0.5);
  scene.add(taps);

  const barrelWood = { barrel: wood(1, 1.5, Math.PI / 2), head: wood(0.6, 1.1) };
  const barrel = buildBarrel(barrelWood);
  barrel.position.set(-3.7, 0.93, -0.6);
  barrel.rotation.y = 0.32;
  const barrel2 = buildBarrel(barrelWood);
  barrel2.position.set(5.9, 0.93, -0.7);
  barrel2.rotation.y = -0.3;
  scene.add(barrel, barrel2);

  const sign = buildSign(emblem);
  sign.position.set(0, 5.15, -0.9);
  scene.add(sign);

  const glowTex = canvasTexture(128, 128, (g, w) => {
    const grad = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
    grad.addColorStop(0, "rgba(255,255,255,.9)");
    grad.addColorStop(0.3, "rgba(255,255,255,.28)");
    grad.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, w, w);
  });
  const lamps = [-2.15, 2.15, 5.6, -5.6].map((x, i) => {
    const lamp = buildLamp(glowTex);
    lamp.pivot.position.set(x, 6.1, 0.1);
    lamp.phase = i * 1.7;
    scene.add(lamp.pivot);
    return lamp;
  });

  const mugKit = createMugKit(random);
  const mugs = [buildMug(mugKit, random, -1), buildMug(mugKit, random, 1)];
  const MUG_X = 0.92;
  mugs.forEach((m, i) => {
    m.group.position.set(i ? MUG_X : -MUG_X, 0, i ? 0.45 : 0.6);
    m.group.rotation.y = i ? -0.35 : 0.35;
    scene.add(m.group);
  });

  const tree = isNewYear ? buildTree(random, glowTex) : null;
  if (tree) {
    tree.group.position.set(0, 0, -0.95);
    scene.add(tree.group);
  }

  /* Lights */
  const ambient = new AmbientLight(0xffdcb0, 0.5);
  const key = new SpotLight(0xffc887, 130, 16, 0.75, 0.7, 1.7);
  key.position.set(1.4, 6, 4.2);
  key.target.position.set(0, 0.6, -0.4);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.radius = 5;
  key.shadow.bias = -0.0006;
  key.shadow.normalBias = 0.03;
  const lampLights = [-2.4, 3.4].map((x) => {
    const l = new PointLight(0xffa850, 16, 8, 1.6);
    l.position.set(x, 3.3, 0.5);
    scene.add(l);
    return l;
  });
  const sun = new DirectionalLight(0xfff1d6, 0);
  sun.position.set(-6, 6, 7);
  scene.add(ambient, key, key.target, sun);

  /* Dust floating up in the lamp light, or a light snowfall around New Year */
  const DUST = isNewYear ? 130 : 90;
  const DUST_RISE = isNewYear ? -0.32 : 0.05;
  const dustPos = new Float32Array(DUST * 3);
  for (let i = 0; i < DUST; i++) dustPos.set([(random() - 0.5) * 11, random() * 4.6, random() * 4.5 - 1.5], i * 3);
  const dustGeo = new BufferGeometry();
  dustGeo.setAttribute("position", new BufferAttribute(dustPos, 3));
  const dust = new Points(dustGeo, new PointsMaterial({ map: glowTex, color: isNewYear ? 0xf4f8ff : 0xffcf8a, size: isNewYear ? 0.085 : 0.07, transparent: true, opacity: isNewYear ? 0.8 : 0.55, depthWrite: false, blending: AdditiveBlending }));
  scene.add(dust);

  /* Foam droplets thrown by a toast */
  const DROPS = 80;
  const dropPos = new Float32Array(DROPS * 3).fill(-99);
  const dropVel = new Float32Array(DROPS * 3);
  const dropGeo = new BufferGeometry();
  dropGeo.setAttribute("position", new BufferAttribute(dropPos, 3));
  const drops = new Points(dropGeo, new PointsMaterial({ map: glowTex, color: 0xfff0cf, size: 0.13, transparent: true, depthWrite: false }));
  drops.frustumCulled = false;
  drops.visible = false;
  scene.add(drops);

  /* ── Camera ── */
  const camera = new PerspectiveCamera(35, 1, 0.1, 40);
  const pose = { x: 0, y: 1.9, z: 11, tx: 0, ty: 1.6, tz: 0, ox: 0, oy: 0 };
  const goal = { ...pose };
  let width = 1;
  let height = 1;
  let currentView = view;

  function updateGoal() {
    const portrait = width / height < 0.85;
    const wide = window.innerWidth >= 1024; // same breakpoint as .hero in index.css
    const y = window.scrollY;
    const s = clamp(y / height, 0, 1);
    const ease = s * s * (3 - 2 * s);
    const doc = document.documentElement.scrollHeight - height;
    const travel = doc > 0 ? y / doc : 0;
    const drift = Math.sin(travel * Math.PI * 2) * 2.6;
    if (currentView === "home") {
      goal.x = lerp(0, drift, ease);
      goal.y = lerp(1.75, 2.9, ease);
      goal.z = lerp(portrait ? 9.3 : 8.6, 4.6, ease);
      goal.tx = lerp(0, drift, ease);
      goal.ty = lerp(1.72, 3, ease);
      goal.tz = lerp(0, -2.7, ease);
      goal.ox = wide ? lerp(-0.2, 0, ease) : 0;
      goal.oy = portrait ? lerp(0.155, 0, ease) : 0;
    } else if (currentView === "about") {
      Object.assign(goal, { x: -1.2 - drift * 0.4, y: 1.7, z: 5.6, tx: -3.1, ty: 1.4, tz: -0.8, ox: 0, oy: 0 });
    } else {
      Object.assign(goal, { x: 2.4 + drift, y: 2.3, z: 5.2, tx: 2.4 + drift * 0.9, ty: 2.2, tz: -2.7, ox: 0, oy: 0 });
    }
  }

  function resize() {
    // clientHeight of a 100lvh canvas stays constant while mobile browser bars slide in and out.
    width = canvas.clientWidth || window.innerWidth;
    height = canvas.clientHeight || window.innerHeight;
    renderer.setPixelRatio(pixelRatio);
    renderer.setSize(width, height, false);
    sign.scale.setScalar(width / height < 0.85 ? 0.86 : 1);
    sign.position.y = width / height < 0.85 ? 4.72 : 5.15;
    camera.fov = width / height < 0.85 ? 46 : 33;
    camera.aspect = width / height;
    updateGoal();
    wake();
  }

  /* ── Lighting mood: evening (dark theme) or daytime (light theme) ── */
  let day = isDark ? 0 : 1;
  let dayGoal = day;
  const NIGHT_BG = new Color(0x0a1710);
  const DAY_BG = new Color(0x3b5a45);
  function applyMood() {
    ambient.intensity = lerp(0.5, 1.5, day);
    sun.intensity = lerp(0, 2.3, day);
    key.intensity = lerp(130, 95, day);
    lampLights.forEach((l) => { l.intensity = lerp(16, 8, day); });
    leds.forEach((l) => { l.material.opacity = lerp(0.5, 0.22, day); });
    backlight.value = lerp(0.95, 0.75, day);
    lamps.forEach(({ glow, cone }) => {
      glow.material.opacity = lerp(0.6, 0.35, day);
      cone.material.opacity = lerp(0.075, 0.03, day);
    });
    scene.environmentIntensity = lerp(0.55, 0.85, day);
    scene.background.lerpColors(NIGHT_BG, DAY_BG, day);
    scene.fog.color.copy(scene.background);
  }

  /* ── Toast animation ── */
  let toast = -1;
  let splashed = false;
  let gust = 0;
  function splash() {
    drops.visible = true;
    for (let i = 0; i < DROPS; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = 0.5 + Math.random() * 1.6;
      dropPos.set([(Math.random() - 0.5) * 0.3, 2.25, 0.55], i * 3);
      dropVel.set([Math.cos(a) * v, 1.4 + Math.random() * 2.6, Math.sin(a) * v * 0.7], i * 3);
    }
  }
  function updateToast(dt) {
    if (toast < 0) return;
    toast += dt;
    const T = 1.5;
    const hit = 0.42;
    // Raise and swing in, touch at `hit`, then settle back on the counter.
    const k = toast < hit ? Math.sin((toast / hit) * Math.PI * 0.5) : clamp(1 - (toast - hit) / (T - hit), 0, 1);
    const e = k * k * (3 - 2 * k);
    mugs.forEach(({ group }, i) => {
      const side = i ? 1 : -1;
      group.position.x = side * lerp(MUG_X, 0.6, e);
      group.position.y = e * 0.62;
      group.position.z = lerp(i ? 0.45 : 0.6, 0.55, e);
      group.rotation.z = side * e * 0.17;
    });
    if (!splashed && toast >= hit) {
      splashed = true;
      gust = 1;
      splash();
    }
    if (drops.visible) {
      for (let i = 0; i < DROPS; i++) {
        dropVel[i * 3 + 1] -= 9.8 * dt;
        for (let a = 0; a < 3; a++) dropPos[i * 3 + a] += dropVel[i * 3 + a] * dt;
      }
      dropGeo.attributes.position.needsUpdate = true;
    }
    if (toast > T + 0.6) {
      toast = -1;
      drops.visible = false;
    }
  }

  /* ── Frame loop ── */
  const pointer = { x: 0, y: 0, sx: 0, sy: 0 };
  let level = reducedMotion ? 0.98 : 0;
  let time = 0;
  let frame = 0;
  let last = 0;
  let raf = 0;
  let disposed = false;
  let paused = false;
  let isCompiled = false;
  let pixelRatio = Math.min(window.devicePixelRatio || 1, window.innerWidth < 768 ? 1.75 : 1.25);
  let slow = 0;
  let fast30 = false;
  let canRefract = true;
  let refracts = true;
  let skip = false;

  function renderFrame(elapsed) {
    const dt = elapsed * PACE;
    const instant = reducedMotion;
    time += dt;
    level = instant ? 0.98 : damp(level, 0.98, 2.2, dt);
    day = instant ? dayGoal : damp(day, dayGoal, 2.5, dt);
    applyMood();

    for (const k in goal) pose[k] = instant ? goal[k] : damp(pose[k], goal[k], 2.6, dt);
    pointer.sx = damp(pointer.sx, pointer.x, 3, dt);
    pointer.sy = damp(pointer.sy, pointer.y, 3, dt);
    camera.position.set(pose.x + pointer.sx * 0.75, pose.y - pointer.sy * 0.3, pose.z);
    camera.lookAt(pose.tx, pose.ty, pose.tz);
    camera.setViewOffset(width, height, pose.ox * width, pose.oy * height, width, height);

    gust = damp(gust, 0, 0.7, dt);
    if (!instant) {
      sign.rotation.x = Math.sin(time * 1.1) * 0.02 + Math.sin(time * 4.2) * gust * 0.06;
      sign.rotation.z = Math.sin(time * 0.8) * 0.014 - pointer.sx * 0.02;
      lamps.forEach(({ pivot, phase }) => {
        pivot.rotation.z = Math.sin(time * 0.9 + phase) * (0.025 + gust * 0.05);
        pivot.rotation.x = Math.cos(time * 0.7 + phase) * 0.018;
      });
      for (let i = 0; i < DUST; i++) {
        dustPos[i * 3 + 1] += dt * DUST_RISE;
        dustPos[i * 3] += Math.sin(time * 0.4 + i) * dt * 0.04;
        if (dustPos[i * 3 + 1] > 4.8) dustPos[i * 3 + 1] = 0;
        else if (dustPos[i * 3 + 1] < 0) dustPos[i * 3 + 1] = 4.8;
      }
      dustGeo.attributes.position.needsUpdate = true;
      tree?.update(time);
    }
    mugs.forEach((m, i) => m.update(clamp(level * (i ? 1 : 1.03), 0, 1), instant ? 0 : dt));
    updateToast(dt);
    // The lamps and the sign sway slowly; only a toast needs a fresh shadow in every frame.
    frame += 1;
    if (toast >= 0 || frame % 4 === 1) renderer.shadowMap.needsUpdate = true;
    // Refraction draws the scene twice, so it is kept for the hero, where the mugs are the subject.
    const wantsRefraction = canRefract && currentView === "home" && window.scrollY < height * 0.6;
    if (wantsRefraction !== refracts) {
      refracts = wantsRefraction;
      mugs.forEach((m) => m.setRefraction(refracts));
    }
    renderer.render(scene, camera);
  }

  function tick(now) {
    raf = 0;
    if (disposed || paused) return;
    const raw = (now - last) / 1000;
    raf = requestAnimationFrame(tick);
    // Behind the menu cards (or on slow phones) half the frame rate is plenty.
    skip = !skip;
    if (skip && (fast30 || window.scrollY > height)) return;
    last = now;
    renderFrame(Math.min(raw, 0.05));

    // Lower the resolution, then the frame rate, if the device cannot keep up.
    slow = raw > (fast30 || window.scrollY > height ? 0.06 : 0.034) && raw < 0.5 ? slow + 1 : Math.max(0, slow - 0.5);
    if (slow > 30) {
      slow = 0;
      if (refracts && pixelRatio <= 1) {
        canRefract = false;
      } else if (pixelRatio > 0.8) {
        pixelRatio = Math.max(0.75, pixelRatio * 0.75);
        renderer.setPixelRatio(pixelRatio);
        renderer.setSize(width, height, false);
      } else {
        fast30 = true;
      }
    }
  }

  function wake() {
    if (disposed || paused || raf || !isCompiled) return;
    if (reducedMotion) {
      raf = requestAnimationFrame(() => {
        raf = 0;
        if (!disposed) renderFrame(0);
      });
      return;
    }
    last = performance.now();
    raf = requestAnimationFrame(tick);
  }

  const onScroll = () => {
    updateGoal();
    wake();
  };
  const onPointer = (e) => {
    if (e.pointerType === "touch" || reducedMotion) return;
    pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
    pointer.y = (e.clientY / window.innerHeight) * 2 - 1;
  };
  // Tilting the phone looks around the bar where the browser allows it without a prompt.
  const onTilt = (e) => {
    if (e.gamma == null || reducedMotion) return;
    pointer.x = clamp(e.gamma / 28, -1, 1);
    pointer.y = clamp((e.beta - 45) / 40, -1, 1);
  };
  const onVisibility = () => {
    paused = document.hidden;
    wake();
  };

  resize();
  Object.assign(pose, goal);
  if (!reducedMotion) pose.z += 2.2; // short push-in when the bar appears
  // Compile shaders off the main thread first, so the menu stays responsive meanwhile.
  // The refraction pass draws into a linear target and therefore needs its own set of programs.
  const linear = new WebGLRenderTarget(4, 4, { type: HalfFloatType });
  mugs.forEach((m) => m.setRefraction(false));
  const compiling = [renderer.compileAsync(scene, camera)];
  mugs.forEach((m) => m.setRefraction(true));
  compiling.push(renderer.compileAsync(scene, camera));
  renderer.setRenderTarget(linear);
  renderer.toneMapping = NoToneMapping;
  compiling.push(renderer.compileAsync(scene, camera));
  renderer.setRenderTarget(null);
  renderer.toneMapping = ACESFilmicToneMapping;
  await Promise.all(compiling);
  linear.dispose();
  isCompiled = true;
  resize();
  renderFrame(0);

  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", resize);
  window.addEventListener("pointermove", onPointer, { passive: true });
  window.addEventListener("deviceorientation", onTilt);
  document.addEventListener("visibilitychange", onVisibility);

  return {
    setView(next) {
      currentView = next;
      updateGoal();
      wake();
    },
    setDark(next) {
      dayGoal = next ? 0 : 1;
      wake();
    },
    cheers() {
      if (reducedMotion || toast >= 0) return;
      toast = 0;
      splashed = false;
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", onPointer);
      window.removeEventListener("deviceorientation", onTilt);
      document.removeEventListener("visibilitychange", onVisibility);
      const seen = new Set();
      scene.traverse((o) => {
        o.geometry?.dispose();
        if (o.isInstancedMesh) o.dispose();
        if (o.material && !seen.has(o.material)) {
          seen.add(o.material);
          for (const v of Object.values(o.material)) if (v?.isTexture) v.dispose();
          o.material.dispose();
        }
      });
      scene.environment.dispose();
      planks.dispose();
      renderer.dispose();
    },
  };
}
