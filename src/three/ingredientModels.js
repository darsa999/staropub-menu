import {
  BufferGeometry, CanvasTexture, CapsuleGeometry, CatmullRomCurve3, Color, ConeGeometry, CylinderGeometry, DoubleSide,
  Box3, ExtrudeGeometry, Float32BufferAttribute, Group, IcosahedronGeometry, LatheGeometry, Mesh, MeshPhysicalMaterial, RepeatWrapping,
  Shape, SphereGeometry, SplineCurve, SRGBColorSpace, TorusGeometry, TubeGeometry, Vector2, Vector3,
} from "three";

/**
 * Small procedural models of the ingredients, one per key in src/dish/ingredients.js.
 * Every model comes back centred and scaled to a radius of 1.
 */

function seeded(seed) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

/* ── Surfaces ──────────────────────────────────────────────────────────── */

let grain = null;
/** Shared speckle, used as relief so that food does not look like plastic. */
function grainTexture() {
  if (grain) return grain;
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const g = c.getContext("2d");
  g.fillStyle = "#808080";
  g.fillRect(0, 0, 256, 256);
  const rnd = seeded(7);
  for (let i = 0; i < 2600; i++) {
    const r = 1 + rnd() * 5;
    g.fillStyle = rnd() < 0.5 ? "rgba(255,255,255,.12)" : "rgba(0,0,0,.14)";
    g.beginPath();
    g.ellipse(rnd() * 256, rnd() * 256, r, r * (0.4 + rnd() * 0.6), rnd() * 3, 0, 7);
    g.fill();
  }
  grain = new CanvasTexture(c);
  grain.wrapS = grain.wrapT = RepeatWrapping;
  return grain;
}

/** A disc seen from above, e.g. the cut face of a tomato. */
function faceTexture(draw) {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const g = c.getContext("2d");
  g.translate(128, 128);
  draw(g);
  const tex = new CanvasTexture(c);
  tex.colorSpace = SRGBColorSpace;
  return tex;
}

const mat = (color, { rough = 0.6, wet = 0, bump = 1.5, ...rest } = {}) =>
  new MeshPhysicalMaterial({
    color, roughness: rough, clearcoat: wet, clearcoatRoughness: 0.25,
    ...(bump ? { bumpMap: grainTexture(), bumpScale: bump } : {}),
    ...rest,
  });

const mesh = (geo, material, [x, y, z] = [0, 0, 0], [rx, ry, rz] = [0, 0, 0]) => {
  const m = new Mesh(geo, material);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  return m;
};

const group = (...items) => {
  const g = new Group();
  g.add(...items.flat());
  return g;
};

/* ── Shapes ────────────────────────────────────────────────────────────── */

const wave = (x, y, z, k) => Math.sin(x * k + 1.3) * Math.sin(y * k * 1.1 + 4.1) * Math.sin(z * k * 0.9 + 2.2);

/**
 * Pushes vertices in and out, and browns them unevenly from `color` to `dark`.
 * Vertices are moved by position, so the seams of the geometry stay closed.
 */
