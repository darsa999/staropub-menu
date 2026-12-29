import React, { useRef, useEffect } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useLanguage } from "../context/LanguageContext";

export default function StickyCategoryNav({
  categories,
  activeCategoryId,
  onSelectCategory,
}) {
  const { getLocalizedField } = useLanguage();
  const scrollContainerRef = useRef(null);
  const activeTabRef = useRef(null);

  // Auto-scroll the horizontal category nav so that the active tab is centered/visible
  useEffect(() => {
    if (activeTabRef.current && scrollContainerRef.current) {
      const container = scrollContainerRef.current;
      const tab = activeTabRef.current;

      const containerRect = container.getBoundingClientRect();
      const tabRect = tab.getBoundingClientRect();

      // If the tab is out of view or near the edges, scroll it into view
      if (
        tabRect.left < containerRect.left + 40 ||
        tabRect.right > containerRect.right - 40
      ) {
        tab.scrollIntoView({
          behavior: "smooth",
          inline: "center",
          block: "nearest",
        });
      }
    }
  }, [activeCategoryId]);

  const handleArrowScroll = (direction) => {
    if (scrollContainerRef.current) {
      const scrollAmount = direction === "left" ? -260 : 260;
      scrollContainerRef.current.scrollBy({
        left: scrollAmount,
        behavior: "smooth",
      });
    }
  };

  if (!categories || categories.length === 0) return null;

  return (
    <div className="wood-beam wood-beam-low sticky top-20 z-30 w-full">
      <div className="w-full max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 relative flex items-center">
        
        {/* Left Arrow Button */}
        <button
          onClick={() => handleArrowScroll("left")}
          type="button"
          aria-label="Scroll categories left"
          className="hidden md:flex items-center justify-center w-8 h-8 rounded-full btn-brass transition-all mr-2 shrink-0"
        >
          <ChevronLeft className="w-4 h-4 stroke-[2.5]" />
        </button>

        {/* Scrollable Tabs Row */}
        <div
          ref={scrollContainerRef}
          className="flex-1 flex items-center space-x-6 sm:space-x-8 overflow-x-auto no-scrollbar scroll-smooth py-0.5"
        >
          {categories.map((cat) => {
            const isActive = activeCategoryId === cat.id;
            const title = getLocalizedField(cat.title || cat.name);

            return (
              <button
                key={cat.id}
                ref={isActive ? activeTabRef : null}
                onClick={() => onSelectCategory(cat.id)}
                type="button"
                className={`group py-3.5 whitespace-nowrap text-sm sm:text-base transition-all flex items-center shrink-0 border-b-2 font-medium ${
                  isActive
                    ? "border-[#e3b765] text-[#fdf3dc] font-bold"
                    : "border-transparent text-[#d3bd97] hover:text-[#fdf3dc]"
                }`}
              >
                <span className="relative">
                  {title}
                  {cat.products && (
                    <span
                      className={`ml-1.5 text-xs px-1.5 py-0.5 rounded-full transition-colors ${
                        isActive
                          ? "bg-[#e3b765] text-[#20150d] font-bold"
                          : "bg-black/40 text-[#d3bd97]"
                      }`}
                    >
                      {cat.products.length}
                    </span>
                  )}
                </span>
              </button>
            );
          })}
        </div>

        {/* Right Arrow Button */}
        <button
          onClick={() => handleArrowScroll("right")}
          type="button"
          aria-label="Scroll categories right"
          className="hidden md:flex items-center justify-center w-8 h-8 rounded-full btn-brass transition-all ml-2 shrink-0"
        >
          <ChevronRight className="w-4 h-4 stroke-[2.5]" />
        </button>

      </div>
    </div>
  );
}
