import { cn } from "cn";

type VinylProps = {
  /** The book's title; its first letter goes on the sleeve. */
  title: string;
  /** Whether the record turns. Pausing stops it where it is. */
  spinning: boolean;
  /** Height of the sleeve in pixels; the record peeks out to its right. */
  size: number;
  className?: string;
};

/** How far the record sticks out past the sleeve, as a share of the sleeve's width. */
const PEEK = 0.42;

const GROOVES = [
  // A light catching the grooves, which turns with the record so you can see it spin.
  "conic-gradient(from 20deg, transparent 0 8%, rgb(255 255 255 / 0.1) 13%, transparent 18% 58%, rgb(255 255 255 / 0.1) 63%, transparent 68%)",
  "repeating-radial-gradient(circle, #121212 0 1.5px, #202020 1.5px 3px)",
].join(", ");

const SLEEVE =
  "linear-gradient(135deg, var(--primary), color-mix(in oklch, var(--primary), black 55%))";

function initial(title: string) {
  return title.match(/[\p{L}\p{N}]/u)?.[0]?.toUpperCase() ?? "";
}

/** A record sleeve for the book, with the record turning behind it while reading. */
export function Vinyl({ title, spinning, size, className }: VinylProps) {
  return (
    <div
      aria-hidden
      className={cn("relative shrink-0", className)}
      style={{ width: size * (1 + PEEK), height: size }}
    >
      <div
        className={cn(
          "absolute top-[4%] aspect-square h-[92%] rounded-full shadow-md ring-1 ring-white/10",
          // Slower with reduced motion, but still turning so reading visibly runs.
          "animate-[spin_2.4s_linear_infinite] motion-reduce:animate-[spin_9s_linear_infinite]",
        )}
        style={{
          left: size * (1 + PEEK) - size * 0.92,
          background: GROOVES,
          // Inline, as the animation shorthand above would reset a class.
          animationPlayState: spinning ? "running" : "paused",
        }}
      >
        <div className="bg-primary absolute inset-[33%] rounded-full">
          <div className="absolute top-[14%] left-1/2 h-[24%] w-[9%] -translate-x-1/2 rounded-full bg-white/60" />
          <div className="absolute inset-[40%] rounded-full bg-neutral-950" />
        </div>
      </div>
      <div
        className="relative grid aspect-square h-full place-items-center overflow-hidden rounded-md shadow-sm"
        style={{ background: SLEEVE }}
      >
        <span
          className="font-semibold text-white drop-shadow-sm"
          style={{ fontSize: size * 0.42, lineHeight: 1 }}
        >
          {initial(title)}
        </span>
      </div>
    </div>
  );
}
