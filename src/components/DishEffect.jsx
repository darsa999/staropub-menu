import React, { memo, useEffect, useRef } from "react";
import { EFFECT_LOADERS } from "../motion/dishEffects";
import { pause, play } from "../motion/lottieTicker";

/**
 * Lottie animation over a dish photo. The player is loaded on first use, and an
 * animation only runs while its photo is on screen.
 */
function DishEffect({ effect }) {
  const ref = useRef(null);

  useEffect(() => {
    const el = ref.current;
    if (
      !el || typeof IntersectionObserver === "undefined" ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return undefined;
    }

    let animation = null;
    let isLoading = false;
    let isVisible = false;
    let isGone = false;

    const load = async () => {
      isLoading = true;
      try {
        const [player, data] = await Promise.all([
          import("lottie-web/build/player/lottie_light"),
          EFFECT_LOADERS[effect](),
        ]);
        if (isGone) return;
        animation = player.default.loadAnimation({
          container: el,
          renderer: "svg",
          autoplay: false, // driven by lottieTicker
          // The player writes into the data it is given, so every dish gets a copy.
          animationData: structuredClone(data.default),
          rendererSettings: { preserveAspectRatio: "xMidYMax slice" },
        });
        // Neighbouring dishes should not move in step.
        animation.goToAndStop(Math.random() * animation.totalFrames, true);
        if (isVisible) play(animation);
      } catch (err) {
        console.warn("Dish animation unavailable:", err);
      }
    };

    const observer = new IntersectionObserver(([entry]) => {
      isVisible = entry.isIntersecting;
      if (animation) (isVisible ? play : pause)(animation);
      else if (isVisible && !isLoading) load();
    });
    observer.observe(el);

    return () => {
      isGone = true;
      observer.disconnect();
      if (animation) {
        pause(animation);
        animation.destroy();
      }
    };
  }, [effect]);

  return <div ref={ref} aria-hidden="true" className="dish-effect" />;
}

export default memo(DishEffect);
