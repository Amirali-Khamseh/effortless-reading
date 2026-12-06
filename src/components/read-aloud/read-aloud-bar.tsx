"use client";

import { cn } from "cn";
import type { Ref } from "react";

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
import { Waveform } from "./waveform";

type ReadAloudBarProps = {
  title: string;
  /** The page in view and how many there are, for the progress waveform. */
  page: number;
  pageCount: number;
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
  ref?: Ref<HTMLDivElement>;
};

/**
 * On phones the speed and voice pickers drop their arrows so both fit beside
 * the other controls on a 360px screen.
 */
const COMPACT_SELECT = "rounded-full max-sm:px-2.5 max-sm:[&>svg]:hidden";

/** The tile beside the title, in the brand colors. */
const TILE =
  "linear-gradient(135deg, var(--primary), color-mix(in oklch, var(--primary), black 55%))";

/** What the player is doing, or nothing before reading starts. */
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
      return "";
  }
}

/**
 * The read-aloud player: a tile showing whether scrolling is locked, the
 * title, a waveform that fills in through the book, and the controls, in one
 * row from tablet width. Narrower screens wrap the waveform and settings onto
 * a second row.
 */
export function ReadAloudBar({
  title,
  page,
  pageCount,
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
  ref,
}: ReadAloudBarProps) {
  const active = state.status !== "idle";
  const busy = state.status === "loading" || state.status === "buffering";
  const playing = state.status === "playing" || state.status === "buffering";
  const canSkip = active && state.status !== "loading";
  const voice = VOICES.find((v) => v.id === settings.voice);

  return (
    <div
      ref={ref}
      role="toolbar"
      aria-label="Read aloud"
      className={cn(
        "bg-background/95 absolute inset-x-3 bottom-3 z-10 mx-auto flex max-w-5xl flex-wrap items-center gap-x-3 gap-y-2 rounded-2xl border p-2 shadow-lg backdrop-blur sm:bottom-4 md:flex-nowrap",
        className,
      )}
    >
      <div className="flex min-w-40 flex-1 items-center gap-3 md:max-w-52">
        <div
          className="grid size-10 shrink-0 place-items-center rounded-md shadow-sm"
          style={{ background: TILE }}
        >
          <ScrollLockIndicator locked={scrollLocked} variant="tile" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium" title={title}>
            {title}
          </p>
          <p
            role="status"
            title={state.error ?? undefined}
            className="text-muted-foreground truncate text-xs empty:hidden"
          >
            {statusText(state)}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-1">
        <Button
          variant="ghost"
          size="icon-sm"
          className={TOUCH_ICON_BUTTON}
          aria-label="Previous sentence"
          disabled={!canSkip}
          onClick={onPrevious}
        >
          <SkipPreviousIcon />
        </Button>
        <Button
          size="icon"
          className="size-10 rounded-full [&_svg:not([class*='size-'])]:size-5"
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
          disabled={!canSkip}
          onClick={onNext}
        >
          <SkipNextIcon />
        </Button>
      </div>

      {/*
        Below tablet width the waveform moves to the last row: on its own on
        small tablets, beside the settings on phones, where it shows every
        other bar and leaves the page numbers to the toolbar.
      */}
      <div className="text-muted-foreground flex min-w-0 items-center gap-2 text-xs tabular-nums max-md:order-last max-sm:flex-1 max-sm:basis-20 sm:max-md:basis-full sm:max-md:px-1 md:min-w-28 md:flex-1">
        <span className="shrink-0 max-sm:hidden">{page}</span>
        <Waveform
          className="min-w-0 flex-1 max-sm:gap-0.5 max-sm:[&>span:nth-child(even)]:hidden"
          seed={title}
          progress={pageCount ? page / pageCount : 0}
          label={`Page ${page} of ${pageCount}`}
        />
        <span className="shrink-0 max-sm:hidden">{pageCount}</span>
      </div>

      <div className="flex items-center gap-1">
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
        <Select
          value={String(settings.speed)}
          onValueChange={(value) => value && onSpeedChange(Number(value))}
        >
          <SelectTrigger
            size="sm"
            className={cn("sm:w-20", COMPACT_SELECT, TOUCH_SELECT)}
            aria-label="Speed"
          >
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
          <SelectTrigger
            size="sm"
            className={cn("sm:w-24 lg:w-32", COMPACT_SELECT, TOUCH_SELECT)}
            aria-label="Voice"
          >
            <SelectValue>
              {() =>
                voice ? (
                  <>
                    {voice.label}
                    <span className="max-lg:hidden">({voice.accent})</span>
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
