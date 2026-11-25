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

  return (
    <div
      role="toolbar"
      aria-label="Read aloud"
      className={cn(
        "bg-background/95 absolute bottom-4 left-1/2 z-10 flex -translate-x-1/2 items-center gap-1 rounded-full border px-2 py-1.5 shadow-lg backdrop-blur",
        className,
      )}
    >
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label="Previous sentence"
        disabled={!active || state.status === "loading"}
        onClick={onPrevious}
      >
        <SkipPreviousIcon />
      </Button>
      <Button
        size="icon"
        className="rounded-full"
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
        aria-label="Next sentence"
        disabled={!active || state.status === "loading"}
        onClick={onNext}
      >
        <SkipNextIcon />
      </Button>
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label="Stop"
        disabled={!active}
        onClick={onStop}
      >
        <StopIcon />
      </Button>

      <ScrollLockIndicator locked={scrollLocked} />
      <span
        role="status"
        title={state.error ?? undefined}
        className="text-muted-foreground w-44 truncate px-2 text-sm tabular-nums"
      >
        {statusText(state)}
      </span>

      <Select value={String(settings.speed)} onValueChange={(value) => value && onSpeedChange(Number(value))}>
        <SelectTrigger size="sm" className="w-20 rounded-full" aria-label="Speed">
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
        <SelectTrigger size="sm" className="hidden w-36 rounded-full sm:flex" aria-label="Voice">
          <SelectValue>
            {() => {
              const voice = VOICES.find((v) => v.id === settings.voice);
              return voice ? `${voice.label} (${voice.accent})` : settings.voice;
            }}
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
  );
}
