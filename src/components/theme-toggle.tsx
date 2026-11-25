"use client";

import { useEffect, useLayoutEffect, useSyncExternalStore } from "react";

import { DarkModeIcon, LightModeIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import {
  applyTheme,
  followSystemTheme,
  getAppliedTheme,
  getStoredTheme,
  getSystemTheme,
  saveTheme,
  subscribeToTheme,
} from "@/lib/theme";

export function ThemeToggle() {
  const isDark = useSyncExternalStore(
    subscribeToTheme,
    () => getAppliedTheme() === "dark",
    () => false,
  );

  // In development, React's Strict Mode remount resets the class the inline
  // script put on <html>, so apply the theme again before paint.
  useLayoutEffect(() => {
    applyTheme(getStoredTheme() ?? getSystemTheme());
  }, []);

  useEffect(followSystemTheme, []);

  return (
    <Button
      variant="ghost"
      size="icon-sm"
      aria-label="Dark theme"
      aria-pressed={isDark}
      title={isDark ? "Switch to light theme" : "Switch to dark theme"}
      onClick={() => saveTheme(getAppliedTheme() === "dark" ? "light" : "dark")}
    >
      {/* Both icons are rendered and CSS picks one, so the server markup is right too. */}
      <DarkModeIcon className="dark:hidden" />
      <LightModeIcon className="hidden dark:block" />
    </Button>
  );
}
