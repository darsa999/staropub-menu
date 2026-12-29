// Draws the dish animations and writes them as Lottie files to src/assets/lottie.
// Run `node scripts/build-lottie.mjs` after changing a shape, colour or duration.
import { mkdirSync, writeFileSync } from "node:fs";

const SIZE = 300;
const FPS = 30;
const OUT = new URL("../src/assets/lottie/", import.meta.url);

let seed = 11;
const rnd = (a = 0, b = 1) => {
  seed = (seed * 16807) % 2147483647;
  return a + ((seed - 1) / 2147483646) * (b - a);
};
const round = (v) => (Array.isArray(v) ? v.map(round) : typeof v === "number" ? Math.round(v * 100) / 100 : v);
const still = (k) => ({ a: 0, k: round(k) });

/** Eased keyframes from [frame, value] pairs. */
function keys(pairs, { linear = false } = {}) {
  const o = linear ? { x: [0.5], y: [0.5] } : { x: [0.42], y: [0] };
  const i = linear ? { x: [0.5], y: [0.5] } : { x: [0.58], y: [1] };
  return {
    a: 1,
    k: pairs.map(([t, v], n) => {
      const s = typeof v === "object" && !Array.isArray(v) ? [v] : [].concat(round(v));
      return n < pairs.length - 1 ? { t: Math.round(t), s, i, o } : { t: Math.round(t), s };
    }),
  };
}

const path = (v, i, o, c) => ({ v: round(v), i: round(i), o: round(o), c });
const rgb = (hex) => [1, 3, 5].map((n) => parseInt(hex.slice(n, n + 2), 16) / 255);
const fill = (hex, o = 100) => ({ ty: "fl", c: still([...rgb(hex), 1]), o: still(o), r: 1 });
// Solid at the bottom, transparent `h` above it.
const fadeUp = (hex, h, o) => ({ ty: "gf", o: still(o), r: 1, t: 1, s: still([0, 8]), e: still([0, -h]), g: { p: 2, k: still([0, ...rgb(hex), 1, ...rgb(hex), 0, 1, 1, 0]) } });
const stroke = (hex, w, o = 100) => ({ ty: "st", c: still([...rgb(hex), 1]), o: still(o), w: still(w), lc: 2, lj: 2 });
const shape = (ks) => ({ ty: "sh", ks });
const ellipse = (w, h = w) => ({ ty: "el", p: still([0, 0]), s: still([w, h]) });
const group = (...it) => ({ ty: "gr", it: [...it, { ty: "tr", p: still([0, 0]), a: still([0, 0]), s: still([100, 100]), r: still(0), o: still(100) }] });

let frames = 0;
const layer = (shapes, { p = still([0, 0, 0]), s = still([100, 100, 100]), r = still(0), o = still(100) } = {}) => ({
  ddd: 0, ty: 4, sr: 1, ks: { p, s, r, o, a: still([0, 0, 0]) }, ao: 0, shapes, ip: 0, op: frames, st: 0, bm: 0,
});

function save(name, layers) {
  const data = { v: "5.7.0", fr: FPS, ip: 0, op: frames, w: SIZE, h: SIZE, nm: name, ddd: 0, assets: [], layers: layers.map((l, n) => ({ ...l, ind: n + 1, nm: `${name} ${n + 1}` })) };
  writeFileSync(new URL(`${name}.json`, OUT), JSON.stringify(data));
}

/**
 * Something that lives from `start` for `life` frames and is invisible otherwise. When the life
 * runs over the end of the loop it is split in two layers, so the loop has no visible seam.
 */
function particle(shapes, start, life, make) {
  const build = (from) => layer(shapes, make((u) => from + u * life));
  return start + life > frames ? [build(start), build(start - frames)] : [build(start)];
}

mkdirSync(OUT, { recursive: true });

