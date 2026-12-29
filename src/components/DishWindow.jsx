import React, { useEffect, useMemo, useRef, useState } from "react";
import { Check, Layers, ShoppingCart, X } from "lucide-react";
import { useLanguage } from "../context/LanguageContext";
import { useCartActions } from "../context/CartContext";
import { useSettings } from "../context/SettingsContext";
import { getOptimizedImageUrl } from "../services/api";
import { useBodyScrollLock } from "../hooks/useBodyScrollLock";
import { useTimeout } from "../hooks/useTimeout";
import { canTakeApart, ingredientsOf } from "../dish/ingredients";
import { layoutIngredients } from "../dish/layout";

// Drinks and bought-in snacks have no recipe to ask about.
const HAS_RECIPE = /safirmo|main|grill|bakery|khinkali|cold.?dish|side|soup/i;

/** Short lines, so that a label is never wider than its longest word needs. */
function inLines(text, limit) {
  const lines = [];
  for (const word of text.split(" ")) {
    const line = lines[lines.length - 1];
    if (line && line.length + word.length < limit) lines[lines.length - 1] = `${line} ${word}`;
    else lines.push(word);
  }
  return lines.join("\n");
}

/**
 * The photo of the dish, which comes apart into named ingredients and back together.
 * Without WebGL, or when the visitor prefers less motion, the photo simply stays.
 */
