import {
  BufferAttribute, BufferGeometry, CanvasTexture, CatmullRomCurve3, Color, CylinderGeometry, Group, InstancedMesh,
  LatheGeometry, MathUtils, Mesh, MeshPhysicalMaterial, MeshStandardMaterial, Object3D, Points, PointsMaterial,
  RepeatWrapping, SRGBColorSpace, TubeGeometry, Vector2, Vector3,
} from "three";

const { lerp, smoothstep } = MathUtils;
const lathe = (pts, seg) => new LatheGeometry(pts.map(([x, y]) => new Vector2(x, y)), seg);

function paint(w, h, draw, isColor = true) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d"), w, h);
  const tex = new CanvasTexture(c);
  if (isColor) tex.colorSpace = SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/* ── Beer mugs ─────────────────────────────────────────────────────────── */

const MUG_H = 1.55;
const BEER_H = 1.18;
const FLOOR = 0.13; // thickness of the glass base

/** Height map of condensation: many tiny beads, a few larger drops that have started to run. */
function dropletTexture(random) {
  return paint(1024, 512, (g, w, h) => {
    g.fillStyle = "#000";
    g.fillRect(0, 0, w, h);
    const bead = (x, y, r, k) => {
      const grad = g.createRadialGradient(x, y, 0, x, y, r);
      grad.addColorStop(0, `rgba(255,255,255,${k})`);
      grad.addColorStop(0.65, `rgba(255,255,255,${k * 0.7})`);
      grad.addColorStop(1, "rgba(255,255,255,0)");
      g.fillStyle = grad;
      g.fillRect(x - r, y - r, r * 2, r * 2);
    };
    for (let i = 0; i < 1500; i++) bead(random() * w, random() * h, 1.5 + random() * 2.5, 0.45);
    for (let i = 0; i < 190; i++) bead(random() * w, random() * h, 4 + random() * 4.5, 0.95);
    for (let i = 0; i < 12; i++) {
      const x = random() * w;
      const y = random() * h * 0.6;
      const len = 30 + random() * 90;
      for (let k = 0; k < len; k += 2) bead(x + Math.sin(k * 0.08) * 2, y + k, 2.6, 0.3);
      bead(x, y + len, 7, 1);
    }
  }, false);
}

/** Fine closed-cell foam, used as both height and colour. */
function foamTexture(random, isColor) {
  const tex = paint(512, 512, (g, w, h) => {
    g.fillStyle = isColor ? "#fff6e2" : "#8a8a8a";
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 5200; i++) {
      const r = random() < 0.05 ? 4 + random() * 4.5 : 1 + random() * 2.2;
      const x = random() * w;
      const y = random() * h;
      g.beginPath();
      g.arc(x, y, r, 0, Math.PI * 2);
      if (isColor) {
        g.fillStyle = random() < 0.6 ? "rgba(255,253,246,.5)" : "rgba(226,190,130,.2)";
        g.fill();
      } else {
        const grad = g.createRadialGradient(x, y, 0, x, y, r);
        grad.addColorStop(0, "rgba(255,255,255,.6)");
        grad.addColorStop(0.75, "rgba(190,190,190,.35)");
        grad.addColorStop(1, "rgba(20,20,20,.5)");
        g.fillStyle = grad;
        g.fill();
      }
    }
  }, isColor);
  tex.wrapS = tex.wrapT = RepeatWrapping;
  tex.repeat.set(4, 2);
  return tex;
}

