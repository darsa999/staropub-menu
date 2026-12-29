import { useCallback, useEffect, useState } from "react";

/**
 * Which dish is open. The window gets its own history entry, because on a phone people
 * close such windows with the back button and would otherwise leave the menu.
 */
export function useDishWindow() {
  const [dish, setDish] = useState(null);
  const isOpen = dish !== null;

  const openDish = useCallback((product) => {
    window.history.pushState({ dish: product.id }, "");
    setDish(product);
  }, []);

  const closeDish = useCallback(() => {
    if (window.history.state?.dish) window.history.back();
    else setDish(null);
  }, []);

  useEffect(() => {
    if (!isOpen) return undefined;
    const onPopState = (e) => {
      // Not a page change: keep the router from scrolling to the category again.
      e.stopImmediatePropagation();
      setDish(null);
    };
    window.addEventListener("popstate", onPopState, true);
    return () => window.removeEventListener("popstate", onPopState, true);
  }, [isOpen]);

  return { dish, openDish, closeDish };
}
