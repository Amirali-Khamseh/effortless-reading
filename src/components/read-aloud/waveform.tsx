import { cn } from "cn";
import { useMemo } from "react";

const BARS = 48;

/** A small seeded random number generator (mulberry32), so a book always gets the same shape. */
function random(seed: string) {
  let state = 0;
  for (const char of seed) state = (Math.imul(state, 31) + char.codePointAt(0)!) | 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Bar heights from 0.2 to 1, smoothed so neighbours rise and fall together like speech. */
export function barHeights(seed: string, count = BARS): number[] {
  const next = random(seed);
  const raw = Array.from({ length: count }, next);
  return raw.map((_, i) => {
    const around = [raw[i - 1] ?? raw[i], raw[i], raw[i + 1] ?? raw[i]];
    const smooth = (around[0] + 2 * around[1] + around[2]) / 4;
    return 0.2 + 0.8 * smooth ** 1.4;
  });
}

type WaveformProps = {
  /** Gives each book its own shape. */
  seed: string;
  /** How much of the book is behind, from 0 to 1. */
  progress: number;
  label: string;
  className?: string;
};

/** A waveform that fills in from the left as the book goes on. */
export function Waveform({ seed, progress, label, className }: WaveformProps) {
  const heights = useMemo(() => barHeights(seed), [seed]);
  const filled = Math.round(Math.min(1, Math.max(0, progress)) * heights.length);

  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(progress * 100)}
      className={cn("flex h-8 items-center gap-[3px]", className)}
    >
      {heights.map((height, i) => (
        <span
          key={i}
          className={cn(
            "min-w-0.5 flex-1 rounded-full transition-colors duration-300",
            i < filled ? "bg-primary" : "bg-foreground/15",
          )}
          style={{ height: `${height * 100}%` }}
        />
      ))}
    </div>
  );
}
