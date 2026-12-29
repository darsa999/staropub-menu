import { useEffect, useRef } from "react";

/**
 * Gives cards physical weight: they swing with scrolling, tilt towards the mouse and
 * drop into place when first seen. All cards share one frame loop, only cards on screen
 * are simulated, and the loop stops as soon as everything is at rest.
 */

const PACE = 0.6; // speed of the swinging and tilting; lower is calmer

const items = new Map();
let observer = null;
let raf = 0;
let last = 0;
let lastY = 0;

const isReduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function step(now) {
  const dt = Math.min((now - last) / 1000, 0.034) * PACE;
  last = now;
  let isMoving = false;

  for (const [el, s] of items) {
    if (!s.isVisible) continue;
    if (s.delay > 0) {
      s.delay -= dt;
      isMoving = true;
      continue;
    }
    // Damped pendulum for the swing, plain easing for the mouse tilt.
    s.velocity += (-s.stiffness * s.swing - s.damping * s.velocity) * dt;
    s.swing += s.velocity * dt;
    const ease = 1 - Math.exp(-9 * dt);
    s.tiltX += (s.goalX - s.tiltX) * ease;
    s.tiltY += (s.goalY - s.tiltY) * ease;
    s.lift += ((s.isHovered ? 1 : 0) - s.lift) * ease;

    const atRest =
      Math.abs(s.swing) < 0.05 && Math.abs(s.velocity) < 0.3 &&
      Math.abs(s.goalX - s.tiltX) + Math.abs(s.goalY - s.tiltY) < 0.05 &&
      Math.abs((s.isHovered ? 1 : 0) - s.lift) < 0.01;

    if (atRest && !s.isHovered) {
      el.style.transform = "";
      s.swing = s.velocity = s.tiltX = s.tiltY = s.lift = 0;
    } else {
      el.style.transform =
        `perspective(1000px) translateZ(${(s.lift * 26).toFixed(1)}px) ` +
        `rotateX(${(s.swing + s.tiltX).toFixed(2)}deg) rotateY(${s.tiltY.toFixed(2)}deg)`;
    }
    if (!atRest) isMoving = true;
  }
  raf = isMoving ? requestAnimationFrame(step) : 0;
}

function wake() {
  if (raf) return;
  last = performance.now();
  raf = requestAnimationFrame(step);
}

function onScroll() {
  const y = window.scrollY;
  const delta = y - lastY;
  lastY = y;
  // A jump (route change, deep link) is not a push.
  if (Math.abs(delta) > 400) return;
  for (const s of items.values()) {
    if (!s.isVisible || s.delay > 0) continue;
    const limit = s.weight * 130;
    s.velocity = Math.max(-limit, Math.min(limit, s.velocity + delta * s.weight * PACE));
  }
  wake();
}

function onIntersect(entries) {
  let order = 0;
  for (const entry of entries) {
    const s = items.get(entry.target);
    if (!s) continue;
    s.isVisible = entry.isIntersecting;
    entry.target.classList.toggle("is-live", s.isVisible);
    if (s.isVisible && !s.hasEntered) {
      s.hasEntered = true;
      s.swing = -22 * s.weight;
      s.delay = Math.min(order, 8) * 0.05;
      order += 1;
      entry.target.style.transform = `perspective(1000px) rotateX(${s.swing}deg)`;
    }
  }
  wake();
}

function start() {
  lastY = window.scrollY;
  observer = new IntersectionObserver(onIntersect, { rootMargin: "60px 0px" });
  window.addEventListener("scroll", onScroll, { passive: true });
}

function stop() {
  observer.disconnect();
  observer = null;
  window.removeEventListener("scroll", onScroll);
  cancelAnimationFrame(raf);
  raf = 0;
}

/**
 * @param {"hang" | "tile"} kind hanging boards swing freely, tiles only give a little
 * @param {unknown} [layout] pass the value that mounts or unmounts the element, if any
 * @returns {React.RefObject<HTMLElement>}
 */
export function useLive3d(kind = "tile", layout) {
  const ref = useRef(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined" || isReduced()) return undefined;

    const isHanging = kind === "hang";
    const s = {
      weight: isHanging ? 1 : 0.5,
      stiffness: isHanging ? 52 : 90,
      damping: isHanging ? 7.5 : 10,
      swing: 0, velocity: 0, tiltX: 0, tiltY: 0, goalX: 0, goalY: 0, lift: 0,
      delay: 0, isVisible: false, hasEntered: false, isHovered: false,
    };
    if (items.size === 0) start();
    items.set(el, s);
    observer.observe(el);

    const onMove = (e) => {
      if (e.pointerType !== "mouse") return;
      const r = el.getBoundingClientRect();
      const x = Math.max(-0.5, Math.min(0.5, (e.clientX - r.left) / r.width - 0.5));
      const y = Math.max(-0.5, Math.min(0.5, (e.clientY - r.top) / r.height - 0.5));
      s.isHovered = true;
      s.goalY = x * 17;
      s.goalX = -y * 13;
      wake();
    };
    const onLeave = () => {
      s.isHovered = false;
      s.goalX = s.goalY = 0;
      wake();
    };
    el.addEventListener("pointermove", onMove, { passive: true });
    el.addEventListener("pointerleave", onLeave);

    return () => {
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerleave", onLeave);
      observer.unobserve(el);
      items.delete(el);
      if (items.size === 0) stop();
    };
  }, [kind, layout]);

  return ref;
}