function organic(geo, { amount = 0.08, scale = 3, color, dark, char = 0.5, seed = 0 } = {}) {
  const p = geo.attributes.position;
  const v = new Vector3();
  const a = new Color(color);
  const b = new Color(dark ?? color);
  const c = new Color();
  const colors = [];
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const n = wave(v.x + seed, v.y + seed, v.z, scale) + 0.5 * wave(v.x, v.y + seed, v.z + seed, scale * 2.3);
    const len = v.length() || 1;
    v.multiplyScalar(1 + (n * amount) / len);
    p.setXYZ(i, v.x, v.y, v.z);
    const burn = Math.min(1, Math.max(0, char + 1.1 * wave(v.x + seed, v.y, v.z + 2, scale * 1.7)));
    c.lerpColors(a, b, burn);
    colors.push(c.r, c.g, c.b);
  }
  geo.setAttribute("color", new Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

const blob = (r, opts) => organic(new SphereGeometry(r, 40, 28), opts);
const lathe = (pts, seg = 40) => new LatheGeometry(pts.map(([x, y]) => new Vector2(x, y)), seg);
/** A lathe with a smooth outline drawn through the given points. */
const turned = (pts, seg = 44) =>
  new LatheGeometry(new SplineCurve(pts.map(([x, y]) => new Vector2(x, y))).getPoints(40).map((v) => v.setX(Math.max(0, v.x))), seg);
const tube = (pts, r, seg = 40) =>
  new TubeGeometry(new CatmullRomCurve3(pts.map((q) => new Vector3(...q))), seg, r, 18, false);
const cooked = (opts) => mat("#ffffff", { vertexColors: true, ...opts });

/** A block with soft edges. */
function chunk(w, h, d, opts) {
  const g = new IcosahedronGeometry(1, 12);
  const p = g.attributes.position;
  const soft = (n) => Math.sign(n) * Math.abs(n) ** 0.42;
  for (let i = 0; i < p.count; i++) {
    p.setXYZ(i, (soft(p.getX(i)) * w) / 2, (soft(p.getY(i)) * h) / 2, (soft(p.getZ(i)) * d) / 2);
  }
  return organic(g, opts);
}

function skewer(color, dark) {
  const steel = mat("#c9ccd0", { rough: 0.25, metalness: 1, bump: 0 });
  const parts = [mesh(new CylinderGeometry(0.035, 0.035, 3.3, 10), steel, [0, 0, 0], [0, 0, Math.PI / 2])];
  const meat = cooked({ rough: 0.42, wet: 0.45 });
  for (let i = 0; i < 4; i++) {
    parts.push(mesh(chunk(0.66, 1.05, 0.9, { color, dark, amount: 0.09, scale: 3.4, seed: i * 2.1, char: 0.35 }),
      meat, [-1.02 + i * 0.68, 0, 0], [i * 0.8, 0, 0.08 * (i % 2 ? 1 : -1)]));
  }
  return group(placed(group(parts), [0, 0, 0], [0, 0.25, 0.7]));
}

function ribs(color, dark, count = 5) {
  const meat = cooked({ rough: 0.34, wet: 0.7 });
  const bone = mat("#ead9ba", { rough: 0.55 });
  const parts = [];
  for (let i = 0; i < count; i++) {
    const x = (i - (count - 1) / 2) * 0.42;
    parts.push(mesh(chunk(0.5, 1.6 - Math.abs(x) * 0.14, 0.42, { color, dark, amount: 0.06, seed: i * 1.7, char: 0.4 }),
      meat, [x, 0, 0]));
    parts.push(mesh(tube([[x, -1.12, -0.04], [x, 0, 0.02], [x, 1.14, -0.06]], 0.105), bone));
    for (const y of [-1.12, 1.14]) parts.push(mesh(new SphereGeometry(0.125, 16, 12), bone, [x, y, -0.05]));
  }
  return group(parts);
}

function drumstick(color, dark, seed = 0) {
  const meat = organic(
    turned([[0, -1], [0.34, -0.96], [0.56, -0.72], [0.62, -0.42], [0.52, -0.05], [0.3, 0.3], [0.16, 0.5], [0, 0.54]]),
    { color, dark, amount: 0.05, seed, char: 0.35 });
  const bone = mat("#f1e4cb", { rough: 0.5 });
  return group(
    mesh(meat, cooked({ rough: 0.36, wet: 0.55 })),
    mesh(new CylinderGeometry(0.085, 0.085, 0.55, 14), bone, [0, 0.66, 0]),
    mesh(new SphereGeometry(0.13, 16, 12), bone, [-0.07, 0.95, 0]),
    mesh(new SphereGeometry(0.13, 16, 12), bone, [0.07, 0.95, 0]),
  );
}

const placed = (obj, [x, y, z], [rx, ry, rz] = [0, 0, 0], scale = 1) => {
  obj.position.set(x, y, z);
  obj.rotation.set(rx, ry, rz);
  obj.scale.setScalar(scale);
  return obj;
};

/** Whole roast bird lying on its back. */
function bird(color, dark) {
  const body = blob(1, { color, dark, amount: 0.05, scale: 2.4, char: 0.35 });
  body.scale(1.15, 0.72, 0.88);
  const skin = cooked({ rough: 0.34, wet: 0.6 });
  const wing = () => mesh(organic(new CapsuleGeometry(0.17, 0.55, 8, 18), { color, dark, amount: 0.04 }), skin);
  return group(
    mesh(body, skin),
    placed(drumstick(color, dark, 1), [0.72, 0.16, 0.58], [0.25, 0.2, -1.15], 0.72),
    placed(drumstick(color, dark, 3), [0.72, 0.16, -0.58], [-0.25, -0.2, -1.15], 0.72),
    placed(wing(), [-0.55, 0.05, 0.86], [0.3, 0, 1.2]),
    placed(wing(), [-0.55, 0.05, -0.86], [-0.3, 0, 1.2]),
  );
}

function sausages(color, dark, { count = 3, r = 0.24, bend = 0.3, len = 1.05, rough = 0.32 } = {}) {
  const skin = cooked({ rough, wet: 0.6 });
  const parts = [];
  for (let i = 0; i < count; i++) {
    const y = (i - (count - 1) / 2) * r * 2.35;
    const pts = [-1, -0.5, 0, 0.5, 1].map((k) => [k * len, y + bend * (1 - k * k), 0]);
    const seed = i * 1.9;
    parts.push(mesh(organic(tube(pts, r), { color, dark, amount: 0.025, scale: 4, seed, char: 0.3 }), skin));
    for (const [x, py] of [pts[0], pts[4]]) {
      parts.push(mesh(organic(new SphereGeometry(r, 20, 16), { color, dark, amount: 0, char: 0.45 }), skin, [x, py, 0]));
    }
  }
  return group(parts);
}

/** Overlapping round slices with a drawn face. */
function slices(face, rim, { count = 3, thick = 0.12, rough = 0.45, wet = 0.4, hole = false } = {}) {
  const tex = faceTexture(face);
  const side = mat(rim, { rough, wet });
  const top = mat("#ffffff", { map: tex, rough, wet, bump: hole ? 0 : 0.8 });
  return group(Array.from({ length: count }, (_, i) =>
    mesh(new CylinderGeometry(0.8, 0.8, thick, 48), [side, top, top],
      [(i - (count - 1) / 2) * 0.62, (i % 2) * 0.22, i * 0.17], [Math.PI / 2 - 0.12, 0, 0.1 * i])));
}

const disc = (g, r, color) => {
  g.fillStyle = color;
  g.beginPath();
  g.arc(0, 0, r, 0, 7);
  g.fill();
};

const curedFace = (base, fat, specks, seed, rim) => (g) => {
  const rnd = seeded(seed);
  disc(g, 128, rim);
  disc(g, 119, base);
  for (let i = 0; i < specks; i++) {
    const a = rnd() * 7;
    const d = Math.sqrt(rnd()) * 110;
    g.fillStyle = fat;
    g.beginPath();
    g.ellipse(Math.cos(a) * d, Math.sin(a) * d, 3 + rnd() * 7, 2 + rnd() * 4, rnd() * 3, 0, 7);
    g.fill();
  }
};

function tomato(scale = 1) {
  const g = new SphereGeometry(0.8, 48, 32);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    const lobes = 1 + 0.035 * Math.cos(Math.atan2(z, x) * 5) * Math.hypot(x, z);
    const dip = y > 0 ? 0.24 * Math.exp(-(x * x + z * z) * 9) : 0;
    p.setXYZ(i, x * lobes, y * 0.84 - dip, z * lobes);
  }
  g.computeVertexNormals();
  const green = mat("#4d7a2a", { side: DoubleSide });
  const leaves = Array.from({ length: 5 }, (_, i) => {
    const leaf = mesh(new ConeGeometry(0.07, 0.42, 6), green);
    const a = (i / 5) * Math.PI * 2;
    leaf.position.set(Math.cos(a) * 0.19, 0.62, Math.sin(a) * 0.19);
    leaf.rotation.set(Math.sin(a) * 1.35, 0, -Math.cos(a) * 1.35);
    return leaf;
  });
  const out = group(mesh(g, mat("#d3261a", { rough: 0.22, wet: 0.9, bump: 0 })), leaves,
    mesh(new CylinderGeometry(0.035, 0.05, 0.22, 8), green, [0, 0.7, 0]));
  out.scale.setScalar(scale);
  return out;
}

