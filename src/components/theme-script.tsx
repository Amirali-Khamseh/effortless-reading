"use client";

import { blueLightScript } from "@/lib/blue-light";
import { themeScript } from "@/lib/theme";

/**
 * Applies the saved theme and blue light filter before the first paint. The
 * script only needs to run from the server HTML; on the client it is marked
 * inert so React doesn't warn about rendering a <script> tag.
 */
export function ThemeScript() {
  return (
    <script
      type={typeof window === "undefined" ? "text/javascript" : "text/plain"}
      suppressHydrationWarning
      dangerouslySetInnerHTML={{ __html: `${themeScript};${blueLightScript}` }}
    />
  );
}