/* Steam: soft ribbons that curl upwards and thin out. */
{
  frames = 180;
  const ribbon = (phase, amp) => {
    const v = [];
    const i = [];
    const o = [];
    for (let n = 0; n < 5; n++) {
      v.push([Math.sin(n * 1.5 + phase) * amp * (0.35 + n * 0.22), -n * 32]);
      i.push([0, 13]);
      o.push([0, -13]);
    }
    return path(v, i, o, false);
  };
  const layers = [];
  for (const [x, start, amp, w] of [[88, 0, 13, 1], [150, 62, 17, 1.25], [212, 118, 13, 1], [122, 100, 10, 0.75], [184, 24, 11, 0.8]]) {
    const ph = rnd(0, 6);
    // Stacked strokes of falling width give a soft edge without a blur filter.
    const shapes = [[34, 7], [24, 9], [15, 11], [7, 12]].map(([sw, so]) => {
      const at = (t) => [t, ribbon(ph + t * 0.034, amp)];
      const ks = keys([at(0), at(45), at(90), at(135), at(frames)], { linear: true });
      return group(shape(ks), stroke("#ffffff", sw * w, so));
    });
    layers.push(...particle(shapes, start, 125, (t) => ({
      p: keys([[t(0), [x, 285, 0]], [t(1), [x + rnd(-10, 10), 165, 0]]], { linear: true }),
      s: keys([[t(0), [70, 55, 100]], [t(1), [125, 115, 100]]], { linear: true }),
      o: keys([[t(0), 0], [t(0.3), 100], [t(0.55), 85], [t(1), 0]]),
    })));
  }
  save("steam", layers);
}

/* Flame: licking tongues along the lower edge, with embers. */
{
  frames = 120;
  // A drop with a round belly and a thin tip that bends to the side.
  const tongue = (h, w, lean) => path(
    [[-w * 0.7, 14], [-w, -h * 0.16], [lean, -h], [w, -h * 0.16], [w * 0.7, 14]],
    [[0, 0], [0, h * 0.1], [-lean * 0.9 - w * 0.12, h * 0.42], [w * 0.1, -h * 0.26], [0, -h * 0.05]],
    [[0, -h * 0.05], [w * 0.1, -h * 0.26], [-lean * 0.9 + w * 0.12, h * 0.42], [0, h * 0.1], [0, 0]],
    true
  );
  const row = (count, h, w, color, opacity) => Array.from({ length: count }, (_, n) => {
    const x = ((n + 0.5) / count) * (SIZE + 30) - 15;
    const size = rnd(0.6, 1.15);
    const poses = Array.from({ length: 4 }, (_, k) => tongue(h * size * rnd(0.8, 1.15), w * rnd(0.9, 1.1), (k % 2 ? 1 : -1) * w * rnd(0.2, 0.6)));
    const ks = keys([[0, poses[0]], [28 + rnd(-6, 6), poses[1]], [58 + rnd(-6, 6), poses[2]], [90 + rnd(-6, 6), poses[3]], [frames, poses[0]]]);
    return layer([group(shape(ks), fadeUp(color, h, opacity))], { p: still([x, 300, 0]) });
  });
  const embers = Array.from({ length: 11 }, () => {
    const x = rnd(20, 280);
    return particle([group(ellipse(rnd(3, 6)), fill(rnd() > 0.5 ? "#ffb52e" : "#ff7a1a"))], rnd(0, frames), 85, (t) => ({
      p: keys([[t(0), [x, 285, 0]], [t(0.5), [x + rnd(-16, 16), 195, 0]], [t(1), [x + rnd(-26, 26), 95, 0]]], { linear: true }),
      o: keys([[t(0), 0], [t(0.15), 100], [t(0.7), 85], [t(1), 0]]),
    }));
  }).flat();
  save("flame", [...embers, ...row(7, 62, 19, "#ffd65c", 85), ...row(6, 120, 34, "#ff6f14", 78)]);
}

/* Bubbles: outlined beads with a highlight, wobbling to the surface. */
{
  frames = 150;
  const layers = Array.from({ length: 20 }, (_, n) => {
    const d = n % 4 === 0 ? rnd(13, 19) : rnd(5, 11);
    const x = n % 2 ? rnd(8, 95) : rnd(205, 292);
    const sway = rnd(4, 9);
    const bead = [
      group(ellipse(d * 0.26), { ...fill("#ffffff", 95) }),
      group(ellipse(d), fill("#ffe9b0", 26), stroke("#fff6dc", Math.max(1.1, d * 0.1), 90)),
    ];
    bead[0].it.at(-1).p = still([-d * 0.2, -d * 0.2]);
    return particle(bead, rnd(0, frames), rnd(95, 140), (t) => ({
      p: keys([[t(0), [x, 312, 0]], [t(0.33), [x + sway, 215, 0]], [t(0.66), [x - sway, 118, 0]], [t(1), [x + sway, 22, 0]]], { linear: true }),
      s: keys([[t(0), [60, 60, 100]], [t(1), [110, 110, 100]]], { linear: true }),
      o: keys([[t(0), 0], [t(0.12), 100], [t(0.88), 100], [t(1), 0]]),
    }));
  }).flat();
  save("bubbles", layers);
}

