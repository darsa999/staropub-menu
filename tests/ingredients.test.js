import { describe, expect, it } from "vitest";
import { INGREDIENT_KEYS, canTakeApart, ingredientsOf } from "../src/dish/ingredients.js";
import { layoutIngredients } from "../src/dish/layout.js";

const dish = (name, description = "") => ({ name: { ka: name }, description: { ka: description } });
const names = (...args) => ingredientsOf(dish(...args)).map((item) => item.name.ka);

describe("ingredientsOf", () => {
  it("reads a comma-separated description, without the amounts", () => {
    expect(names(
      "კანჭის მენიუ (6 პერსონაზე)",
      "კანჭი - 2.7კგ, მექსიკური კარტოფილი -350გრ, სოსისი - 5ც,ქათმის ფრთა - 4ც, მჟავის ასორტი - 400გრ. ტყემალი, მექსიკური სოუსი.  მეტის ჩვენება "
    )).toEqual(["ღორის კანჭი", "მექსიკური კარტოფილი", "სოსისი", "ქათმის ფრთები", "მჟავის ასორტი", "ტყემალი", "მექსიკური სოუსი"]);
  });

  it("reads the name when there is no description", () => {
    expect(names("კიტრი პომიდვრის სალათი ნიგვზით")).toEqual(["კიტრი", "პომიდორი", "ნიგოზი"]);
  });

  it("names the same thing once", () => {
    expect(names("ღორის მწვადი", "მწვადი ღორის ხორცისგან, ხახვი, ბროწეული")).toEqual(["ღორის მწვადი", "ხახვი", "ბროწეული"]);
  });

  it("does not show what the dish is made without", () => {
    expect(names("მთიულური ხინკალი", "ხინკალი უმწვანილოდ")).not.toContain("მწვანილი");
  });

  it("invents nothing when the menu does not say", () => {
    for (const name of ["ზბორნაია სოლიანკა", "ოსტრი", "ფხალის ასორტი", "ბითბურგერ", "ლიმონათი"]) expect(names(name)).toEqual([]);
    expect(names("სამეფო ხაჭაპური", "მომზადებულია სპეციალური რეცეპტით, დიდი რაოდენობით ყველით")).toEqual(["ცომი", "ყველი"]);
    expect(names("კეტჩუპი", "ტკბილი, ცხარე")).toEqual([]);
  });

  it("shows an ingredient it does not know as the menu writes it", () => {
    expect(names("ახალი კერძი", "ქათამი, ბრინჯი - 200გრ, მწვანილი")).toEqual(["ქათამი", "ბრინჯი", "მწვანილი"]);
  });

  it("does not take a single thing apart", () => {
    expect(canTakeApart(ingredientsOf(dish("სულგუნი")))).toBe(false);
    expect(ingredientsOf({})).toEqual([]);
  });

  it("has unique keys", () => {
    expect(new Set(INGREDIENT_KEYS).size).toBe(INGREDIENT_KEYS.length);
  });
});

describe("layoutIngredients", () => {
  it.each([2, 3, 4, 5, 6, 7, 9, 11])("keeps %i ingredients apart and on the stage", (count) => {
    for (const [w, h] of [[336, 340], [364, 455], [544, 480]]) {
      const { slots, radius } = layoutIngredients(count, w, h);
      expect(slots).toHaveLength(count);
      slots.forEach((a, i) => {
        expect(a.x - radius).toBeGreaterThanOrEqual(0);
        expect(a.x + radius).toBeLessThanOrEqual(w);
        expect(a.y - radius).toBeGreaterThanOrEqual(0);
        expect(a.y + radius).toBeLessThanOrEqual(h);
        for (const b of slots.slice(i + 1)) expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(radius * 2);
      });
    }
  });
});
