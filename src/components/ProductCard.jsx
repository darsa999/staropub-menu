import React, { memo, useMemo, useState } from "react";
import { ShoppingCart, Check, Layers } from "lucide-react";
import { useLanguage } from "../context/LanguageContext";
import { useCartActions } from "../context/CartContext";
import { useViewMode } from "../context/ViewModeContext";
import { useSettings } from "../context/SettingsContext";
import { getResponsiveImageProps } from "../services/api";
import { useTimeout } from "../hooks/useTimeout";
import DishEffect from "./DishEffect";
import { useLive3d } from "../motion/useLive3d";
import { canTakeApart, ingredientsOf } from "../dish/ingredients";

function ProductCard({ product, effect, onOpen, priority = false }) {
  const { t, getLocalizedField } = useLanguage();
  const { addItem } = useCartActions();
  const { viewMode } = useViewMode();
  const { settings, isSettingsLoaded } = useSettings();
  const isCartActive = isSettingsLoaded && Boolean(settings?.isCartEnabled || settings?.cartEnabled);
  const [isAddedRecently, setIsAddedRecently] = useState(false);
  const schedule = useTimeout();
  const tileRef = useLive3d("tile");
  const rowRef = useLive3d("tile", viewMode);

  const hasParts = useMemo(() => canTakeApart(ingredientsOf(product)), [product]);
  const open = () => onOpen(product);

  // Shows which dishes come apart into their ingredients.
  const partsBadge = hasParts && (
    <span aria-hidden="true" className="parts-badge">
      <Layers className="w-4 h-4" />
    </span>
  );

  const handleAdd = (e) => {
    if (e) e.stopPropagation();
    addItem(product, 1);
    setIsAddedRecently(true);
    schedule(() => setIsAddedRecently(false), 1200);
  };

  const formattedPrice = Number(product.price).toFixed(2);
  // In list mode the grid card is hidden on mobile; avoid downloading both images eagerly.
  const gridPriority = priority && viewMode !== "list";
  const localizedTitle = getLocalizedField(product.name);

  const listImgProps = getResponsiveImageProps(product.image, {
    defaultWidth: 240,
    widths: [140, 260],
    sizes: "128px",
  });

  const gridImgProps = getResponsiveImageProps(product.image, {
    defaultWidth: 600,
    widths: [280, 420, 600],
    sizes: "(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw",
  });

  return (
    <>
      {/* ─── MOBILE LIST VIEW ROW (visible only when viewMode === 'list' on mobile/tablet < 1024px) ─── */}
      {viewMode === "list" && (
        <div ref={rowRef} onClick={open} className="tile cursor-pointer lg:hidden w-full p-2.5 flex items-center justify-between gap-3 sm:gap-4 group">
          {/* Left: Square rounded food photo (w-28 h-28 sm:w-32 sm:h-32 rounded-2xl overflow-hidden flex-shrink-0 object-cover) */}
          <div className="relative w-28 h-28 sm:w-32 sm:h-32 rounded-2xl overflow-hidden shrink-0 bg-gray-100 dark:bg-zinc-800 shadow-xs">
            <img
              src={listImgProps.src}
              srcSet={listImgProps.srcSet}
              sizes={listImgProps.sizes}
              alt={localizedTitle}
              loading={priority ? "eager" : "lazy"}
              fetchPriority={priority ? "high" : "auto"}
              decoding="async"
              className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-500 ease-out"
            />
            {effect && product.available && <DishEffect effect={effect} />}
            {partsBadge}
            {!product.available && (
              <div className="absolute inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center">
                <span className="text-white text-[10px] sm:text-xs font-semibold px-2 py-0.5 rounded-full bg-red-600/90">
                  {t("soldOut")}
                </span>
              </div>
            )}
          </div>

          {/* Right: Flex column containing Title at top, Price & Action button at bottom */}
          <div className="flex-1 min-w-0 pl-1 sm:pl-2 flex flex-col justify-between self-stretch py-1">
            {/* Dish title in bold Georgian typography at the top */}
            <div>
              <h3 className="text-base sm:text-lg font-bold text-gray-900 dark:text-white leading-snug line-clamp-3">
                <button type="button" aria-haspopup="dialog" className="text-left">{localizedTitle}</button>
              </h3>
            </div>

            {/* Bottom row: Price on left and black "+ დამატება" action button on right */}
            <div className="flex items-center justify-between gap-2 mt-auto pt-2">
              <div className="flex items-baseline">
                <span className="text-lg sm:text-xl font-extrabold text-gray-900 dark:text-white tracking-tight">
                  {formattedPrice}
                </span>
                <span className="ml-1 text-xs sm:text-sm font-semibold text-amber-700 dark:text-amber-400">
                  {t("currency")}
                </span>
              </div>

              {isCartActive && (
                <button
                  onClick={handleAdd}
                  disabled={!product.available}
                  type="button"
                  className={`flex items-center space-x-1.5 px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all duration-200 shadow-sm active:scale-95 disabled:opacity-50 disabled:pointer-events-none cursor-pointer shrink-0 ${
                    isAddedRecently
                      ? "bg-emerald-600 text-white"
                      : "btn-brass"
                  }`}
                  aria-label={`${t("addToCart")} ${localizedTitle}`}
                >
                  {isAddedRecently ? (
                    <>
                      <Check className="w-3.5 h-3.5 stroke-[3]" />
                      <span>{t("added")}</span>
                    </>
                  ) : (
                    <>
                      <ShoppingCart className="w-3.5 h-3.5 stroke-[2.2]" />
                      <span>{t("addToCart")}</span>
                    </>
                  )}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ─── GRID CARD (Used on mobile when viewMode === 'grid', and ALWAYS on desktop >= lg) ─── */}
      <div
        ref={tileRef}
        onClick={open}
        className={`tile cursor-pointer group w-full flex-col justify-between p-2.5 sm:p-3 ${
          viewMode === "list" ? "hidden lg:flex" : "flex"
        }`}
      >
        <div>
          {/* Image Container: On mobile aspect-square, on desktop lg:aspect-[4/3] */}
          <div className="tile-photo relative w-full aspect-square lg:aspect-[4/3] mb-2.5 sm:mb-3">
            <img
              src={gridImgProps.src}
              srcSet={gridImgProps.srcSet}
              sizes={gridImgProps.sizes}
              alt={localizedTitle}
              loading={gridPriority ? "eager" : "lazy"}
              fetchPriority={gridPriority ? "high" : "auto"}
              decoding="async"
              className="w-full h-full object-cover object-center "
            />
            {effect && product.available && <DishEffect effect={effect} />}
            {partsBadge}
            {!product.available && (
              <div className="absolute inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center">
                <span className="text-white text-xs font-semibold px-2.5 py-1 rounded-full bg-red-600/90">
                  {t("soldOut")}
                </span>
              </div>
            )}
          </div>

          {/* Product Title: Clear Georgian typography */}
          <h3 className="text-sm sm:text-base font-semibold text-gray-900 dark:text-zinc-100 leading-snug line-clamp-3 px-1">
            <button type="button" aria-haspopup="dialog" className="text-left">{localizedTitle}</button>
          </h3>
        </div>

        {/* Bottom Bar / Action Row: Price and button stacked or compact underneath */}
        <div className="tile-foot mt-3 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 px-1">
          {/* Left: Price in GEL */}
          <div className="plaque tile-price">
            <span>{formattedPrice}</span>
            <span className="ml-1">{t("currency")}</span>
          </div>

          {/* Right: Action button "+ დამატება" with shopping cart icon (visible only when cart enabled) */}
          {isCartActive && (
            <button
              onClick={handleAdd}
              disabled={!product.available}
              type="button"
              className={`w-full sm:w-auto flex items-center justify-center space-x-1.5 px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all duration-200 shadow-sm active:scale-95 disabled:opacity-50 disabled:pointer-events-none cursor-pointer ${
                isAddedRecently
                  ? "bg-emerald-600 text-white"
                  : "btn-brass"
              }`}
              aria-label={`${t("addToCart")} ${localizedTitle}`}
            >
              {isAddedRecently ? (
                <>
                  <Check className="w-3.5 h-3.5 stroke-[3]" />
                  <span>{t("added")}</span>
                </>
              ) : (
                <>
                  <ShoppingCart className="w-3.5 h-3.5 stroke-[2.2]" />
                  <span>{t("addToCart")}</span>
                </>
              )}
            </button>
          )}
        </div>
      </div>
    </>
  );
}

export default memo(ProductCard);