const tomatoFace = (g) => {
  disc(g, 128, "#c9261a");
  disc(g, 114, "#e8573f");
  for (let i = 0; i < 6; i++) {
    g.save();
    g.rotate((i / 6) * Math.PI * 2);
    g.fillStyle = "#c8331f";
    g.beginPath();
    g.ellipse(66, 0, 34, 25, 0, 0, 7);
    g.fill();
    g.fillStyle = "#f3d68e";
    for (const [x, y] of [[50, -10], [62, 12], [78, -8], [84, 8], [66, -2]]) {
      g.beginPath();
      g.ellipse(x, y, 5, 3, 0.4, 0, 7);
      g.fill();
    }
    g.restore();
  }
};

const cucumberFace = (g) => {
  disc(g, 128, "#2f6b27");
  disc(g, 119, "#cfe6a2");
  disc(g, 76, "#e2f0bd");
  g.fillStyle = "#f6f4d4";
  for (let i = 0; i < 18; i++) {
    g.save();
    g.rotate((i / 18) * Math.PI * 2);
    g.beginPath();
    g.ellipse(52, 0, 14, 4.5, 0, 0, 7);
    g.fill();
    g.restore();
  }
};

function cucumber(color = "#2f6b27", withSlices = true) {
  const body = organic(new CapsuleGeometry(0.36, 1.5, 14, 32),
    { color, dark: "#1d4717", amount: 0.025, scale: 7, char: 0.35 });
  const whole = placed(group(mesh(body, cooked({ rough: 0.35, wet: 0.5 }))), [0, 0.25, -0.2], [0, 0, 1.25]);
  return withSlices ? group(whole, placed(slices(cucumberFace, color), [0.1, -0.45, 0.35], [-0.5, 0, 0], 0.52)) : whole;
}

function pepper(color) {
  const g = new SphereGeometry(0.75, 56, 40);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    const side = Math.hypot(x, z);
    const lobe = 1 + 0.12 * Math.cos(Math.atan2(z, x) * 4) * side;
    const taper = 0.92 + 0.18 * y;
    const dip = y > 0 ? 0.35 * Math.exp(-side * side * 7) : 0.12 * Math.exp(-side * side * 7) * -1;
    p.setXYZ(i, x * lobe * taper, y * 1.18 - dip, z * lobe * taper);
  }
  g.computeVertexNormals();
  return group(mesh(g, mat(color, { rough: 0.2, wet: 1, bump: 0 })),
    mesh(tube([[0, 0.5, 0], [0.02, 0.8, 0], [0.14, 1.05, 0]], 0.07), mat("#5c8a34")));
}

function mushroom() {
  const cap = turned([[0, 0.62], [0.3, 0.58], [0.6, 0.4], [0.78, 0.1], [0.76, -0.06], [0.66, -0.1], [0.3, -0.04], [0, -0.02]], 48);
  const stem = turned([[0, -0.75], [0.26, -0.74], [0.3, -0.6], [0.22, -0.25], [0.26, 0], [0, 0.02]], 32);
  return group(
    mesh(organic(cap, { color: "#ead9bf", dark: "#c19a6b", amount: 0.02, char: 0.2 }), cooked({ rough: 0.6 })),
    mesh(stem, mat("#f3e8d3")));
}

function potatoes(color, dark) {
  const skin = cooked({ rough: 0.5, wet: 0.25 });
  return group([[-0.5, -0.1, 0.1, 0.62], [0.52, -0.18, 0, 0.55], [0.05, 0.42, -0.1, 0.5]].map(([x, y, z, r], i) => {
    const g = blob(r, { color, dark, amount: 0.07, scale: 2.6, seed: i * 2, char: 0.3 });
    g.scale(1.25, 0.9, 1);
    return mesh(g, skin, [x, y, z], [0, 0, i * 0.9]);
  }));
}

function wedges() {
  const s = new Shape();
  s.moveTo(-0.95, 0);
  s.quadraticCurveTo(0, 0.78, 0.95, 0);
  s.quadraticCurveTo(0, 0.12, -0.95, 0);
  const skin = cooked({ rough: 0.5, wet: 0.3 });
  return group([[0, 0.3, 0, 0.1], [-0.2, -0.1, 0.3, -0.5], [0.25, -0.35, 0.1, 0.6], [0.1, 0.05, -0.4, 1.5]].map(([x, y, z, a], i) => {
    const g = new ExtrudeGeometry(s, { depth: 0.24, bevelEnabled: true, bevelSize: 0.07, bevelThickness: 0.09, bevelSegments: 4, curveSegments: 20 });
    return mesh(organic(g, { color: "#e39b2f", dark: "#8d3f10", amount: 0.02, scale: 5, seed: i, char: 0.35 }), skin, [x, y, z], [0.3, 0.2 * i, a]);
  }));
}

function fries() {
  const rnd = seeded(31);
  const skin = cooked({ rough: 0.5, wet: 0.2 });
  return group(Array.from({ length: 15 }, (_, i) =>
    mesh(chunk(0.17, 1.35 + rnd() * 0.5, 0.17, { color: "#f4cb58", dark: "#c98a22", amount: 0.015, seed: i, char: 0.3 }), skin,
      [(rnd() - 0.5) * 1.1, (rnd() - 0.5) * 0.45, (rnd() - 0.5) * 0.6], [(rnd() - 0.5) * 0.5, rnd() * 3, (rnd() - 0.5) * 1.1])));
}

function bowl(content, { rim = "#e9dcc3", rough = 0.25 } = {}) {
  const cup = lathe([[0, -0.6], [0.42, -0.6], [0.46, -0.52], [0.78, -0.2], [0.96, 0.22], [1, 0.26], [0.93, 0.27], [0.86, 0.14], [0.7, -0.14], [0, -0.3]], 56);
  const fill = organic(new CylinderGeometry(0.88, 0.8, 0.16, 56, 6), { color: content, dark: content, amount: 0.012 });
  // The trace a spoon leaves.
  const swirl = tube(Array.from({ length: 22 }, (_, i) => {
    const a = i * 0.52;
    const d = 0.06 + i * 0.027;
    return [Math.cos(a) * d, 0, Math.sin(a) * d];
  }), 0.06, 90);
  swirl.scale(1, 0.7, 1);
  const sauce = mat(content, { rough: rough + 0.15, wet: 0.3, bump: 0.8 });
  return group(mesh(cup, mat(rim, { rough: 0.3, wet: 0.6, bump: 0.6, side: DoubleSide })),
    mesh(fill, sauce, [0, 0.08, 0]), mesh(swirl, sauce, [0, 0.155, 0]));
}