function DishStage({ image, title, ingredients }) {
  const { t, language } = useLanguage();
  const hostRef = useRef(null);
  const stageRef = useRef(null);
  const [phase, setPhase] = useState("loading");
  const [box, setBox] = useState(null);
  const [isStill, setIsStill] = useState(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const keys = useMemo(() => ingredients.map((item) => item.key), [ingredients]);

  useEffect(() => {
    const host = hostRef.current;
    if (isStill) return undefined;

    let isGone = false;
    const canvas = document.createElement("canvas");
    canvas.className = "dish-canvas";
    host.appendChild(canvas);
    const observer = new ResizeObserver(() => setBox([host.clientWidth, host.clientHeight]));
    observer.observe(host);

    (async () => {
      try {
        const { createDishStage } = await import("../three/dishStage");
        if (isGone) return;
        const stage = await createDishStage(canvas, { image, keys, onPhase: setPhase });
        if (isGone) {
          stage.dispose();
          return;
        }
        stageRef.current = stage;
        setPhase("whole");
        stage.start();
      } catch (err) {
        console.warn("Dish animation unavailable:", err);
        setIsStill(true);
      }
    })();

    return () => {
      isGone = true;
      observer.disconnect();
      stageRef.current?.dispose();
      stageRef.current = null;
      canvas.remove();
    };
  }, [image, keys, isStill]);

  const layout = useMemo(() => (box ? layoutIngredients(keys.length, ...box) : null), [box, keys]);
  const lineLimit = keys.length > 7 ? 10 : box?.[0] > 480 ? 19 : 12;
  const isReady = phase !== "loading";
  const isOpen = phase === "opening" || phase === "apart";
  const toggle = () => stageRef.current?.toggle();

  return (
    <>
      <div ref={hostRef} onClick={toggle} className={`dish-stage ${isReady ? "is-ready" : ""} ${isOpen ? "is-open" : ""}`}>
        <img src={image} alt={title} crossOrigin="anonymous" className="dish-stage-photo" />
        {isReady && layout && (
          <>
            <svg aria-hidden="true" className="dish-lines" width={box[0]} height={box[1]}>
              {layout.slots.map(({ x, y }, i) => {
                const cx = box[0] / 2;
                const cy = layout.center;
                const gap = Math.hypot(x - cx, y - cy);
                const from = (layout.plate * 0.42 + 4) / gap;
                const to = (gap - layout.radius - 3) / gap;
                return (
                  <g key={i} style={{ "--i": i }}>
                    {to > from && (
                      <line pathLength="1" x1={cx + (x - cx) * from} y1={cy + (y - cy) * from} x2={cx + (x - cx) * to} y2={cy + (y - cy) * to} />
                    )}
                    <circle cx={x} cy={y} r={layout.radius + 3} />
                  </g>
                );
              })}
            </svg>
            <ul className="dish-labels">
              {ingredients.map(({ name }, i) => (
                <li
                  key={name.ka}
                  style={{
                    "--i": i,
                    left: layout.slots[i].x,
                    top: layout.slots[i].y + layout.radius - 4,
                    fontSize: ingredients.length > 7 || language !== "ka" ? 11 : 13,
                  }}
                >
                  {inLines(name.ka, lineLimit)}
                  {language !== "ka" && name[language] !== name.ka && <small>{inLines(name[language], lineLimit + 3)}</small>}
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
      {isStill && (
        <p className="mt-3 text-sm leading-relaxed">
          <b className="text-[#f3cf83]">{t("ingredients")}: </b>
          {ingredients.map(({ name }) => name[language] || name.ka).join(" · ")}
        </p>
      )}
      {isReady && (
        <button type="button" onClick={toggle} className="btn-glass mx-auto mt-2 flex items-center gap-2 min-h-11 px-4 rounded-xl text-sm font-semibold">
          <Layers className="w-4 h-4" />
          {isOpen ? t("putTogether") : t("takeApart")}
        </button>
      )}
    </>
  );
}

export default function DishWindow({ product, onClose }) {
  const { t, getLocalizedField } = useLanguage();
  const { addItem } = useCartActions();
  const { settings, isSettingsLoaded } = useSettings();
  const isCartActive = isSettingsLoaded && Boolean(settings?.isCartEnabled || settings?.cartEnabled);
  const [isAdded, setIsAdded] = useState(false);
  const schedule = useTimeout();
  const panelRef = useRef(null);
  useBodyScrollLock(true);

  const title = getLocalizedField(product.name);
  const description = getLocalizedField(product.description);
  const { ingredients, hasParts } = useMemo(() => {
    const found = ingredientsOf(product);
    return { ingredients: found, hasParts: canTakeApart(found) };
  }, [product]);

  // The page behind stands still, so the phone can spend its time on this window.
  useEffect(() => {
    const rest = (detail) => window.dispatchEvent(new CustomEvent("staropub:rest", { detail }));
    rest(true);
    return () => rest(false);
  }, []);

  useEffect(() => {
    const opener = document.activeElement;
    panelRef.current?.focus({ preventScroll: true });
    const onKey = (e) => {
      if (e.key === "Escape") onClose();
      if (e.key !== "Tab") return;
      const stops = [...panelRef.current.querySelectorAll("button:not(:disabled)")];
      const edge = e.shiftKey ? stops[0] : stops[stops.length - 1];
      if (document.activeElement === edge || (e.shiftKey && document.activeElement === panelRef.current)) {
        e.preventDefault();
        (e.shiftKey ? stops[stops.length - 1] : stops[0]).focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      opener?.focus?.({ preventScroll: true });
    };
  }, [onClose]);

  const handleAdd = () => {
    addItem(product, 1);
    setIsAdded(true);
    schedule(() => setIsAdded(false), 1200);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4">
      <div className="fixed inset-0 bg-black/75" onClick={onClose} aria-hidden="true" />

      <div ref={panelRef} tabIndex={-1} role="dialog" aria-modal="true" aria-label={title} className="dish-window board-in">
        <div className="flex items-start justify-between gap-3">
          <h2 className="plaque dish-window-title">{title}</h2>
          <button type="button" onClick={onClose} aria-label={t("close")} className="btn-glass shrink-0 w-11 h-11 rounded-xl flex items-center justify-center">
            <X className="w-5 h-5" />
          </button>
        </div>

        {hasParts ? (
          <DishStage image={getOptimizedImageUrl(product.image, { width: 720 })} title={title} ingredients={ingredients} />
        ) : (
          <img src={getOptimizedImageUrl(product.image, { width: 800 })} alt={title} className="dish-window-photo" />
        )}

        {description && <p className="mt-3 text-sm leading-relaxed">{description}</p>}
        {(hasParts || HAS_RECIPE.test(product.categoryId)) && (
          <p className="mt-2 text-xs leading-relaxed text-[#d9c39a]">{hasParts ? t("ingredientsNote") : t("ingredientsAsk")}</p>
        )}

        <div className="mt-4 flex items-center justify-between gap-3">
          <div className="plaque tile-price">
            {Number(product.price).toFixed(2)} {t("currency")}
          </div>
          {!product.available ? (
            <span className="text-white text-xs font-semibold px-3 py-1.5 rounded-full bg-red-700">{t("soldOut")}</span>
          ) : isCartActive && (
            <button
              type="button"
              onClick={handleAdd}
              className={`flex items-center gap-2 min-h-11 px-4 rounded-xl text-sm font-semibold ${isAdded ? "bg-emerald-700 text-white" : "btn-brass"}`}
            >
              {isAdded ? <Check className="w-4 h-4" /> : <ShoppingCart className="w-4 h-4" />}
              {isAdded ? t("added") : t("addToCart")}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
