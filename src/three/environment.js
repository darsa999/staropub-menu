import { Color, DoubleSide, Mesh, MeshBasicMaterial, PlaneGeometry, PMREMGenerator, Scene } from "three";

/** Warm interior used only for reflections in glass and brass. */
export function buildEnvironment(renderer) {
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
