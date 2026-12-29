import {
  ACESFilmicToneMapping, AdditiveBlending, AmbientLight, BoxGeometry, BufferAttribute, BufferGeometry,
  CanvasTexture, CircleGeometry, Color, ConeGeometry, CylinderGeometry, DirectionalLight, DoubleSide, Fog, Group,
  InstancedMesh, LatheGeometry, MathUtils, Mesh, MeshBasicMaterial, MeshStandardMaterial, Object3D,
  PCFShadowMap, PerspectiveCamera, PlaneGeometry, PMREMGenerator, PointLight, Points, PointsMaterial,
  RepeatWrapping, Scene, SphereGeometry, SpotLight, Sprite, SpriteMaterial, SRGBColorSpace,
  TextureLoader, TorusGeometry, TubeGeometry, CatmullRomCurve3, Vector2, Vector3, WebGLRenderer,
} from "three";

const { lerp, clamp, damp } = MathUtils;
const BRASS = 0xc99a45;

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
  panel(0x2f6b4a, 1.2, 12, 5, 0, 1, -7);
  panel(0x6b3a18, 1, 12, 12, 0, -4, 0);
  const pmrem = new PMREMGenerator(renderer);
  const env = pmrem.fromScene(room, 0.03).texture;
  pmrem.dispose();
  room.traverse((o) => {
    o.geometry?.dispose();
    o.material?.dispose();
  });
  return env;
}

/* ── Props ─────────────────────────────────────────────────────────────── */

const MUG_H = 1.55;
const BEER_H = 1.2;

