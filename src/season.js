/** New Year decorations are up from 15 December to 14 January (Old New Year), every year. */
export function newYearSeason(date = new Date()) {
  const month = date.getMonth();
  const day = date.getDate();
  if (month === 11 && day >= 15) return { year: date.getFullYear() + 1 };
  if (month === 0 && day <= 14) return { year: date.getFullYear() };
  return null;
}

/** `{ year }` while the decorations are up, otherwise null. */
export const NEW_YEAR = newYearSeason();
