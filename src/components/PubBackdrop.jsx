import React, { memo, useEffect, useRef, useState } from "react";
import { useTheme } from "../context/ThemeContext";
import { NEW_YEAR } from "../season";

/**
 * The 3D pub behind every guest page. three.js is loaded after the menu has painted,
 * and the CSS backdrop stays in place when WebGL is missing or fails.
 */
function PubBackdrop({ view }) {
  const { isDark } = useTheme();
  const hostRef = useRef(null);
  const sceneRef = useRef(null);
  const latest = useRef({ view, isDark });
  const [isReady, setIsReady] = useState(false);
  const [isCovered, setIsCovered] = useState(false);

  useEffect(() => {
    latest.current = { view, isDark };
    sceneRef.current?.setView(view);
    sceneRef.current?.setDark(isDark);
  }, [view, isDark]);

  // Dim the bar once the menu has scrolled over it, so the cards stay in front.
  useEffect(() => {
    const onScroll = () => setIsCovered(window.scrollY > window.innerHeight * 0.45);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    let cancelled = false;
    const host = hostRef.current;
    // A disposed WebGL context cannot be reused, so every mount gets its own canvas.
    const canvas = document.createElement("canvas");
    canvas.className = "pub-canvas";
    host.appendChild(canvas);
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const start = async () => {
      try {
        const { createPubScene } = await import("../three/pubScene");
        if (cancelled) return;
        const pub = await createPubScene(canvas, { ...latest.current, reducedMotion, isNewYear: Boolean(NEW_YEAR) });
        if (cancelled) {
          pub.dispose();
          return;
        }
        sceneRef.current = pub;
        pub.setView(latest.current.view);
        pub.setDark(latest.current.isDark);
        setIsReady(true);
      } catch (err) {
        console.warn("3D scene unavailable, using the static backdrop:", err);
      }
    };
    const idle = window.requestIdleCallback
      ? window.requestIdleCallback(start, { timeout: 1200 })
      : setTimeout(start, 300);

    const onCheers = () => sceneRef.current?.cheers();
    const onLost = () => setIsReady(false);
    window.addEventListener("staropub:cheers", onCheers);
    canvas.addEventListener("webglcontextlost", onLost);

    return () => {
      cancelled = true;
      if (window.cancelIdleCallback) window.cancelIdleCallback(idle);
      else clearTimeout(idle);
      window.removeEventListener("staropub:cheers", onCheers);
      canvas.removeEventListener("webglcontextlost", onLost);
      sceneRef.current?.dispose();
      sceneRef.current = null;
      canvas.remove();
    };
  }, []);

  return (
    <div ref={hostRef} aria-hidden="true" className={`pub-backdrop pub-view-${view} ${isReady ? "is-ready" : ""} ${isCovered ? "is-covered" : ""}`}>
      <div className="pub-scrim" />
    </div>
  );
}

export default memo(PubBackdrop);