function leaf(length, width, curl, frill = 0) {
  const n = 16;
  const pos = [];
  const idx = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const half = width * Math.sin(Math.PI * Math.min(1, t * 0.94 + 0.05)) ** 0.75;
    for (let j = -4; j <= 4; j++) {
      const u = j / 4;
      const edge = Math.abs(u) ** 2;
      pos.push(u * half * (1 + frill * 0.12 * Math.sin(t * 34)), t * length - length / 2,
        curl * (t - 0.5) ** 2 + edge * half * 0.45 + frill * edge * 0.13 * Math.sin(t * 27 + u * 4));
    }
  }
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < 8; j++) {
      const a = i * 9 + j;
      idx.push(a, a + 1, a + 9, a + 1, a + 10, a + 9);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new Float32BufferAttribute(pos.flatMap((_, i) => (i % 3 === 0 ? [pos[i], pos[i + 1]] : [])), 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function leaves(colors, { count, length, width, frill = 0, spread = 1.5 }) {
  return group(Array.from({ length: count }, (_, i) => {
    const a = ((i / (count - 1)) - 0.5) * spread;
    const l = mesh(leaf(length, width, 0.5, frill), mat(colors[i % colors.length], { rough: 0.5, wet: 0.2, side: DoubleSide }));
    l.position.set(Math.sin(a) * length * 0.42, Math.cos(a) * length * 0.42, (i % 3) * 0.12);
    l.rotation.z = -a;
    return l;
  }));
}

function herbs() {
  const green = mat("#3f8a2c", { rough: 0.55, side: DoubleSide });
  const stem = mat("#6da044");
  const rnd = seeded(12);
  const parts = [];
  for (let s = 0; s < 6; s++) {
    const a = (s / 5 - 0.5) * 1.15;
    const tip = [Math.sin(a) * 1.35, Math.cos(a) * 1.35, (rnd() - 0.5) * 0.4];
    parts.push(mesh(tube([[0, -0.75, 0], [tip[0] * 0.4, 0.2, 0], tip], 0.03, 16), stem));
    for (let k = 0; k < 9; k++) {
      const t = 0.42 + (k / 9) * 0.6;
      const l = mesh(leaf(0.42, 0.17, 0.2, 1), green, [
        tip[0] * t + (rnd() - 0.5) * 0.34, -0.55 + (tip[1] + 0.55) * t + (rnd() - 0.5) * 0.12, tip[2] * t + (rnd() - 0.5) * 0.4,
      ], [rnd() - 0.5, rnd() * 2, (rnd() - 0.5) * 2.6 - a]);
      parts.push(l);
    }
  }
  return group(parts);
}

/** A loose handful of small things. */
function heap(count, radius, seed, make) {
  const rnd = seeded(seed);
  return group(Array.from({ length: count }, (_, i) => {
    const a = i * 2.4;
    const d = radius * Math.sqrt(i / count);
    const m = make(i, rnd);
    m.position.set(Math.cos(a) * d, (radius - d) * 0.42 + rnd() * 0.06, Math.sin(a) * d);
    m.rotation.set(rnd() * 3, rnd() * 3, rnd() * 3);
    return m;
  }));
}

function cheeseWedge(color, rind, { holes = 0 } = {}) {
  const s = new Shape();
  s.moveTo(0, 0);
  s.lineTo(1.7, 0.42);
  s.quadraticCurveTo(1.86, 0, 1.7, -0.42);
  s.lineTo(0, 0);
  const geo = new ExtrudeGeometry(s, { depth: 0.75, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 4, curveSegments: 24 });
  geo.rotateX(-Math.PI / 2);
  geo.translate(-0.95, -0.35, 0);
  const parts = [mesh(organic(geo, { color, dark: rind, amount: 0.012, scale: 3, char: 0.12 }), cooked({ rough: 0.5, wet: 0.15 }))];
  const pit = mat(rind, { rough: 0.6 });
  const spots = [[-0.1, 0.05, 0.1], [0.35, 0.22, 0.13], [0.5, -0.12, 0.09], [0.12, -0.18, 0.08], [0.68, 0.05, 0.07]];
  for (const [x, y, r] of spots.slice(0, holes)) {
    const m = mesh(new SphereGeometry(r, 18, 14), pit, [x, y, (x + 0.95) * 0.245 + 0.03]);
    m.scale.z = 0.25;
    parts.push(m);
  }
  return group(parts);
}

/** Georgian pressed cheese: a round with the weave of the basket and a slice cut out. */
function cheeseRound(color, rind) {
  const wheel = organic(new CylinderGeometry(0.98, 0.94, 0.62, 56, 8, false, 0.55, Math.PI * 2 - 0.8),
    { color, dark: rind, amount: 0.03, scale: 5, char: 0.2 });
  const cut = mat(color, { rough: 0.55, side: DoubleSide });
  const faces = [0.55, 0.55 + Math.PI * 2 - 0.8].map((a) => {
    const f = mesh(new ExtrudeGeometry(new Shape([[0, -0.31], [0.94, -0.31], [0.97, 0.31], [0, 0.31]].map((q) => new Vector2(...q))), { depth: 0.01, bevelEnabled: false }), cut);
    f.rotation.y = a - Math.PI / 2;
    return f;
  });
  const slice = organic(new CylinderGeometry(0.9, 0.88, 0.6, 24, 6, false, 0.75, 0.55), { color, dark: rind, amount: 0.02, scale: 5, char: 0.15 });
  return group(mesh(wheel, cooked({ rough: 0.55, wet: 0.15, side: DoubleSide })), faces,
    mesh(slice, cooked({ rough: 0.55, wet: 0.15, side: DoubleSide }), [0.25, -0.02, 0.3]));
}

function fish() {
  const body = organic(new SphereGeometry(1, 56, 32), { color: "#b9bfae", dark: "#6b5a3e", amount: 0.012, scale: 5, char: 0.35 });
  body.scale(1.35, 0.44, 0.2);
  const skin = cooked({ rough: 0.28, wet: 0.8, metalness: 0.15 });
  const fin = mat("#a08a66", { rough: 0.45, side: DoubleSide });
  const tail = new Shape();
  tail.moveTo(0, 0.07);
  tail.quadraticCurveTo(0.3, 0.18, 0.58, 0.5);
  tail.quadraticCurveTo(0.42, 0, 0.58, -0.5);
  tail.quadraticCurveTo(0.3, -0.18, 0, -0.07);
  const back = new Shape();
  back.moveTo(-0.3, 0);
  back.quadraticCurveTo(-0.05, 0.34, 0.32, 0.16);
  back.lineTo(0.36, 0);
  const thin = { depth: 0.03, bevelEnabled: false };
  const spots = mat("#4a3d2c", { bump: 0 });
  const rnd = seeded(5);
  return group(
    mesh(body, skin), mesh(new ExtrudeGeometry(tail, thin), fin, [1.24, 0, -0.015]),
    mesh(new ExtrudeGeometry(back, thin), fin, [0, 0.38, -0.015]),
    mesh(new ExtrudeGeometry(back, thin), fin, [0.2, -0.36, -0.015], [Math.PI, 0, 0]),
    mesh(new SphereGeometry(0.075, 18, 14), mat("#f4efe0", { rough: 0.2, bump: 0 }), [-1.02, 0.08, 0.13]),
    mesh(new SphereGeometry(0.045, 14, 12), mat("#111111", { rough: 0.1, bump: 0 }), [-1.03, 0.08, 0.185]),
    Array.from({ length: 16 }, () => {
      const x = rnd() * 1.6 - 0.65;
      const y = 0.05 + rnd() * 0.22;
      const z = 0.2 * Math.sqrt(Math.max(0, 1 - (x / 1.35) ** 2 - (y / 0.44) ** 2));
      const m = mesh(new SphereGeometry(0.035, 10, 8), spots, [x, y, z]);
      m.scale.z = 0.4;
      return m;
    }));
}

function onion() {
  const skin = organic(
    turned([[0, -0.72], [0.3, -0.7], [0.66, -0.45], [0.8, -0.05], [0.66, 0.36], [0.34, 0.6], [0.13, 0.78], [0.08, 1.05], [0, 1.08]], 56),
    { color: "#c97a34", dark: "#8f4a1c", amount: 0.015, scale: 9, char: 0.35 });
  const face = (g) => {
    disc(g, 128, "#c08ab0");
    for (let r = 118, i = 0; r > 8; r -= 14, i++) disc(g, r, i % 2 ? "#e2c3dc" : "#faf3f6");
  };
  return group(placed(group(mesh(skin, cooked({ rough: 0.3, wet: 0.5 }))), [-0.25, 0.1, -0.2]),
    placed(slices(face, "#b06f9d", { count: 2, thick: 0.16 }), [0.5, -0.4, 0.5], [-0.35, 0, 0], 0.62));
}

function carrot() {
  const root = organic(turned([[0, -1.25], [0.05, -1.2], [0.16, -0.7], [0.27, 0], [0.34, 0.55], [0.28, 0.7], [0, 0.72]], 36),
    { color: "#ee7a1c", dark: "#c4560c", amount: 0.018, scale: 11, char: 0.25 });
  return placed(group(mesh(root, cooked({ rough: 0.45, wet: 0.3 })),
    placed(leaves(["#4f9433", "#3c7a28"], { count: 5, length: 0.75, width: 0.1, frill: 1, spread: 1.2 }), [0, 0.7, 0])), [0, 0, 0], [0, 0, -0.75]);
}

function eggplant() {
  const g = turned([[0, -1], [0.32, -0.94], [0.55, -0.62], [0.55, -0.2], [0.38, 0.35], [0.28, 0.72], [0.18, 0.84], [0, 0.86]], 48);
  return placed(group(mesh(g, mat("#3a1540", { rough: 0.14, wet: 1, bump: 0 })),
    mesh(new ConeGeometry(0.32, 0.32, 5, 1, true), mat("#5b7a35", { side: DoubleSide }), [0, 0.76, 0]),
    mesh(new CylinderGeometry(0.06, 0.09, 0.34, 10), mat("#5b7a35"), [0, 1, 0])), [0, 0, 0], [0, 0, -0.8]);
}

function walnuts() {
  const shell = () => {
    const g = new SphereGeometry(0.44, 48, 32);
    const p = g.attributes.position;
    const v = new Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      const seam = 0.05 * Math.exp(-(v.x * v.x) * 260);
      const fold = 0.035 * Math.sin(v.y * 17 + Math.sin(v.z * 13) * 1.6) * Math.sin(v.z * 15);
      v.multiplyScalar(1 + (seam + fold) / 0.44);
      p.setXYZ(i, v.x, v.y * 1.08, v.z);
    }
    g.computeVertexNormals();
    return mesh(g, mat("#b98a52", { rough: 0.6 }));
  };
  return group([[-0.5, -0.1, 0], [0.45, -0.12, 0.1], [0, 0.5, -0.1], [0, -0.2, 0.55]].map((at, i) => {
    const m = shell();
    m.position.set(...at);
    m.rotation.set(i, i * 1.3, i * 0.7);
    return m;
  }));
}

function pomegranate() {
  const fruit = organic(new SphereGeometry(0.72, 48, 32), { color: "#b3202c", dark: "#7a1420", amount: 0.03, scale: 3, char: 0.3 });
  const crown = mat("#a5303a", { side: DoubleSide });
  const seeds = heap(16, 0.55, 9, () => mesh(new SphereGeometry(0.12, 16, 12), mat("#c4102c", { rough: 0.08, wet: 1, bump: 0 })));
  return group(placed(group(mesh(fruit, cooked({ rough: 0.35, wet: 0.5 })),
    mesh(new CylinderGeometry(0.22, 0.13, 0.26, 6, 1, true), crown, [0, 0.8, 0])), [-0.2, 0.2, -0.25], [0.15, 0, 0.25]),
  placed(seeds, [0.42, -0.5, 0.55]));
}

function garlic() {
  const g = turned([[0, -0.6], [0.4, -0.58], [0.72, -0.3], [0.66, 0.06], [0.34, 0.36], [0.13, 0.6], [0.1, 1], [0, 1.02]], 60);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const [x, z] = [p.getX(i), p.getZ(i)];
    const k = 1 + 0.07 * Math.abs(Math.cos(Math.atan2(z, x) * 4));
    p.setXYZ(i, x * k, p.getY(i), z * k);
  }
  g.computeVertexNormals();
  return group(mesh(g, mat("#f3ebe0", { rough: 0.45, wet: 0.2 })));
}