/** Shapes and materials shared by both mugs. */
export function createMugKit(random) {
  // Outer wall of a dimpled pint: heavy foot, two rows of thumbprints, plain rounded lip.
  const wall = [[0, 0.015], [0.4, 0.015], [0.47, 0], [0.525, 0.012], [0.548, 0.045], [0.55, 0.09]];
  for (let i = 0; i <= 64; i++) {
    const t = i / 64;
    wall.push([0.55 + 0.034 * Math.sin(t * Math.PI) + 0.012 * t, 0.11 + t * 1.38]);
  }
  wall.push([0.565, 1.52], [0.558, 1.543], [0.545, MUG_H], [0.532, 1.543], [0.526, 1.52], [0.524, 1.4]);
  const glassGeo = lathe(wall, 144);
  glassGeo.rotateY(Math.PI); // keep the lathe seam at the back
  const p = glassGeo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i);
    const z = p.getZ(i);
    if (y < 0.16 || y > 1.16 || Math.hypot(x, z) < 0.5) continue;
    const row = (y - 0.16) / 0.5;
    const around = (Math.atan2(z, x) / (Math.PI * 2)) * 10 + 0.5 + (Math.floor(row) % 2) * 0.5;
    const du = (around - Math.floor(around) - 0.5) * 2.08;
    const dv = (row - Math.floor(row) - 0.5) * 2.08;
    const d = Math.sqrt(du * du + dv * dv);
    const k = 1 - 0.085 * (1 - smoothstep(d, 0.25, 1));
    p.setX(i, x * k);
    p.setZ(i, z * k);
  }
  glassGeo.computeVertexNormals();

  const handleGeo = new TubeGeometry(
    new CatmullRomCurve3([
      new Vector3(0.5, 1.27, 0), new Vector3(0.68, 1.34, 0), new Vector3(0.88, 1.28, 0), new Vector3(0.98, 1.06, 0),
      new Vector3(0.96, 0.74, 0), new Vector3(0.86, 0.46, 0), new Vector3(0.7, 0.32, 0), new Vector3(0.5, 0.33, 0),
    ]), 64, 0.07, 20
  );
  handleGeo.scale(1, 1, 1.25);

  const drops = dropletTexture(random);
  const base = { color: 0xffffff, roughness: 0.02, metalness: 0, ior: 1.5, envMapIntensity: 1.5, specularIntensity: 1 };
  // `clear` refracts the scene behind it; `plain` is the cheap stand-in for slow devices and distant views.
  const clear = new MeshPhysicalMaterial({ ...base, transmission: 1, thickness: 0.16, bumpMap: drops, bumpScale: 2.2 });
  const clearHandle = new MeshPhysicalMaterial({ ...base, transmission: 1, thickness: 0.22 });
  const plain = new MeshPhysicalMaterial({ ...base, transparent: true, opacity: 0.16, bumpMap: drops, bumpScale: 2.2, depthWrite: false });

  // Lager: light has further to travel through the middle of the glass, so it is deepest there.
  const beerMat = new MeshStandardMaterial({ color: 0x3a1a02, roughness: 0.1, envMapIntensity: 0.35 });
  beerMat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec2 vWall;")
      .replace("#include <begin_vertex>", `#include <begin_vertex>\nvWall = vec2(uv.x, position.y / ${BEER_H.toFixed(2)});`);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec2 vWall;")
      .replace("#include <emissivemap_fragment>", `
        float vH = vWall.y;
        float depth = abs(dot(normal, normalize(vViewPosition)));
        vec3 thin = vec3(0.42, 0.09, 0.0);
        vec3 deep = vec3(1.0, 0.34, 0.0);
        vec3 lager = mix(thin, deep, smoothstep(0.1, 0.8, depth));
        // Lamp light gathers into a bright core, and every thumbprint acts as a small lens.
        float core = exp(-pow((normal.x - 0.22) * 2.6, 2.0));
        float row = floor((vH * 1.18) / 0.5);
        float lens = cos((vWall.x * 10.0 + row * 0.5) * 6.2832) * sin(fract(vH * 2.36) * 3.1416);
        lager += vec3(0.75, 0.42, 0.03) * core * (0.62 + 0.5 * lens);
        lager *= mix(0.38, 1.0, smoothstep(0.0, 0.8, vH));
        lager *= mix(0.5, 1.0, smoothstep(0.0, 0.22, depth));
        lager = mix(lager, vec3(1.0, 0.68, 0.26), smoothstep(0.95, 1.0, vH) * 0.7);
        totalEmissiveRadiance += lager * 0.68;`);
  };
  const beerGeo = lathe([[0, 0], [0.4, 0], [0.45, 0.025], [0.468, 0.08], [0.488, 0.5], [0.5, 0.8], [0.505, 1], [0, 1]], 64);
  beerGeo.scale(1, BEER_H, 1);

  // Foam fills the glass up to the lip, then rises in a soft uneven dome.
  const foamPts = [[0.5, -0.02], [0.508, 0.03], [0.515, 0.2], [0.526, 0.25]];
  for (let i = 0; i <= 26; i++) {
    const a = (i / 26) * Math.PI * 0.5;
    foamPts.push([Math.max(0, 0.55 * Math.cos(a) ** 0.72), 0.29 + 0.25 * Math.sin(a)]);
  }
  const foamGeo = lathe(foamPts, 96);
  const f = foamGeo.attributes.position;
  for (let i = 0; i < f.count; i++) {
    const x = f.getX(i);
    const y = f.getY(i);
    const z = f.getZ(i);
    if (y < 0.255) continue;
    const n =
      Math.sin(x * 7.3 + 1.2) * Math.cos(z * 6.1 - 0.4) * 0.55 +
      Math.sin(x * 13.7 - z * 11.2 + 2.1) * 0.27 +
      Math.sin(x * 23 + y * 19) * Math.cos(z * 21 - y * 17) * 0.14;
    const k = smoothstep(y, 0.255, 0.4);
    f.setXYZ(i, x * (1 + n * 0.035), y + n * 0.055 * k, z * (1 + n * 0.035));
  }
  foamGeo.computeVertexNormals();
  const foamMat = new MeshStandardMaterial({
    map: foamTexture(random, true), bumpMap: foamTexture(random, false), bumpScale: 5, roughness: 0.95, color: 0xefe2c8,
    emissive: 0xc98d45, emissiveIntensity: 0.08, envMapIntensity: 0.6,
  });

  return { glassGeo, handleGeo, clear, clearHandle, plain, beerMat, beerGeo, foamGeo, foamMat };
}

