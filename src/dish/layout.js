/**
 * Places the ingredients around the plate, evenly spaced along an ellipse that fills
 * the stage. Shared by the 3D scene and the HTML labels, all values in CSS pixels.
 *
 * @param {number} count
 * @param {number} width
 * @param {number} height
 * @returns {{ slots: Array<{ x: number, y: number }>, radius: number, center: number, plate: number, labelWidth: number }}
 */
export function layoutIngredients(count, width, height) {
  const fit = Math.min(1.3, Math.min(width / 358, height / 400));
  const radius = fit * (count <= 3 ? 56 : count <= 5 ? 47 : count <= 7 ? 40 : count <= 9 ? 34 : 29);
  const labelHeight = 36;
  const labelWidth = Math.min(150, width / (count <= 2 ? 2 : 3) - 6, count > 7 ? 104 * fit : 150);
  const rx = width / 2 - Math.max(radius, labelWidth / 2) - 2;
  const ry = (height - labelHeight) / 2 - radius - 4;
  const cy = (height - labelHeight) / 2;

  const steps = 720;
  const point = (i) => {
    const a = (i / steps) * Math.PI * 2 - Math.PI / 2;
    return [Math.cos(a) * rx, Math.sin(a) * ry];
  };
  const lengths = [0];
  for (let i = 1; i <= steps; i++) {
    const [ax, ay] = point(i - 1);
    const [bx, by] = point(i);
    lengths.push(lengths[i - 1] + Math.hypot(bx - ax, by - ay));
  }
  // An odd number starts at the top; an even one is symmetrical left and right.
  const offset = count % 2 === 0 ? 0.5 : 0;
  const slots = Array.from({ length: count }, (_, n) => {
    const goal = ((n + offset) / count) * lengths[steps];
    const [x, y] = point(lengths.findIndex((l) => l >= goal));
    return { x, y };
  });
  // Few ingredients do not reach the edges of the ellipse; spread them over the whole stage.
  const reach = (axis) => Math.max(...slots.map((s) => s[axis])) - Math.min(...slots.map((s) => s[axis]));
  const stretchX = reach("x") > 1 ? Math.min(1.35, (2 * rx) / reach("x")) : 1;
  const stretchY = reach("y") > 1 ? Math.min(1.35, (2 * ry) / reach("y")) : 1;
  const top = Math.min(...slots.map((s) => s.y)) * stretchY;
  const shift = reach("y") > 1 ? (-ry - top + ry - Math.max(...slots.map((s) => s.y)) * stretchY) / 2 : 0;
  for (const s of slots) {
    s.x = width / 2 + s.x * stretchX;
    s.y = cy + s.y * stretchY + shift;
  }
  return { slots, radius, center: cy, plate: Math.min(width * 0.43, height * 0.43, 200), labelWidth };
}