/* Frost: slow snowflakes for ice-cold bottles. */
{
  frames = 210;
  const flake = (r) => {
    const parts = [];
    for (let k = 0; k < 6; k++) {
      const a = (k * Math.PI) / 3;
      const at = (d, off = 0) => [Math.cos(a + off) * d, Math.sin(a + off) * d];
      const line = (pts) => shape(still(path(pts, pts.map(() => [0, 0]), pts.map(() => [0, 0]), false)));
      parts.push(line([[0, 0], at(r)]), line([at(r * 0.88, 0.3), at(r * 0.58), at(r * 0.88, -0.3)]));
    }
    return [group(...parts, stroke("#eaf7ff", Math.max(1.3, r * 0.13), 95))];
  };
  const layers = Array.from({ length: 13 }, (_, n) => {
    const x = n % 2 ? rnd(8, 110) : rnd(190, 292);
    const turn = rnd(0, 360);
    const dir = rnd() > 0.5 ? 90 : -90;
    return particle(flake(rnd(6, 14)), rnd(0, frames), 185, (t) => ({
      p: keys([[t(0), [x, -14, 0]], [t(0.5), [x + rnd(-18, 18), 135, 0]], [t(1), [x + rnd(-18, 18), 288, 0]]], { linear: true }),
      r: keys([[t(0), turn], [t(1), turn + dir]], { linear: true }),
      o: keys([[t(0), 0], [t(0.12), 95], [t(0.75), 85], [t(1), 0]]),
    }));
  }).flat();
  save("frost", layers);
}

/* Herbs: basil leaves drifting down past cold plates. */
{
  frames = 210;
  const leaf = (r, light, dark) => {
    const none = [0, 0];
    const blade = path([[0, -r], [0, r]], [[-r * 0.75, r * 0.5], [r * 0.75, -r * 0.5]].map(([a, b]) => [a, b]), [[r * 0.75, r * 0.5], [-r * 0.75, -r * 0.5]], true);
    const half = path([[0, -r], [0, r]], [none, [r * 0.75, -r * 0.5]], [[r * 0.75, r * 0.5], none], true);
    const rib = path([[0, -r * 0.8], [0, r * 1.3]], [none, none], [none, none], false);
    return [group(shape(still(rib)), stroke(dark, r * 0.1)), group(shape(still(half)), fill(dark, 55)), group(shape(still(blade)), fill(light))];
  };
  const layers = Array.from({ length: 9 }, (_, n) => {
    const x = n % 2 ? rnd(14, 100) : rnd(200, 286);
    const a = rnd(0, 360);
    const sway = rnd(16, 28) * (n % 2 ? 1 : -1);
    return particle(leaf(rnd(9, 14), n % 3 ? "#5fa53a" : "#86bd4a", "#2f6b22"), (n / 9) * frames, 190, (t) => ({
      p: keys([[t(0), [x, -20, 0]], [t(0.25), [x + sway, 65, 0]], [t(0.5), [x - sway, 145, 0]], [t(0.75), [x + sway, 220, 0]], [t(1), [x, 296, 0]]]),
      r: keys([[t(0), a], [t(0.25), a + 65], [t(0.5), a + 15], [t(0.75), a + 95], [t(1), a + 50]]),
      s: keys([[t(0), [100, 100, 100]], [t(0.3), [55, 100, 100]], [t(0.6), [100, 100, 100]], [t(1), [65, 100, 100]]]),
      o: keys([[t(0), 0], [t(0.1), 100], [t(0.8), 100], [t(1), 0]]),
    }));
  }).flat();
  save("herbs", layers);
}

/* Sparkle: golden glints for everything else. */
{
  frames = 150;
  const star = (r) => {
    const v = [];
    for (let k = 0; k < 8; k++) {
      const a = (k * Math.PI) / 4;
      const d = k % 2 ? r * 0.16 : r;
      v.push([Math.cos(a) * d, Math.sin(a) * d]);
    }
    const zero = v.map(() => [0, 0]);
    return [group(shape(still(path(v, zero, zero, true))), fill("#fff3c4"))];
  };
  const spots = [[46, 60], [252, 48], [270, 160], [34, 178], [92, 262], [226, 252], [150, 34], [66, 118], [238, 104]];
  const layers = spots.map(([x, y], n) => particle(star(rnd(11, 19)), (n * 53) % frames, 56, (t) => ({
    p: still([x, y, 0]),
    r: keys([[t(0), 0], [t(1), 60]], { linear: true }),
    s: keys([[t(0), [0, 0, 100]], [t(0.5), [100, 100, 100]], [t(1), [0, 0, 100]]]),
    o: keys([[t(0), 0], [t(0.3), 100], [t(0.7), 100], [t(1), 0]]),
  }))).flat();
  save("sparkle", layers);
}
