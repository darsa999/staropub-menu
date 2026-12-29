import React from "react";
import ProductCard from "./ProductCard";
import ViewSwitcherToggle from "./ViewSwitcherToggle";
import { useLanguage } from "../context/LanguageContext";
import { effectForCategory } from "../motion/dishEffects";
import { useViewMode } from "../context/ViewModeContext";

export default function CategorySection({ category, onOpenDish, isFirstSection = false }) {
  const { getLocalizedField } = useLanguage();
  const { viewMode } = useViewMode();
  const title = getLocalizedField(category.title || category.name);
  const products = category.products || [];
  const effect = effectForCategory(category);

  if (products.length === 0) return null;

  return (
    <section
      id={`category-${category.id}`}
      className="scroll-mt-40 mb-14 transition-all"
    >
      {/* Category Heading: Clean, bold Georgian typography with count and right-aligned View Switcher */}
      <div className="flex items-center justify-between gap-3 mb-6">
        <div className="flex items-center space-x-3">
          <h2 className="plaque plaque-heading">{title}</h2>
          <span className="text-sm font-bold min-w-8 text-center px-2 py-1 rounded-full bg-black/55 text-[#fdf3dc]">
            {products.length}
          </span>
        </div>

        {/* Mobile-only View Switcher Toggle */}
        <ViewSwitcherToggle />
      </div>

      {/* Responsive Product Grid / List */}
      <div
        className={
          viewMode === "list"
            ? "flex flex-col gap-3 lg:grid lg:grid-cols-4 lg:gap-6 xl:gap-8 w-full"
            : "grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4 lg:gap-6 xl:gap-8 w-full"
        }
      >
        {products.map((product, index) => (
          <ProductCard
            key={product.id}
            product={product}
            effect={effect}
            onOpen={onOpenDish}
            priority={isFirstSection && index < 4}
          />
        ))}
      </div>
    </section>
  );
}
