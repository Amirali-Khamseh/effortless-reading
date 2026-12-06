"use client";

import { cn } from "cn";
import { useState, type Ref } from "react";

import {
  KeyboardArrowDownIcon,
  KeyboardArrowUpIcon,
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
import { Vinyl } from "./vinyl";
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
 * On phones the speed and voice pickers drop their arrows (and the voice its
 * accent) so both fit beside the playback buttons on a 360px screen.
 */
const COMPACT_SELECT = "rounded-full max-sm:px-2.5 max-sm:[&>svg]:hidden";

const EXPANDED_KEY = "effortless-reading:player-expanded";

function loadExpanded() {
  try {
    return localStorage.getItem(EXPANDED_KEY) !== "false";
  } catch {
    return true;
  }
}

function saveExpanded(expanded: boolean) {
  try {
    localStorage.setItem(EXPANDED_KEY, String(expanded));
  } catch {
    // Storage can be unavailable (private mode); the player just opens expanded.
  }
}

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
      return "Press play to listen";
  }
}

/**
 * The read-aloud player: a now-playing card with the book's sleeve, a record
 * that turns while reading and a waveform that fills in through the book. It
 * folds down to a single row to show more of the page.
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
  const [expanded, setExpanded] = useState(loadExpanded);
  const active = state.status !== "idle";
  const busy = state.status === "loading" || state.status === "buffering";
  const playing = state.status === "playing" || state.status === "buffering";
  const canSkip = active && state.status !== "loading";
  const voice = VOICES.find((v) => v.id === settings.voice);

  const toggleExpanded = () => {
    setExpanded(!expanded);
    saveExpanded(!expanded);
  };

  const status = (
    <span role="status" title={state.error ?? undefined} className="block truncate">
      {statusText(state)}
    </span>
  );

  const playButton = (large: boolean) => (
    <Button
      size="icon"
      className={cn(
        "rounded-full",
        large ? "size-12 [&_svg:not([class*='size-'])]:size-6" : "pointer-coarse:size-10",
      )}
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
  );

  const skipButton = (direction: "previous" | "next") => (
    <Button
      variant="ghost"
      size="icon-sm"
      className={TOUCH_ICON_BUTTON}
      aria-label={direction === "previous" ? "Previous sentence" : "Next sentence"}
      disabled={!canSkip}
      onClick={direction === "previous" ? onPrevious : onNext}
    >
      {direction === "previous" ? <SkipPreviousIcon /> : <SkipNextIcon />}
    </Button>
  );

  const expandButton = (
    <Button
      variant="ghost"
      size="icon-sm"
      className={TOUCH_ICON_BUTTON}
      aria-label={expanded ? "Minimize player" : "Expand player"}
      title={expanded ? "Minimize player" : "Expand player"}
      onClick={toggleExpanded}
    >
      {expanded ? <KeyboardArrowDownIcon /> : <KeyboardArrowUpIcon />}
    </Button>
  );

  const card = cn(
    "bg-background/95 absolute inset-x-3 bottom-3 z-10 mx-auto border shadow-lg backdrop-blur sm:bottom-4",
    className,
  );

  if (!expanded) {
    return (
      <div
        ref={ref}
        role="toolbar"
        aria-label="Read aloud"
        className={cn(card, "flex max-w-sm items-center gap-1 rounded-full p-1.5 pl-3")}
      >
        <Vinyl title={title} spinning={playing} size={28} className="mr-1" />
        <ScrollLockIndicator locked={scrollLocked} />
        <div className="text-muted-foreground min-w-0 flex-1 pr-1.5 text-sm">{status}</div>
        {skipButton("previous")}
        {playButton(false)}
        {skipButton("next")}
        {expandButton}
      </div>
    );
  }

  return (
    <div
      ref={ref}
      role="toolbar"
      aria-label="Read aloud"
      className={cn(card, "max-w-md rounded-2xl p-4 pb-3")}
    >
      <div className="flex items-start gap-4">
        <Vinyl title={title} spinning={playing} size={64} />
        <div className="min-w-0 flex-1 self-center">
          <p className="truncate font-semibold" title={title}>
            {title}
          </p>
          <div className="text-muted-foreground text-sm">{status}</div>
          <p className="text-muted-foreground truncate text-xs">
            {voice ? `${voice.label} (${voice.accent})` : settings.voice} · {settings.speed}×
          </p>
        </div>
        <div className="-mt-1 -mr-1 flex items-center">
          <ScrollLockIndicator locked={scrollLocked} />
          {expandButton}
        </div>
      </div>

      <Waveform
        className="mt-4"
        seed={title}
        progress={pageCount ? page / pageCount : 0}
        label="Place in the book"
      />
      <div className="text-muted-foreground mt-1.5 flex justify-between text-xs tabular-nums">
        <span>Page {page}</span>
        <span>
          {pageCount} {pageCount === 1 ? "page" : "pages"}
        </span>
      </div>

      <div className="mt-2 grid grid-cols-[1fr_auto_1fr] items-center gap-2">
        <div className="flex items-center gap-1 justify-self-start">
          <Button
            variant="ghost"
            size="icon-sm"
            className={cn("max-[22rem]:hidden", TOUCH_ICON_BUTTON)}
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
        </div>

        <div className="flex items-center gap-2">
          {skipButton("previous")}
          {playButton(true)}
          {skipButton("next")}
        </div>

        <Select value={settings.voice} onValueChange={(value) => value && onVoiceChange(value)}>
          <SelectTrigger
            size="sm"
            className={cn("justify-self-end sm:w-32", COMPACT_SELECT, TOUCH_SELECT)}
            aria-label="Voice"
          >
            <SelectValue>{() => voice?.label ?? settings.voice}</SelectValue>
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