function eggs() {
  const shape = () => lathe(Array.from({ length: 25 }, (_, i) => {
    const a = (i / 24) * Math.PI;
    return [Math.sin(a) * 0.5 * (1 + 0.12 * Math.cos(a)), -Math.cos(a) * 0.66];
  }), 40);
  return group(mesh(shape(), mat("#e2b48a", { rough: 0.5 }), [-0.42, 0, 0], [0, 0, 0.25]),
    mesh(shape(), mat("#f1ddc4", { rough: 0.5 }), [0.45, -0.08, 0.2], [0, 0, -0.5]));
}

function lemon() {
  const g = organic(turned([[0, -0.95], [0.12, -0.88], [0.2, -0.76], [0.52, -0.46], [0.64, 0], [0.52, 0.46], [0.2, 0.76], [0.1, 0.9], [0, 0.93]], 44),
    { color: "#f6d32d", dark: "#dcae12", amount: 0.012, scale: 12, char: 0.2 });
  const face = (c) => {
    disc(c, 128, "#f2c81e");
    disc(c, 116, "#fff6d2");
    c.fillStyle = "#f8dc58";
    for (let i = 0; i < 9; i++) {
      c.beginPath();
      c.moveTo(0, 0);
      c.arc(0, 0, 106, (i / 9) * 6.283 + 0.05, ((i + 1) / 9) * 6.283 - 0.05);
      c.fill();
    }
  };
  return group(mesh(g, cooked({ rough: 0.35, wet: 0.4 }), [-0.2, 0.15, -0.2], [0, 0, 1.1]),
    placed(slices(face, "#f2c81e", { count: 2 }), [0.4, -0.4, 0.45], [-0.3, 0, 0], 0.6));
}

