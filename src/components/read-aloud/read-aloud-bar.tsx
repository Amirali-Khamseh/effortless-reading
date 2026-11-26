"use client";

import { cn } from "cn";

import {
  PauseIcon,
  PlayArrowIcon,
  ProgressActivityIcon,
  SkipNextIcon,
  SkipPreviousIcon,
  StopIcon,
} from "@/components/icons";
import { TOUCH_ICON_BUTTON, TOUCH_SELECT } from "@/components/touch-targets";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { ReadAloudState } from "@/lib/tts/read-aloud-player";

import { ScrollLockIndicator } from "./scroll-lock-indicator";
import { SPEEDS, VOICES, type ReadAloudSettings } from "./voices";

type ReadAloudBarProps = {
  state: ReadAloudState;
  settings: ReadAloudSettings;
  scrollLocked: boolean;
  onToggle: () => void;
  onNext: () => void;
  onPrevious: () => void;
  onStop: () => void;
  onVoiceChange: (voice: string) => void;
  onSpeedChange: (speed: number) => void;
  className?: string;
};

/**
 * On phones the speed and voice pickers drop their arrows (and the voice its
 * accent) so both fit beside the playback buttons on a 360px screen.
 */
const COMPACT_SELECT = "rounded-full max-sm:px-2.5 max-sm:[&>svg]:hidden";

function statusText(state: ReadAloudState) {
  if (state.error) return "Couldn't start speech";
  switch (state.status) {
    case "loading":
      return state.progress !== null && state.progress < 1
        ? `Downloading voice ${Math.round(state.progress * 100)}%`
        : "Starting voice…";
    case "buffering":
      return "Preparing…";
    case "playing":
      return state.device === "wasm" ? "Reading (slow without WebGPU)" : "Reading";
    case "paused":
      return "Paused";
    default:
      return "Listen";
  }
}

export function ReadAloudBar({
  state,
  settings,
  scrollLocked,
  onToggle,
  onNext,
  onPrevious,
  onStop,
  onVoiceChange,
  onSpeedChange,
  className,
}: ReadAloudBarProps) {
  const active = state.status !== "idle";
  const busy = state.status === "loading" || state.status === "buffering";
  const playing = state.status === "playing" || state.status === "buffering";
  const voice = VOICES.find((v) => v.id === settings.voice);

  return (
    <div
      role="toolbar"
      aria-label="Read aloud"
      className={cn(
        "bg-background/95 absolute z-10 flex items-center gap-1 border shadow-lg backdrop-blur",
        // Phones: a card across the bottom, with the status on a row of its own.
        "right-3 bottom-3 left-3 mx-auto max-w-md flex-wrap rounded-2xl p-1.5",
        // Wider screens: a single pill in the middle.
        "sm:right-auto sm:bottom-4 sm:left-1/2 sm:max-w-none sm:-translate-x-1/2 sm:flex-nowrap sm:rounded-full sm:px-2",
        className,
      )}
    >
      <Button
        variant="ghost"
        size="icon-sm"
        className={TOUCH_ICON_BUTTON}
        aria-label="Previous sentence"
        disabled={!active || state.status === "loading"}
        onClick={onPrevious}
      >
        <SkipPreviousIcon />
      </Button>
      <Button
        size="icon"
        className="rounded-full pointer-coarse:size-10"
        aria-label={playing ? "Pause" : "Read aloud"}
        onClick={onToggle}
      >
        {busy ? (
          <ProgressActivityIcon className="animate-spin" />
        ) : playing ? (
          <PauseIcon />
        ) : (
          <PlayArrowIcon />
        )}
      </Button>
      <Button
        variant="ghost"
        size="icon-sm"
        className={TOUCH_ICON_BUTTON}
        aria-label="Next sentence"
        disabled={!active || state.status === "loading"}
        onClick={onNext}
      >
        <SkipNextIcon />
      </Button>
      <Button
        variant="ghost"
        size="icon-sm"
        className={TOUCH_ICON_BUTTON}
        aria-label="Stop"
        disabled={!active}
        onClick={onStop}
      >
        <StopIcon />
      </Button>

      <div className="flex min-w-0 items-center max-sm:order-first max-sm:basis-full">
        <ScrollLockIndicator locked={scrollLocked} />
        <span
          role="status"
          title={state.error ?? undefined}
          className="text-muted-foreground min-w-0 truncate px-2 text-sm tabular-nums sm:w-44"
        >
          {statusText(state)}
        </span>
      </div>

      <div className="ml-auto flex items-center gap-1">
        <Select value={String(settings.speed)} onValueChange={(value) => value && onSpeedChange(Number(value))}>
          <SelectTrigger size="sm" className={cn("sm:w-20", COMPACT_SELECT, TOUCH_SELECT)} aria-label="Speed">
            <SelectValue>{() => `${settings.speed}×`}</SelectValue>
          </SelectTrigger>
          <SelectContent>
            {SPEEDS.map((speed) => (
              <SelectItem key={speed} value={String(speed)}>
                {speed}×
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={settings.voice} onValueChange={(value) => value && onVoiceChange(value)}>
          <SelectTrigger size="sm" className={cn("sm:w-36", COMPACT_SELECT, TOUCH_SELECT)} aria-label="Voice">
            <SelectValue>
              {() =>
                voice ? (
                  <>
                    {voice.label}
                    <span className="max-sm:hidden">({voice.accent})</span>
                  </>
                ) : (
                  settings.voice
                )
              }
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            {VOICES.map((voice) => (
              <SelectItem key={voice.id} value={voice.id}>
                {voice.label} ({voice.accent})
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </div>
  );
}