function buildMug(random, handleSide) {
  const mug = new Group();

  // Dimpled pint glass: two rows of thumbprints pressed into the outer wall.
  const glassGeo = lathe(
    [[0, 0], [0.5, 0], [0.56, 0.04], [0.57, 0.14], ...Array.from({ length: 25 }, (_, i) => {
      const t = i / 24;
      return [0.55 + 0.045 * Math.sin(t * Math.PI) + 0.02 * t, 0.16 + t * 1.3];
    }), [0.6, 1.5], [0.6, MUG_H], [0.55, MUG_H]],
    80
  );
  const p = glassGeo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i);
    const z = p.getZ(i);
    if (y < 0.18 || y > 1.2) continue;
    const row = (y - 0.18) / 0.51;
    const around = (Math.atan2(z, x) / (Math.PI * 2)) * 10 + (Math.floor(row) % 2) * 0.5;
    const du = (around - Math.floor(around) - 0.5) * 2;
    const dv = (row - Math.floor(row) - 0.5) * 2;
    const k = 1 - 0.13 * Math.max(0, 1 - du * du - dv * dv);
    p.setX(i, x * k);
    p.setZ(i, z * k);
  }
  glassGeo.computeVertexNormals();
  const glassMat = new MeshStandardMaterial({
    color: 0xfff4dc, roughness: 0.04, metalness: 0.35, transparent: true, opacity: 0.26,
    envMapIntensity: 1.9, depthWrite: false,
  });
  const glass = new Mesh(glassGeo, glassMat);
  glass.renderOrder = 3;

  const handle = new Mesh(
    new TubeGeometry(
      new CatmullRomCurve3([
        new Vector3(0.52, 1.3, 0), new Vector3(0.86, 1.32, 0), new Vector3(1.0, 1.05, 0),
        new Vector3(0.95, 0.6, 0), new Vector3(0.78, 0.33, 0), new Vector3(0.52, 0.32, 0),
      ]), 40, 0.075, 12
    ),
    new MeshStandardMaterial({
      color: 0xffe9c4, roughness: 0.06, metalness: 0.4, transparent: true, opacity: 0.5, envMapIntensity: 1.8,
    })
  );
  handle.renderOrder = 4;
  if (handleSide < 0) handle.rotation.y = Math.PI;

  const beerTex = canvasTexture(8, 256, (g, w, h) => {
    const grad = g.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, "#ffd25e");
    grad.addColorStop(0.35, "#f3a01f");
    grad.addColorStop(1, "#a84c06");
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);
  });
  const beerGeo = new CylinderGeometry(0.525, 0.475, BEER_H, 40, 1);
  beerGeo.translate(0, BEER_H / 2, 0);
  const beer = new Mesh(
    beerGeo,
    new MeshStandardMaterial({
      map: beerTex, emissive: 0xffffff, emissiveMap: beerTex, emissiveIntensity: 0.42, roughness: 0.12,
    })
  );
  beer.position.y = 0.1;

  // Foam: a creamy cap made of overlapping blobs that spill over the rim.
  const foam = new Group();
  const foamMat = new MeshStandardMaterial({ color: 0xfff3da, roughness: 0.95, emissive: 0x6a4a22, emissiveIntensity: 0.28 });
  const blob = new SphereGeometry(1, 18, 14);
  const addBlob = (x, y, z, sx, sy = sx) => {
    const m = new Mesh(blob, foamMat);
    m.position.set(x, y, z);
    m.scale.set(sx, sy, sx);
    foam.add(m);
  };
  addBlob(0, 0.1, 0, 0.54, 0.2);
  for (let i = 0; i < 15; i++) {
    const a = (i / 15) * Math.PI * 2 + random() * 0.3;
    const r = 0.36 + random() * 0.12;
    addBlob(Math.cos(a) * r, 0.14 + random() * 0.08, Math.sin(a) * r, 0.14 + random() * 0.09);
  }
  for (let i = 0; i < 7; i++) {
    const a = random() * Math.PI * 2;
    const r = random() * 0.25;
    addBlob(Math.cos(a) * r, 0.24 + random() * 0.07, Math.sin(a) * r, 0.17 + random() * 0.07);
  }
  for (const [a, len] of [[1.1, 0.2], [1.75, 0.33], [2.3, 0.15]]) {
    addBlob(Math.cos(a) * 0.59, 0.16 - len / 2, Math.sin(a) * 0.59, 0.075, len / 1.4);
  }

  // Bubbles climb between beer and glass.
  const count = 70;
  const pos = new Float32Array(count * 3);
  const speed = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const a = random() * Math.PI * 2;
    pos.set([Math.cos(a), random(), Math.sin(a)], i * 3);
    speed[i] = 0.12 + random() * 0.3;
  }
  const bubbleUnits = pos.slice();
  const bubbleGeo = new BufferGeometry();
  bubbleGeo.setAttribute("position", new BufferAttribute(pos, 3));
  const bubbles = new Points(
    bubbleGeo,
    new PointsMaterial({ color: 0xffe9a8, size: 0.03, transparent: true, opacity: 0.8, depthWrite: false })
  );
  bubbles.frustumCulled = false;
  bubbles.renderOrder = 2;

  beer.castShadow = true;
  glass.castShadow = true;
  mug.add(beer, foam, bubbles, glass, handle);

  return {
    group: mug,
    /** @param {number} level 0…1 how full the glass is */
    update(level, dt) {
      const h = Math.max(0.001, level);
      beer.scale.y = h;
      const top = 0.1 + BEER_H * h;
      foam.position.y = top;
      foam.visible = level > 0.04;
      foam.scale.setScalar(lerp(0.86, 1, level));
      const arr = bubbleGeo.attributes.position.array;
      for (let i = 0; i < count; i++) {
        bubbleUnits[i * 3 + 1] = (bubbleUnits[i * 3 + 1] + speed[i] * dt) % 1;
        const u = bubbleUnits[i * 3 + 1];
        const r = lerp(0.482, 0.532, u * h);
        arr[i * 3] = bubbleUnits[i * 3] * r;
        arr[i * 3 + 1] = 0.12 + u * BEER_H * h;
        arr[i * 3 + 2] = bubbleUnits[i * 3 + 2] * r;
      }
      bubbleGeo.attributes.position.needsUpdate = true;
    },
  };
}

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
  const profiles = [
    { pts: [[0, 0], [0.13, 0], [0.14, 0.04], [0.14, 0.5], [0.11, 0.62], [0.05, 0.74], [0.045, 0.95], [0.055, 0.96], [0.055, 1.0], [0, 1.0]], w: 0.36 },
    { pts: [[0, 0], [0.17, 0], [0.18, 0.05], [0.17, 0.44], [0.08, 0.56], [0.055, 0.62], [0.055, 0.82], [0.07, 0.83], [0.07, 0.9], [0, 0.9]], w: 0.44 },
    { pts: [[0, 0], [0.11, 0], [0.12, 0.03], [0.12, 0.68], [0.09, 0.78], [0.045, 0.84], [0.045, 1.08], [0, 1.08]], w: 0.31 },
  ];
  const colors = [0x1f6b3c, 0x7a3410, 0xd08a2a, 0x2c5a6a, 0xb9c7b0, 0x4b1a10];
  const slots = profiles.map(() => []);
  const leds = [];
  for (const y of [1.45, 2.85, 4.25]) {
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
    let x = -8;
    while (x < 8) {
      const kind = Math.floor(random() * 3);
      const run = 2 + Math.floor(random() * 4); // bottles stand in small groups of one label
      const color = colors[Math.floor(random() * colors.length)];
      for (let k = 0; k < run && x < 8; k++) {
        slots[kind].push([x, y + 0.06, -2.72 + (random() - 0.5) * 0.12, color]);
        x += profiles[kind].w + 0.03;
      }
      x += 0.14 + random() * 0.25;
    }
  }
  const o = new Object3D();
  const c = new Color();
  profiles.forEach(({ pts }, kind) => {
    const mesh = new InstancedMesh(
      lathe(pts, 16),
      new MeshStandardMaterial({ roughness: 0.08, metalness: 0.25, envMapIntensity: 1.3 }),
      slots[kind].length
    );
    const label = new InstancedMesh(
      new CylinderGeometry(pts[3][0] + 0.004, pts[3][0] + 0.004, 0.2, 16, 1, true),
      new MeshStandardMaterial({ color: 0xe9d7ac, roughness: 0.9 }),
      slots[kind].length
    );
    slots[kind].forEach(([x, y, z, color], i) => {
      o.position.set(x, y, z);
      o.updateMatrix();
      mesh.setMatrixAt(i, o.matrix);
      mesh.setColorAt(i, c.set(color));
      o.position.y += 0.27;
      o.updateMatrix();
      label.setMatrixAt(i, o.matrix);
    });
    mesh.frustumCulled = false;
    label.frustumCulled = false;
    scene.add(mesh, label);
  });
  return leds;
}