function dough() {
  const ball = blob(0.85, { color: "#f3e3c3", dark: "#e3cb9f", amount: 0.05, scale: 2.2, char: 0.25 });
  ball.scale(1.08, 0.72, 1.08);
  const flour = organic(new CylinderGeometry(1.25, 1.35, 0.07, 48, 2), { color: "#fffaf0", dark: "#f4ead6", amount: 0.05, scale: 5 });
  return group(mesh(ball, cooked({ rough: 0.75 })), mesh(flour, cooked({ rough: 0.95 }), [0, -0.55, 0]));
}

function oilBottle() {
  const glass = lathe([[0, -1], [0.4, -1], [0.44, -0.92], [0.44, 0.1], [0.36, 0.34], [0.15, 0.56], [0.13, 0.95], [0, 0.95]], 44);
  return group(mesh(glass, mat("#c98a12", { rough: 0.06, wet: 1, bump: 0, transparent: true, opacity: 0.86 })),
    mesh(new CylinderGeometry(0.1, 0.12, 0.26, 18), mat("#a9784a"), [0, 1.04, 0]),
    mesh(new CylinderGeometry(0.446, 0.446, 0.55, 44, 1, true), mat("#f3e6c8", { rough: 0.8 }), [0, -0.4, 0]),
    mesh(new CylinderGeometry(0.45, 0.45, 0.06, 44, 1, true), mat("#8c2b1c"), [0, -0.2, 0]));
}

const meatPieces = (color, dark, wet = 0.4) => {
  const m = cooked({ rough: 0.42, wet });
  return group([[-0.52, -0.2, 0.15], [0.48, -0.24, 0.1], [0, 0.4, -0.1], [0.05, -0.3, 0.72]].map((at, i) =>
    mesh(chunk(0.86, 0.66, 0.7, { color, dark, amount: 0.1, scale: 3.1, seed: i * 1.9, char: 0.35 }), m, at, [0.2 * i, i * 0.9, 0.15 * i])));
};

function loin() {
  const s = new Shape();
  s.moveTo(-0.7, -0.3);
  s.bezierCurveTo(-0.95, 0.4, -0.2, 0.85, 0.35, 0.62);
  s.bezierCurveTo(0.95, 0.38, 0.85, -0.45, 0.3, -0.55);
  s.bezierCurveTo(-0.05, -0.62, -0.5, -0.62, -0.7, -0.3);
  const cut = (k, depth) => {
    const g = new ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: 0.09, bevelThickness: 0.09, bevelSegments: 5, curveSegments: 30 });
    g.scale(k, k, 1);
    return g;
  };
  return group(
    mesh(cut(1, 0.22), mat("#ecc994", { rough: 0.4, wet: 0.5 }), [0.07, 0.07, -0.02]),
    mesh(organic(cut(0.94, 0.26), { color: "#b5683a", dark: "#5a2a12", amount: 0.03, scale: 4, char: 0.35 }), cooked({ rough: 0.38, wet: 0.6 }), [0, 0, -0.01]),
    // Rib bone along the edge, and the marks of the grill.
    mesh(tube([[-0.72, 0.42, 0.14], [-0.86, -0.1, 0.16], [-0.66, -0.62, 0.16], [-0.2, -1.05, 0.14]], 0.12), mat("#efe0c4")),
    [-0.36, -0.06, 0.24, 0.54].map((x) =>
      mesh(new CapsuleGeometry(0.035, 0.75 - Math.abs(x - 0.1) * 0.5, 4, 10), mat("#2e130a", { rough: 0.5 }), [x, 0.04, 0.34], [0, 0, -0.5])));
}

const giblets = () => {
  const m = cooked({ rough: 0.3, wet: 0.7 });
  return group([[-0.5, 0, 0], [0.45, -0.15, 0.1], [0, 0.45, -0.1]].map((at, i) => {
    const g = blob(0.52, { color: "#8a4128", dark: "#4a1d10", amount: 0.12, scale: 2.8, seed: i * 2.3 });
    g.scale(1.2, 0.7, 0.9);
    return mesh(g, m, at, [0, i, i * 0.6]);
  }), [[0.1, -0.35, 0.6], [-0.35, -0.42, 0.5]].map((at) =>
    mesh(organic(turned([[0, -0.4], [0.14, -0.3], [0.28, 0], [0.26, 0.2], [0.12, 0.3], [0, 0.32]]), { color: "#a5583a", dark: "#6a2c1a", amount: 0.03 }), m, at, [0.4, 0, 0.8])));
};

