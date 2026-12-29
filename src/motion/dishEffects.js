/** @typedef {"steam" | "flame" | "bubbles" | "frost" | "herbs" | "sparkle"} DishEffect */

/** Each animation is its own small chunk, fetched when a dish that uses it is first seen. */
export const EFFECT_LOADERS = {
  steam: () => import("../assets/lottie/steam.json"),
  flame: () => import("../assets/lottie/flame.json"),
  bubbles: () => import("../assets/lottie/bubbles.json"),
  frost: () => import("../assets/lottie/frost.json"),
  herbs: () => import("../assets/lottie/herbs.json"),
  sparkle: () => import("../assets/lottie/sparkle.json"),
};

// Matched against the category id and its names, first hit wins, so that categories
// added later in the admin panel get a fitting effect too.
const RULES = [
  [/hot.?drink|tea|coffee|ჩაი|ყავა/, "steam"],
  [/soft.?drink|beverage|lemonade|გამაგრილებელ|ლიმონათ/, "bubbles"],
  [/snack|სნექ|sauce|სოუს|cold.?meat|ცივი ხორც/, "sparkle"],
  [/beer|ლუდი/, "bubbles"],
  [/alcohol|vodka|არაყ|whisk|ვისკ|ice.?cream|ნაყინ/, "frost"],
  [/salad|სალათ|cold|ცივი/, "herbs"],
  [/grill|bbq|barbecue|გრილ|მწვად|safirmo|signature|საფირმო/, "flame"],
  [/main|hot|soup|bakery|khinkali|side|pizza|ძირითად|წვნიან|ცომ|ხინკალ|გარნირ|პიცა|ცხელ/, "steam"],
];

/** @returns {DishEffect} */
export function effectForCategory(category) {
  const title = category?.title || category?.name || "";
  const names = typeof title === "object" ? Object.values(title).join(" ") : title;
  const text = `${category?.id ?? ""} ${names}`.toLowerCase();
  return RULES.find(([pattern]) => pattern.test(text))?.[1] ?? "sparkle";
}
