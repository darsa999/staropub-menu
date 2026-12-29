import { describe, expect, it } from "vitest";
import { EFFECT_LOADERS, effectForCategory } from "../src/motion/dishEffects.js";

const cat = (id, ka, en) => ({ id, title: { ka, en, ru: "" } });

describe("effectForCategory", () => {
  it.each([
    [cat("grill", "გრილი", "Grill"), "flame"],
    [cat("safirmo", "საფირმო კერძები", "Signature dishes"), "flame"],
    [cat("main dishes", "ძირითადი კერძები", "Main dishes"), "steam"],
    [cat("bakery", "ცომეული", "Bakery"), "steam"],
    [cat("khinkali", "ხინკალი", "khinkali"), "steam"],
    [cat("side", "გარნირი", "Side Dishes"), "steam"],
    [cat("soup", "წვნიანი კერძები", "Soups"), "steam"],
    [cat("hot_drink", "ჩაი-ყავა", "Tea & coffee"), "steam"],
    [cat("cold_dishes", "ცივი კერძები", "Cold Dishes"), "herbs"],
    [cat("cold meats", "ცივი ხორცეული", "Cold meats"), "sparkle"],
    [cat("snacks", "ლუდის სნექები", "beer snacks"), "sparkle"],
    [cat("sauces", "სოუსები", "Sauces"), "sparkle"],
    [cat("alcohol", "არაყი", "Vodka"), "frost"],
    [cat("soft drinks", "გამაგრილებელი სასმელები", "Soft drinks"), "bubbles"],
    [cat("beer", "ლუდი", "Beer"), "bubbles"],
    [cat("x1", "სხვა", "Other"), "sparkle"],
    [{}, "sparkle"],
  ])("%o → %s", (category, expected) => {
    expect(effectForCategory(category)).toBe(expected);
  });

  it("has a valid Lottie file for every effect", async () => {
    for (const load of Object.values(EFFECT_LOADERS)) {
      const { default: data } = await load();
      expect(data.layers.length).toBeGreaterThan(0);
      expect(data.op).toBeGreaterThan(0);
      for (const l of data.layers) {
        for (const prop of Object.values(l.ks)) {
          if (prop.a !== 1) continue;
          const times = prop.k.map((k) => k.t);
          expect(times).toEqual([...times].sort((a, b) => a - b));
        }
      }
    }
  });
});