function caulFat() {
  const web = mat("#f6ead2", { rough: 0.35, wet: 0.6 });
  const rnd = seeded(77);
  const pts = Array.from({ length: 6 }, (_, i) => Array.from({ length: 6 }, (_, j) => {
    const x = (i - 2.5) * 0.4 + (rnd() - 0.5) * 0.2;
    const z = (j - 2.5) * 0.4 + (rnd() - 0.5) * 0.2;
    return [x, 0.5 * Math.cos(x * 1.3) * Math.cos(z * 1.3) + 0.08 * rnd(), z];
  }));
  const sheet = new SphereGeometry(1.15, 32, 12, 0, 7, 0, 1.05);
  sheet.translate(0, -0.66, 0);
  const parts = [mesh(sheet, mat("#fff3dc", { rough: 0.3, wet: 0.7, transparent: true, opacity: 0.35, side: DoubleSide, depthWrite: false }))];
  for (let i = 0; i < 6; i++) {
    for (let j = 0; j < 6; j++) {
      for (const [a, b] of [[i + 1, j], [i, j + 1]]) {
        if (a < 6 && b < 6) parts.push(mesh(tube([pts[i][j], pts[a][b]], 0.035 + rnd() * 0.04, 4), web));
      }
    }
  }
  return group(parts);
}

const beans = () => heap(34, 0.95, 21, (i) => {
  const g = new CapsuleGeometry(0.12, 0.17, 8, 16);
  const p = g.attributes.position;
  for (let k = 0; k < p.count; k++) p.setX(k, p.getX(k) + p.getY(k) ** 2 * 1.1);
  g.computeVertexNormals();
  return mesh(g, mat(["#7a1f1c", "#8f2a22", "#64181a"][i % 3], { rough: 0.2, wet: 0.8, bump: 0 }));
});

const cubes = (color, dark, count, size) => heap(count, 0.95, 15, (i) =>
  mesh(chunk(size, size, size, { color, dark, amount: 0.05, scale: 6, seed: i, char: 0.35 }), cooked({ rough: 0.8 })));

const cakes = (color, dark) => group([[-0.45, -0.15, 0], [0.45, -0.1, 0.1], [0, 0.3, 0.2]].map((at, i) => {
  const g = blob(0.68, { color, dark, amount: 0.04, scale: 3, seed: i * 2, char: 0.35 });
  g.scale(1.05, 0.42, 0.85);
  return mesh(g, cooked({ rough: 0.7 }), at, [0.5, i, 0.1 * i]);
}));

const wedgeOfVegetables = () => group(
  placed(tomato(), [-0.55, -0.1, 0.35], [0, 0, 0], 0.68), placed(pepper("#e0a512"), [0.6, 0.1, 0.1], [0, 0, -0.2], 0.72),
  placed(eggplant(), [0, 0.5, -0.45], [0, 0, 0.25], 0.8), placed(mushroom(), [0.1, -0.5, 0.75], [0.2, 0, 0.1], 0.5));

const pickled = () => group(
  placed(cucumber("#6d7f2c", false), [-0.2, 0.35, -0.2], [0, 0, 1.3], 0.8), placed(cucumber("#7b8a34", false), [0.1, -0.1, 0.1], [0, 0, 1.75], 0.72),
  placed(tomato(), [-0.6, -0.5, 0.5], [0, 0, 0], 0.5),
  placed(group(mesh(turned([[0, -0.9], [0.06, -0.8], [0.2, -0.2], [0.24, 0.3], [0.12, 0.5], [0, 0.52]]), mat("#b3b53a", { rough: 0.25, wet: 0.8, bump: 0 }))), [0.6, -0.4, 0.5], [0, 0, 1.1], 0.8));

const cured = (base, fat, specks, seed, rim) => () => slices(curedFace(base, fat, specks, seed, rim), rim, { count: 4, thick: 0.08 });

/* ── One builder per ingredient ────────────────────────────────────────── */

