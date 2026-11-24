/** Kokoro voices offered in the player, best rated first. */
export const VOICES = [
  { id: "af_heart", label: "Heart", accent: "US" },
  { id: "af_bella", label: "Bella", accent: "US" },
  { id: "af_nicole", label: "Nicole", accent: "US" },
  { id: "am_michael", label: "Michael", accent: "US" },
  { id: "am_fenrir", label: "Fenrir", accent: "US" },
  { id: "am_puck", label: "Puck", accent: "US" },
  { id: "bf_emma", label: "Emma", accent: "UK" },
  { id: "bm_george", label: "George", accent: "UK" },
  { id: "bm_fable", label: "Fable", accent: "UK" },
] as const;

export const SPEEDS = [0.75, 1, 1.25, 1.5, 1.75, 2] as const;

export type ReadAloudSettings = { voice: string; speed: number };

const STORAGE_KEY = "effortless-reading:read-aloud";
const DEFAULTS: ReadAloudSettings = { voice: "af_heart", speed: 1 };

export function loadSettings(): ReadAloudSettings {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}") as Partial<ReadAloudSettings>;
    return {
      voice: VOICES.some((v) => v.id === saved.voice) ? saved.voice! : DEFAULTS.voice,
      speed: SPEEDS.includes(saved.speed as never) ? saved.speed! : DEFAULTS.speed,
    };
  } catch {
    return DEFAULTS;
  }
}

export function saveSettings(settings: ReadAloudSettings) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Storage can be unavailable (private mode); settings just won't persist.
  }
}
