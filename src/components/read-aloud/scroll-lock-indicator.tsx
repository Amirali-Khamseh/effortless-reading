import { cn } from "cn";

/** The lock body and keyhole of Material Symbols' rounded `lock` icon. */
const BODY =
  "M220-80q-24.75 0-42.37-17.63Q160-115.25 160-140v-434q0-24.75 17.63-42.38Q195.25-634 220-634h520q24.75 0 42.38 17.62Q800-598.75 800-574v434q0 24.75-17.62 42.37Q764.75-80 740-80H220Zm0-60h520v-434H220v434Zm314.5-162.03Q557-324.06 557-355q0-30-22.67-54.5t-54.5-24.5q-31.83 0-54.33 24.5t-22.5 55q0 30.5 22.67 52.5t54.5 22q31.83 0 54.33-22.03Z";

/** Its shackle as a separate stroke, so it can open and close. */
const SHACKLE = "M320-634v-96a160 160 0 0 1 320 0v96";

type ScrollLockIndicatorProps = {
  locked: boolean;
  /**
   * `chip`: a small round badge. `sleeve`: a bolder white lock filling the
   * player's record sleeve.
   */
  variant?: "chip" | "sleeve";
};

/**
 * A padlock showing whether reading has locked scrolling. When it unlocks,
 * the shackle springs up and swings open around its left leg; when it locks,
 * it snaps back in.
 */
export function ScrollLockIndicator({ locked, variant = "chip" }: ScrollLockIndicatorProps) {
  const label = locked ? "Scrolling locked while reading. Pause to scroll." : "Scrolling unlocked";
  const sleeve = variant === "sleeve";

  return (
    <span
      role="img"
      aria-label={label}
      title={label}
      className={cn(
        "grid shrink-0 place-items-center transition-colors duration-300",
        sleeve
          ? "size-full text-white drop-shadow-sm"
          : cn("size-7 rounded-full", locked ? "bg-primary/15 text-primary" : "text-muted-foreground"),
      )}
    >
      <svg
        viewBox="0 -960 960 960"
        className={cn("overflow-visible", sleeve ? "size-[55%]" : "size-4.5")}
        aria-hidden
      >
        <path
          d={SHACKLE}
          fill="none"
          stroke="currentColor"
          strokeWidth={sleeve ? 100 : 60}
          strokeLinecap="round"
          // A couple of pixels of motion, so it stays with reduced motion, minus the bounce.
          className="transition-transform duration-500 ease-[cubic-bezier(0.34,1.56,0.64,1)] motion-reduce:duration-300 motion-reduce:ease-out"
          style={{
            transformBox: "view-box",
            transformOrigin: "320px -634px",
            transform: locked ? "translateY(0) rotate(0deg)" : "translateY(-90px) rotate(-20deg)",
          }}
        />
        {/* Stroking the outline as well thickens it, for the bolder sleeve lock. */}
        <path
          d={BODY}
          fill="currentColor"
          stroke={sleeve ? "currentColor" : undefined}
          strokeWidth={sleeve ? 40 : undefined}
          strokeLinejoin="round"
        />
      </svg>
    </span>
  );
}
