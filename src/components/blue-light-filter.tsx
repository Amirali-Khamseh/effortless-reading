"use client";

import { cn } from "cn";
import { useLayoutEffect, useSyncExternalStore } from "react";

import { NightlightIcon } from "@/components/icons";
import { TOUCH_SELECT } from "@/components/touch-targets";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  applyBlueLight,
  BLUE_LIGHT_LEVELS,
  getAppliedBlueLight,
  getStoredBlueLight,
  saveBlueLight,
  subscribeToBlueLight,
  type BlueLightLevel,
} from "@/lib/blue-light";

/** Picks how strongly the screen is tinted warm, or turns the tint off. */
export function BlueLightFilter() {
  const level = useSyncExternalStore(subscribeToBlueLight, getAppliedBlueLight, () => "off");

  // In development, React's Strict Mode remount can drop the attribute the
  // inline script set on <html>, so apply the saved level again before paint.
  useLayoutEffect(() => {
    applyBlueLight(getStoredBlueLight());
  }, []);

  const on = level !== "off";

  return (
    <Select value={level} onValueChange={(value) => value && saveBlueLight(value as BlueLightLevel)}>
      <SelectTrigger
        size="sm"
        aria-label="Blue light filter"
        title="Blue light filter"
        className={cn(
          "hover:bg-muted dark:hover:bg-muted border-transparent dark:bg-transparent",
          on && "text-amber-600 dark:text-amber-400",
          TOUCH_SELECT,
        )}
      >
        <SelectValue>
          {() => (
            <>
              <NightlightIcon />
              <span className="sr-only">
                {BLUE_LIGHT_LEVELS.find((option) => option.value === level)?.label}
              </span>
            </>
          )}
        </SelectValue>
      </SelectTrigger>
      <SelectContent align="end" alignItemWithTrigger={false}>
        {BLUE_LIGHT_LEVELS.map((option) => (
          <SelectItem key={option.value} value={option.value}>
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
