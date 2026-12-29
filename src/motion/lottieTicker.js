/**
 * One clock for all dish animations. The players take turns, so each is redrawn about
 * 20 times a second and no single frame has to repaint every dish. They hold still while
 * the page is being scrolled, which leaves that time to the scrolling itself.
 */
const FRAME_GAP = 50; // ms between two redraws of the same dish
const SCROLL_REST = 140; // ms without a scroll event before the animations resume

const SPEED = 0.85;
const active = new Map();
let raf = 0;
let last = 0;
let scrolledAt = -Infinity;
let isResting = false; // a dish window covers the page

const onScroll = () => {
  scrolledAt = performance.now();
};

const onRest = (e) => {
  isResting = e.detail;
};

function tick(now) {
  raf = requestAnimationFrame(tick);
  const dt = Math.min(now - last, 100);
  last = now;
  if (isResting || now - scrolledAt < SCROLL_REST) return;

  let budget = Math.ceil((active.size * Math.max(dt, 16)) / FRAME_GAP);
  for (const s of active.values()) s.wait += dt;
  for (const [animation, s] of active) {
    if (budget === 0) break;
    if (s.wait < FRAME_GAP) continue;
    s.frame = (s.frame + (s.wait / 1000) * animation.frameRate * SPEED) % animation.totalFrames;
    s.wait = 0;
    animation.goToAndStop(s.frame, true);
    budget -= 1;
    // Back of the queue.
    active.delete(animation);
    active.set(animation, s);
  }
}

export function play(animation) {
  if (active.has(animation)) return;
  if (active.size === 0) {
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("staropub:rest", onRest);
    last = performance.now();
    raf = requestAnimationFrame(tick);
  }
  active.set(animation, { frame: animation.currentFrame, wait: 0 });
}

export function pause(animation) {
  if (!active.delete(animation) || active.size > 0) return;
  cancelAnimationFrame(raf);
  window.removeEventListener("scroll", onScroll);
  window.removeEventListener("staropub:rest", onRest);
}
