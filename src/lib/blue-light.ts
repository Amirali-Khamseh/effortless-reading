/**
 * The blue light filter tints the whole screen warm, like a phone's night
 * mode. The level is set as `data-blue-light` on <html>, and globals.css draws
 * the tint from it.
 */

export const BLUE_LIGHT_LEVELS = [
  { value: "off", label: "Off" },
  { value: "low", label: "Low" },
  { value: "medium", label: "Medium" },
  { value: "high", label: "High" },
] as const;

export type BlueLightLevel = (typeof BLUE_LIGHT_LEVELS)[number]["value"];

export const BLUE_LIGHT_STORAGE_KEY = "effortless-reading:blue-light";

const ATTRIBUTE = "data-blue-light";
const ON_LEVELS = BLUE_LIGHT_LEVELS.map((level) => level.value).filter((v) => v !== "off");

function isLevel(value: unknown): value is BlueLightLevel {
  return BLUE_LIGHT_LEVELS.some((level) => level.value === value);
}

/** Runs inline in <head> before the first paint, so a saved filter never flashes off. */
export const blueLightScript = `(function(){try{var l=localStorage.getItem("${BLUE_LIGHT_STORAGE_KEY}");if(${JSON.stringify(ON_LEVELS)}.indexOf(l)>=0)document.documentElement.setAttribute("${ATTRIBUTE}",l)}catch(e){}})()`;

export function getStoredBlueLight(): BlueLightLevel {
  try {
    const value = localStorage.getItem(BLUE_LIGHT_STORAGE_KEY);
    return isLevel(value) ? value : "off";
  } catch {
    return "off";
  }
}

export function getAppliedBlueLight(): BlueLightLevel {
  const value = document.documentElement.getAttribute(ATTRIBUTE);
  return isLevel(value) ? value : "off";
}

export function applyBlueLight(level: BlueLightLevel) {
  if (level === "off") document.documentElement.removeAttribute(ATTRIBUTE);
  else document.documentElement.setAttribute(ATTRIBUTE, level);
}

export function saveBlueLight(level: BlueLightLevel) {
  try {
    localStorage.setItem(BLUE_LIGHT_STORAGE_KEY, level);
  } catch {
    // Storage can be unavailable (private mode); the filter still applies for now.
  }
  applyBlueLight(level);
}

/** Calls `onChange` whenever the filter level on <html> changes. */
export function subscribeToBlueLight(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: [ATTRIBUTE] });
  return () => observer.disconnect();
}
