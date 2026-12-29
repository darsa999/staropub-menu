import React from "react";
import { Beer, UtensilsCrossed } from "lucide-react";
import SearchBar from "../components/SearchBar";
import CategoriesGrid from "../components/CategoriesGrid";
import ViewSwitcherToggle from "../components/ViewSwitcherToggle";
import LoadError from "../components/LoadError";
import { useLanguage } from "../context/LanguageContext";
import { NEW_YEAR } from "../season";

const cheers = () => window.dispatchEvent(new CustomEvent("staropub:cheers"));

export default function HomePage({
  categories,
  isLoading,
  loadError,
  onRetry,
  searchQuery,
  onSearchChange,
  onSelectCategory,
  onViewAllProducts,
  onSearchSubmit,
}) {
  const { t } = useLanguage();

  return (
    <div className="w-full">
      {/* The 3D bar (PubBackdrop) shows through here; tapping it clinks the mugs. */}
      <section className="hero" onClick={cheers}>
        <div className="hero-copy">
          {NEW_YEAR && <p className="ny-greeting">{t("newYearGreeting").replace("{year}", NEW_YEAR.year)}</p>}
          <h2 className="hero-title">{t("heroTitle")}</h2>
          <p className="hero-text">{t("footerSlogan")}</p>
          <div className="flex flex-wrap gap-3" onClick={(e) => e.stopPropagation()}>
            <button type="button" onClick={onViewAllProducts} className="btn-brass hero-button">
              <UtensilsCrossed className="w-5 h-5" />
              <span>{t("allProducts")}</span>
            </button>
            <button type="button" onClick={cheers} className="btn-glass hero-button">
              <Beer className="w-5 h-5" />
              <span>{t("cheers")}</span>
            </button>
          </div>
        </div>
      </section>

      <SearchBar
        searchQuery={searchQuery}
        onSearchChange={onSearchChange}
        onSearchSubmit={onSearchSubmit}
      />

      <div className="flex items-center justify-between gap-3 mb-9">
        <h2 className="plaque plaque-heading">{t("categoriesTitle")}</h2>
        <ViewSwitcherToggle />
      </div>

      {loadError && !isLoading ? (
        <LoadError onRetry={onRetry} />
      ) : (
        <CategoriesGrid
          categories={categories}
          onSelectCategory={onSelectCategory}
          isLoading={isLoading}
        />
      )}
    </div>
  );
}