export function buildMug(kit, random, handleSide) {
  const group = new Group();
  const glass = new Mesh(kit.glassGeo, kit.clear);
  const handle = new Mesh(kit.handleGeo, kit.clearHandle);
  glass.renderOrder = 3;
  handle.renderOrder = 4;
  glass.castShadow = handle.castShadow = false;
  if (handleSide < 0) handle.rotation.y = Math.PI;
  const beer = new Mesh(kit.beerGeo, kit.beerMat);
  beer.position.y = FLOOR;
  beer.castShadow = true;
  const foam = new Mesh(kit.foamGeo, kit.foamMat);
  foam.rotation.y = random() * 6;
  foam.castShadow = true;

  // Most bubbles climb in thin threads from a few spots on the glass, the rest are scattered.
  const count = 170;
  const seeds = [];
  for (let i = 0; i < count; i++) {
    const thread = i % 9;
    seeds.push({
      a: i % 3 ? thread * 0.7 + (random() - 0.5) * 0.05 : random() * Math.PI * 2,
      y: random(),
      v: 0.16 + random() * 0.16,
    });
  }
  const pos = new Float32Array(count * 3);
  const bubbleGeo = new BufferGeometry();
  bubbleGeo.setAttribute("position", new BufferAttribute(pos, 3));
  // Opaque points, so the refracting glass in front of them picks them up.
  const bubbles = new Points(bubbleGeo, new PointsMaterial({ color: 0xffe3a0, size: 0.013 }));
  bubbles.frustumCulled = false;

  group.add(beer, foam, bubbles, glass, handle);
  return {
    group,
    /** Swap between refracting glass and the cheap transparent version. */
    setRefraction(on) {
      glass.material = on ? kit.clear : kit.plain;
      handle.material = on ? kit.clearHandle : kit.plain;
    },
    /** @param {number} level 0…1 how full the glass is */
    update(level, dt) {
      const h = Math.max(0.001, level);
      beer.scale.y = h;
      foam.position.y = FLOOR + BEER_H * h;
      foam.visible = level > 0.04;
      foam.scale.set(lerp(0.93, 1, level), lerp(0.55, 1, level), lerp(0.93, 1, level));
      seeds.forEach((s, i) => {
        s.y = (s.y + s.v * dt) % 1;
        const r = lerp(0.474, 0.511, s.y * h);
        pos[i * 3] = Math.cos(s.a) * r;
        pos[i * 3 + 1] = FLOOR + 0.03 + s.y * (BEER_H - 0.03) * h;
        pos[i * 3 + 2] = Math.sin(s.a) * r;
      });
      bubbleGeo.attributes.position.needsUpdate = true;
    },
  };
}

/* ── Bottles ───────────────────────────────────────────────────────────── */

/** Bottle outline with a rounded heel, a smooth shoulder and a rolled lip. */
function bottleProfile({ r, body, neck, shoulder, height }) {
  const pts = [[0, 0.012], [r * 0.7, 0.012], [r * 0.86, 0], [r * 0.96, 0.012], [r, 0.04], [r, body * 0.5], [r, body]];
  for (let i = 1; i <= 14; i++) {
    const t = i / 14;
    pts.push([lerp(r, neck * 1.12, t * t * (3 - 2 * t)), body + shoulder * t]);
  }
  pts.push([neck, height - 0.06], [neck * 1.02, height - 0.045], [neck * 1.22, height - 0.04], [neck * 1.24, height - 0.018], [neck * 1.1, height - 0.012], [neck * 1.1, height], [0, height]);
  return pts;
}