const BUILDERS = {
  knuckle: () => drumstick("#b0602c", "#5d260f"),
  porkRibs: () => ribs("#a34a22", "#4f1b0c"),
  vealRibs: () => ribs("#8f4326", "#43180d", 4),
  smokedRibs: () => ribs("#8a3318", "#3c120a"),
  ribs: () => ribs("#a34a22", "#4f1b0c"),
  porkSkewer: () => skewer("#b3683a", "#54240f"),
  chickenSkewer: () => skewer("#e2a552", "#94521a"),
  loin,
  kebab: () => sausages("#8c4a2a", "#47200f", { count: 2, r: 0.3, bend: 0, len: 1.15, rough: 0.5 }),
  kupati: () => sausages("#8a3a22", "#451409", { count: 2, r: 0.3, bend: 0.5, len: 0.95 }),
  abkhazura: () => cakes("#96512f", "#4c210f"),
  quail: () => bird("#b8702f", "#6a3010"),
  wings: () => group(placed(drumstick("#c8762a", "#74300f", 1), [-0.45, 0, 0], [0, 0, 0.5]), placed(drumstick("#c06a26", "#6d2b0d", 4), [0.45, -0.1, 0.3], [0, 0.6, -0.5])),
  giblets,
  liver: () => meatPieces("#7a3a26", "#43180f", 0.7),
  caul: caulFat,
  chicken: () => bird("#dc9a45", "#96521b"),
  youngChicken: () => bird("#dc9a45", "#96521b"),
  tabaka: () => bird("#cf8436", "#824013"),
  pork: () => meatPieces("#b87048", "#65301a"),
  veal: () => meatPieces("#9c5038", "#54221a"),
  beef: () => meatPieces("#8a3d2c", "#471a14"),
  trout: fish,
  sausage: () => sausages("#c9663c", "#8b3417"),
  ham: cured("#eba39a", "#f7d3c8", 16, 3, "#c46f55"),
  pepperoni: cured("#b8321f", "#e88a5c", 60, 4, "#7d1c10"),
  sujuk: cured("#8c2a1c", "#dba077", 46, 5, "#4d140c"),
  basturma: cured("#7a1d20", "#a8484a", 14, 6, "#8a4a1a"),
  salami: cured("#d98176", "#f6ddd0", 60, 8, "#a5503e"),
  croquettes: () => heap(6, 0.95, 18, (i) => mesh(organic(new CapsuleGeometry(0.27, 0.5, 10, 24), { color: "#dd9a3c", dark: "#a55d17", amount: 0.035, scale: 9, seed: i }), cooked({ rough: 0.8 }))),
  wedges,
  fries,
  potato: () => potatoes("#dba94f", "#9a6523"),
  onionRings: () => group([[-0.35, 0, 0, 0.62], [0.42, -0.08, 0.25, 0.55], [0.05, 0.42, 0.1, 0.48]].map(([x, y, z, r], i) =>
    mesh(organic(new TorusGeometry(r, 0.15, 20, 48), { color: "#e2a03e", dark: "#a8601a", amount: 0.035, scale: 8, seed: i }), cooked({ rough: 0.8 }), [x, y, z], [0.35 * i, 0.5 - i * 0.4, 0]))),
  onion,
  garlic,
  tomato: () => group(placed(tomato(), [-0.25, 0.15, -0.2]), placed(slices(tomatoFace, "#c9261a", { count: 2, thick: 0.16, wet: 0.8 }), [0.4, -0.42, 0.55], [-0.35, 0, 0], 0.62)),
  cucumber: () => cucumber(),
  pepper: () => group(placed(pepper("#c81f14"), [-0.45, 0, 0], [0, 0, 0.15]), placed(pepper("#4f8f22"), [0.5, -0.1, 0.35], [0, 0.5, -0.2], 0.9)),
  mushroom: () => group(placed(mushroom(), [-0.35, 0.15, 0]), placed(mushroom(), [0.55, -0.2, 0.35], [0.3, 0, -0.45], 0.75)),
  carrot,
  eggplant,
  vegetables: wedgeOfVegetables,
  pickles: pickled,
  arugula: () => leaves(["#3f8429", "#57a038"], { count: 7, length: 1.5, width: 0.2, frill: 2, spread: 1.9 }),
  lettuce: () => leaves(["#77b43c", "#94c653"], { count: 6, length: 1.7, width: 0.46, frill: 1.4, spread: 1.7 }),
  herbs,
  beans,
  walnut: walnuts,
  sesame: () => heap(90, 0.95, 40, () => {
    const g = new SphereGeometry(0.085, 10, 8);
    g.scale(0.62, 1.15, 0.4);
    return mesh(g, mat("#f1ddb0", { rough: 0.45, bump: 0 }));
  }),
  pomegranate,
  lemon,
  egg: eggs,
  sulguni: () => cheeseRound("#fbf0cf", "#e9cf8f"),
  parmesan: () => cheeseWedge("#f0d486", "#b9872f"),
  mozzarella: () => group([[-0.42, 0, 0, 0.62], [0.5, -0.15, 0.25, 0.48]].map(([x, y, z, r], i) =>
    mesh(blob(r, { color: "#fffdf4", dark: "#f3ead2", amount: 0.03, seed: i }), cooked({ rough: 0.3, wet: 0.7 }), [x, y, z]))),
  cheese: () => cheeseWedge("#f7cf5e", "#dba52f", { holes: 5 }),
  dough,
  mchadi: () => cakes("#ecc04c", "#b07a1e"),
  croutons: () => cubes("#dfaa5c", "#95581c", 13, 0.4),
  bbq: () => bowl("#5a1c0c"),
  mexicanSauce: () => bowl("#c23a12"),
  tkemali: () => bowl("#7d2a2a"),
  adjika: () => bowl("#a81f0e", { rough: 0.5 }),
  mustard: () => bowl("#d9a514"),
  mayonnaise: () => bowl("#f7efd2", { rim: "#8b5a35" }),
  shkmeruli: () => bowl("#f3e4bd", { rim: "#8b5a35" }),
  caesar: () => bowl("#efe0b2", { rim: "#8b5a35" }),
  pizzaSauce: () => bowl("#c42a14"),
  pomegranateSauce: () => bowl("#6d0f1e"),
  sauces: () => group(placed(bowl("#c23a12"), [-0.62, 0.12, -0.2], [0, 0, 0], 0.72), placed(bowl("#f7efd2", { rim: "#8b5a35" }), [0.62, 0.12, -0.2], [0, 0, 0], 0.72), placed(bowl("#5a1c0c"), [0, -0.3, 0.75], [0, 0, 0], 0.72)),
  oil: oilBottle,
  other: () => bowl("#c9964a", { rim: "#6b4526" }),
};

export const hasModel = (key) => key in BUILDERS;

// How far each kind leans towards the camera; bowls and heaps are best seen from above.
const FROM_ABOVE = new Set([
  "bbq", "mexicanSauce", "tkemali", "adjika", "mustard", "mayonnaise", "shkmeruli", "caesar", "pizzaSauce", "pomegranateSauce",
  "sauces", "other", "beans", "sesame", "croutons", "croquettes", "sulguni", "quail", "chicken", "youngChicken", "tabaka", "caul", "dough", "parmesan", "cheese",
]);

/** @returns {Group} centred on the origin, radius 1 */
export function buildIngredient(key) {
  const model = (BUILDERS[key] ?? BUILDERS.other)();
  const lean = new Group();
  lean.add(model);
  lean.rotation.x = FROM_ABOVE.has(key) ? 0.75 : 0.18;
  lean.updateMatrixWorld(true);
  const box = new Box3().setFromObject(lean, true);
  const size = box.getSize(new Vector3());
  const scale = 2 / Math.max(size.x, size.y, size.z * 0.8);
  const out = new Group();
  lean.position.copy(box.getCenter(new Vector3())).multiplyScalar(-scale);
  lean.scale.setScalar(scale);
  out.add(lean);
  return out;
}

export function disposeIngredient(model) {
  model.traverse((o) => {
    if (!o.isMesh) return;
    o.geometry.dispose();
    for (const m of [o.material].flat()) {
      m.map?.dispose();
      m.dispose();
    }
  });
}