/* ── Scene ─────────────────────────────────────────────────────────────── */

/**
 * Builds the pub and starts rendering it into `canvas`.
 * Throws when WebGL is unavailable; the caller keeps the CSS backdrop then.
 */
export async function createPubScene(canvas, { view, isDark, reducedMotion }) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: "low-power" });
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;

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
  const leds = buildShelves(scene, shelfMat, random);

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

  const mugs = [buildMug(random, -1), buildMug(random, 1)];
  const MUG_X = 0.92;
  mugs.forEach((m, i) => {
    m.group.position.set(i ? MUG_X : -MUG_X, 0, i ? 0.45 : 0.6);
    m.group.rotation.y = i ? -0.35 : 0.35;
    scene.add(m.group);
  });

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

  /* Floating dust in the lamp light */
  const DUST = 90;
  const dustPos = new Float32Array(DUST * 3);
  for (let i = 0; i < DUST; i++) dustPos.set([(random() - 0.5) * 11, random() * 4.6, random() * 4.5 - 1.5], i * 3);
  const dustGeo = new BufferGeometry();
  dustGeo.setAttribute("position", new BufferAttribute(dustPos, 3));
  const dust = new Points(dustGeo, new PointsMaterial({ map: glowTex, color: 0xffcf8a, size: 0.07, transparent: true, opacity: 0.55, depthWrite: false, blending: AdditiveBlending }));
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
  let last = 0;
  let raf = 0;
  let disposed = false;
  let paused = false;
  let pixelRatio = Math.min(window.devicePixelRatio || 1, window.innerWidth < 768 ? 1.75 : 1.5);
  let slow = 0;
  let fast30 = false;
  let skip = false;

  function renderFrame(dt) {
    const instant = reducedMotion;
    time += dt;
    level = instant ? 0.98 : damp(level, 0.98, 1.5, dt);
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
        dustPos[i * 3 + 1] += dt * 0.05;
        dustPos[i * 3] += Math.sin(time * 0.4 + i) * dt * 0.04;
        if (dustPos[i * 3 + 1] > 4.8) dustPos[i * 3 + 1] = 0;
      }
      dustGeo.attributes.position.needsUpdate = true;
    }
    mugs.forEach((m, i) => m.update(clamp(level * (i ? 1 : 1.03), 0, 1), instant ? 0 : dt));
    updateToast(dt);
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
    slow = raw > 0.045 && raw < 0.5 ? slow + 1 : Math.max(0, slow - 0.5);
    if (slow > 30) {
      slow = 0;
      if (pixelRatio > 0.8) {
        pixelRatio = Math.max(0.75, pixelRatio * 0.75);
        renderer.setPixelRatio(pixelRatio);
        renderer.setSize(width, height, false);
      } else {
        fast30 = true;
      }
    }
  }

  function wake() {
    if (disposed || paused || raf) return;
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