/** Printed paper label; the house name is the only name used. */
function labelTexture({ paper, ink, accent, style }) {
  return paint(512, 256, (g, w, h) => {
    g.fillStyle = paper;
    g.fillRect(0, 0, w, h);
    // The label wraps the front of the bottle; the artwork sits in its middle.
    g.strokeStyle = accent;
    g.lineWidth = 7;
    g.strokeRect(9, 9, w - 18, h - 18);
    g.lineWidth = 2;
    g.strokeRect(19, 19, w - 38, h - 38);
    g.textAlign = "center";
    g.textBaseline = "middle";
    const cx = w / 2;
    if (style === "oval") {
      g.fillStyle = accent;
      g.beginPath();
      g.ellipse(cx, h * 0.46, 150, 80, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = paper;
      g.font = "bold 62px Georgia, serif";
      g.fillText("STARO", cx, h * 0.47);
      g.fillStyle = ink;
      g.font = "bold 22px Georgia, serif";
      g.fillText("P U B", cx, h * 0.86);
    } else if (style === "band") {
      g.fillStyle = accent;
      g.fillRect(0, h * 0.34, w, h * 0.34);
      g.fillStyle = paper;
      g.font = "bold 58px Georgia, serif";
      g.fillText("STARO PUB", cx, h * 0.52);
      g.fillStyle = ink;
      g.font = "italic 26px Georgia, serif";
      g.fillText("Tbilisi", cx, h * 0.2);
      g.fillText("Gldani", cx, h * 0.83);
    } else {
      g.fillStyle = ink;
      g.font = "bold 66px Georgia, serif";
      g.fillText("SP", cx, h * 0.34);
      g.font = "bold 34px Georgia, serif";
      g.fillText("STARO PUB", cx, h * 0.63);
      g.fillStyle = accent;
      g.fillRect(cx - 90, h * 0.76, 180, 4);
    }
    // Slight wear so the paper does not look printed yesterday.
    for (let i = 0; i < 260; i++) {
      g.fillStyle = `rgba(70,45,20,${Math.random() * 0.07})`;
      g.fillRect(Math.random() * w, Math.random() * h, 2 + Math.random() * 14, 1 + Math.random() * 3);
    }
  });
}

// `absorb` is how strongly the glass swallows red, green and blue light.
const BRANDS = [
  { r: 0.125, body: 0.5, neck: 0.046, shoulder: 0.24, height: 0.98, absorb: [1.35, 2.35, 5], level: 0.8, cap: "crown", capColor: 0xb98a35, label: { paper: "#efe2bf", ink: "#2a1606", accent: "#14492f", style: "oval" } },
  { r: 0.125, body: 0.48, neck: 0.046, shoulder: 0.27, height: 0.98, absorb: [4.2, 1.35, 3.7], level: 0.8, cap: "crown", capColor: 0xb7b9b4, label: { paper: "#f1ead6", ink: "#14331f", accent: "#8c1f1a", style: "band" } },
  { r: 0.145, body: 0.62, neck: 0.05, shoulder: 0.15, height: 1.12, absorb: [4.4, 2.3, 4.6], level: 0.74, cap: "foil", capColor: 0x6d1218, label: { paper: "#f3ead2", ink: "#3b0d10", accent: "#a97a34", style: "plain" } },
  { r: 0.175, body: 0.5, neck: 0.058, shoulder: 0.15, height: 0.86, absorb: [0.45, 1.5, 4.6], level: 0.7, cap: "cork", capColor: 0x2a1a10, label: { paper: "#1d1a17", ink: "#e3c27a", accent: "#c99a45", style: "plain" } },
  { r: 0.13, body: 0.66, neck: 0.055, shoulder: 0.13, height: 1.08, absorb: [1.15, 0.85, 0.95], level: 0.78, cap: "cork", capColor: 0xc8cbd0, label: { paper: "#e9eef0", ink: "#1b3550", accent: "#2f5f86", style: "band" } },
  { r: 0.15, body: 0.5, neck: 0.052, shoulder: 0.32, height: 1.06, absorb: [2.6, 0.85, 3.6], level: 0.76, cap: "foil", capColor: 0xb98a35, label: { paper: "#f0e6cb", ink: "#21381f", accent: "#a97a34", style: "oval" } },
];

/**
 * Fills the shelves with bottles and returns the shared back-light control.
 * @param {number[]} shelfTops y of each shelf surface
 */
export function buildBottles(scene, shelfTops, z, random) {
  const backlight = { value: 1 };
  const slots = BRANDS.map(() => []);
  let previous = -1;
  for (const y of shelfTops) {
    let x = -8;
    while (x < 8) {
      let kind = Math.floor(random() * BRANDS.length);
      if (kind === previous) kind = (kind + 1) % BRANDS.length;
      previous = kind;
      const run = 3 + Math.floor(random() * 3);
      const step = BRANDS[kind].r * 2 + 0.035;
      x += BRANDS[kind].r;
      for (let k = 0; k < run && x < 8; k++) {
        slots[kind].push([x + (random() - 0.5) * 0.02, y, z + (random() - 0.5) * 0.08, (random() - 0.5) * 0.5]);
        x += step;
      }
      x += 0.1 + random() * 0.14;
    }
  }

  const o = new Object3D();
  BRANDS.forEach((b, kind) => {
    const glassMat = new MeshStandardMaterial({
      color: new Color(0x050505), roughness: 0.06, envMapIntensity: 1.9,
    });
    glassMat.onBeforeCompile = (shader) => {
      shader.uniforms.uAbsorb = { value: new Vector3(...b.absorb) };
      shader.uniforms.uLevel = { value: b.level };
      shader.uniforms.uHeight = { value: b.height };
      shader.uniforms.uBacklight = backlight;
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\nvarying float vY;")
        .replace("#include <begin_vertex>", "#include <begin_vertex>\nvY = position.y;");
      // Light from behind the shelf passes through glass and drink; thicker paths come out darker.
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", "#include <common>\nvarying float vY;\nuniform vec3 uAbsorb;\nuniform float uLevel, uHeight, uBacklight;")
        .replace("#include <emissivemap_fragment>", `
          float facing = abs(dot(normal, normalize(vViewPosition)));
          float filled = 1.0 - smoothstep(uLevel - 0.004, uLevel + 0.004, vY);
          float path = mix(0.5 + 0.5 * (1.0 - facing), 0.55 + 0.75 * facing, filled);
          vec3 through = exp(-uAbsorb * path);
          float rim = mix(0.1, 1.15, smoothstep(0.1, 0.98, facing));
          float fromBelow = mix(1.0, 0.42, smoothstep(0.0, uHeight, vY));
          float heel = smoothstep(0.0, 0.07, vY);
          float meniscus = 1.0 - 0.45 * (1.0 - smoothstep(0.0, 0.012, abs(vY - uLevel)));
          totalEmissiveRadiance += through * vec3(1.0, 0.72, 0.42) * 1.35 * rim * fromBelow * mix(0.35, 1.0, heel) * meniscus * uBacklight;`);
    };
    glassMat.customProgramCacheKey = () => "bottle";

    const labelH = b.body * 0.52;
    const labelGeo = new CylinderGeometry(b.r + 0.0025, b.r + 0.0025, labelH, 28, 1, true, -1.15, 2.3);
    labelGeo.translate(0, b.body * 0.5, 0);
    const parts = [
      [lathe(bottleProfile(b), 32), glassMat],
      [labelGeo, new MeshStandardMaterial({ map: labelTexture(b.label), roughness: 0.78 })],
    ];
    const capMat = new MeshStandardMaterial({ color: b.capColor, metalness: b.cap === "cork" ? 0.3 : 0.85, roughness: 0.36 });
    const n = b.neck;
    const H = b.height;
    if (b.cap === "crown") {
      // Crown cap with its crimped skirt.
      const cap = lathe([[n * 1.42, H - 0.03], [n * 1.36, H + 0.002], [n * 1.15, H + 0.014], [0, H + 0.016]], 42);
      const c = cap.attributes.position;
      for (let i = 0; i < c.count; i++) {
        if (c.getY(i) > H - 0.02) continue;
        const k = 1 + 0.07 * Math.sign(Math.sin(Math.atan2(c.getZ(i), c.getX(i)) * 21));
        c.setX(i, c.getX(i) * k);
        c.setZ(i, c.getZ(i) * k);
      }
      cap.computeVertexNormals();
      parts.push([cap, capMat]);
    } else if (b.cap === "foil") {
      parts.push([lathe([[n * 1.1, H - 0.27], [n * 1.08, H - 0.07], [n * 1.32, H - 0.045], [n * 1.32, H - 0.012], [n * 1.15, H + 0.006], [0, H + 0.006]], 24), capMat]);
    } else {
      parts.push([lathe([[n * 1.3, H - 0.05], [n * 1.34, H - 0.045], [n * 1.34, H + 0.055], [n * 1.2, H + 0.066], [0, H + 0.066]], 24), capMat]);
    }

    for (const [geometry, material] of parts) {
      const mesh = new InstancedMesh(geometry, material, slots[kind].length);
      slots[kind].forEach(([x, y, zz, turn], i) => {
        o.position.set(x, y, zz);
        o.rotation.y = turn;
        o.updateMatrix();
        mesh.setMatrixAt(i, o.matrix);
      });
      mesh.frustumCulled = false;
      scene.add(mesh);
    }
  });
  return backlight;
}
