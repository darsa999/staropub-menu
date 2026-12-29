import React from "react";
import CategoryCard from "./CategoryCard";
import { useViewMode } from "../context/ViewModeContext";

export default function CategoriesGrid({ categories, onSelectCategory, isLoading }) {
  const { viewMode } = useViewMode();

  if (isLoading || !Array.isArray(categories) || categories.length === 0) {
    return (
      <div
        className={
          viewMode === "list"
            ? "flex flex-col gap-3 lg:grid lg:grid-cols-4 lg:gap-x-6 lg:gap-y-9 xl:gap-x-8 w-full"
            : "grid grid-cols-2 gap-x-3 gap-y-9 sm:gap-x-4 md:grid-cols-3 lg:grid-cols-4 lg:gap-x-6 xl:gap-x-8 w-full"
        }
      >
        {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
          <div
            key={i}
            className="board board-loading"
          >
            <div className="w-full aspect-[4/3] bg-black/40 rounded-md" />
            <div className="h-11" />
          </div>
        ))}
      </div>
    );
  }

  return (
    <div
      className={
        viewMode === "list"
          ? "flex flex-col gap-3 lg:grid lg:grid-cols-4 lg:gap-x-6 lg:gap-y-9 xl:gap-x-8 w-full"
          : "grid grid-cols-2 gap-x-3 gap-y-9 sm:gap-x-4 md:grid-cols-3 lg:grid-cols-4 lg:gap-x-6 xl:gap-x-8 w-full"
      }
    >
      {categories.map((category, index) => (
        <CategoryCard
          key={category.id}
          category={category}
          onClick={onSelectCategory}
          priority={index < 4}
        />
      ))}
    </div>
  );
}
