import React from "react";
import { NEW_YEAR } from "../season";

/** A string of small lights hanging from a wooden beam. The parent must be positioned. */
export function NewYearLights() {
  return NEW_YEAR && <div aria-hidden="true" className="ny-lights" />;
}

/** Santa hat for the corner of the logo. */
export function NewYearHat() {
  return NEW_YEAR && (
    <svg aria-hidden="true" className="ny-hat" viewBox="0 0 40 32">
      <path d="M5 24C7 9 17 2 27 5c6 2 9 8 9 14-3-4-6-6-9-6 2 3 3 7 3 11z" fill="#c4201f" />
      <path d="M12 23c1-8 6-14 13-16-9 0-16 6-18 16z" fill="#e5483f" opacity=".7" />
      <rect x="2" y="22" width="31" height="8" rx="4" fill="#fdf8ee" />
      <circle cx="36" cy="20" r="4" fill="#fdf8ee" />
    </svg>
  );
}
