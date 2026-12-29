import { describe, expect, it } from "vitest";
import { newYearSeason } from "../src/season.js";

describe("newYearSeason", () => {
  it.each([
    [2026, 11, 14, null],
    [2026, 11, 15, 2027],
    [2026, 11, 31, 2027],
    [2027, 0, 1, 2027],
    [2027, 0, 14, 2027],
    [2027, 0, 15, null],
    [2027, 6, 1, null],
  ])("%i-%i-%i → %s", (y, m, d, year) => {
    expect(newYearSeason(new Date(y, m, d))?.year ?? null).toBe(year);
  });
});
