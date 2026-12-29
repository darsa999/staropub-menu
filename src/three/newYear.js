import {
  AdditiveBlending, Color, ConeGeometry, CylinderGeometry, ExtrudeGeometry, Group, InstancedMesh, Mesh,
  MeshBasicMaterial, MeshStandardMaterial, Object3D, Quaternion, Shape, SphereGeometry, Sprite, SpriteMaterial, Vector3,
} from "three";

const HEIGHT = 1.5;
const BASE = 0.3; // where the lowest branches start, above the pot
const radiusAt = (t) => 0.56 * (1 - t) ** 0.9 + 0.02;

/** A small decorated fir for the counter. `update(time)` makes its lights breathe. */
export function buildTree(random, glowTex) {
  const group = new Group();
  const o = new Object3D();
  const up = new Vector3(0, 1, 0);
  const dir = new Vector3();
  const spin = new Quaternion();

  const pot = new Mesh(new CylinderGeometry(0.2, 0.15, 0.26, 28), new MeshStandardMaterial({ color: 0x8c2f1e, roughness: 0.5 }));
  pot.position.y = 0.13;
  const trunk = new Mesh(new CylinderGeometry(0.035, 0.05, 0.3, 10), new MeshStandardMaterial({ color: 0x4a2c18, roughness: 0.9 }));
  trunk.position.y = 0.32;
  const core = new Mesh(new ConeGeometry(0.4, HEIGHT * 0.94, 20), new MeshStandardMaterial({ color: 0x0b2415, roughness: 1 }));
  core.position.y = BASE + HEIGHT * 0.47;
  group.add(pot, trunk, core);

  // Tufts of needles in tiers, pointing outwards and drooping towards the tips.
  const TUFTS = 1300;
  const needles = new InstancedMesh(new ConeGeometry(0.026, 0.24, 4, 1, true), new MeshStandardMaterial({ roughness: 0.8 }), TUFTS);
  const color = new Color();
  for (let i = 0; i < TUFTS; i++) {
    const tier = Math.floor((1 - Math.sqrt(1 - random())) * 9);
    const inTier = random();
    const t = (tier + inTier * 0.75) / 9;
    const a = random() * Math.PI * 2;
    const r = radiusAt(t) * (1.12 - inTier * 0.5);
    dir.set(Math.cos(a), 0.05 - random() * 0.5 + t * 0.7, Math.sin(a)).normalize();
    o.position.set(Math.cos(a) * r * 0.86, BASE + t * HEIGHT, Math.sin(a) * r * 0.86);
    o.quaternion.setFromUnitVectors(up, dir).multiply(spin.setFromAxisAngle(up, random() * 3));
    o.scale.setScalar(0.65 + (1 - t) * 0.5);
    o.updateMatrix();
    needles.setMatrixAt(i, o.matrix);
    needles.setColorAt(i, color.setHSL(0.36 + random() * 0.04, 0.5, 0.13 + random() * 0.13));
  }
  needles.castShadow = true;
  group.add(needles);

  // Baubles and lights wind around the tree.
  const spiral = (count, turns, size, out, material, offset = 0, detail = 14) => {
    const mesh = new InstancedMesh(new SphereGeometry(1, detail, detail - 2), material, count);
    for (let i = 0; i < count; i++) {
      const t = ((i + 0.5) / count) * 0.9;
      const a = t * Math.PI * 2 * turns + offset;
      const r = radiusAt(t) * out + 0.03;
      o.position.set(Math.cos(a) * r, BASE + 0.03 + t * HEIGHT, Math.sin(a) * r);
      o.quaternion.identity();
      o.scale.setScalar(size * (1.1 - t * 0.4));
      o.updateMatrix();
      mesh.setMatrixAt(i, o.matrix);
    }
    group.add(mesh);
  };
  spiral(17, 3.4, 0.062, 1.05, new MeshStandardMaterial({ color: 0xb3161b, metalness: 0.55, roughness: 0.2 }));
  spiral(15, 3.4, 0.055, 1.05, new MeshStandardMaterial({ color: 0xe0ab45, metalness: 0.95, roughness: 0.2 }), 2.4);
  const lit = [new MeshBasicMaterial(), new MeshBasicMaterial()];
  lit.forEach((m, i) => spiral(30, 6, 0.015, 1.13, m, i * Math.PI, 6));

  const star = new Shape();
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5 + Math.PI / 2;
    const r = i % 2 ? 0.055 : 0.13;
    star[i ? "lineTo" : "moveTo"](Math.cos(a) * r, Math.sin(a) * r);
  }
  const top = new Mesh(
    new ExtrudeGeometry(star, { depth: 0.02, bevelSize: 0.012, bevelThickness: 0.015, bevelSegments: 1 }),
    new MeshStandardMaterial({ color: 0xf0c050, metalness: 0.8, roughness: 0.25, emissive: 0xc07a18, emissiveIntensity: 0.7 })
  );
  top.position.y = BASE + HEIGHT + 0.08;
  const glow = new Sprite(new SpriteMaterial({ map: glowTex, color: 0xffb84f, transparent: true, opacity: 0.45, depthWrite: false, blending: AdditiveBlending }));
  glow.scale.setScalar(0.8);
  glow.position.y = top.position.y;
  group.add(top, glow);

  const warm = new Color(0xffc869);
  const update = (time) => lit.forEach((m, i) => m.color.copy(warm).multiplyScalar(1.5 + Math.sin(time * 1.3 + i * Math.PI) * 0.9));
  update(0);
  return { group, update };
}
