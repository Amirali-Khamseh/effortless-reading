"use client";

import { useEffect, useRef, useState, type RefObject } from "react";

import type { ReadAloudState, SentenceSource } from "@/lib/tts/read-aloud-player";
import {
  locksScroll,
  ReadAloudSession,
  type ReadAloudSurface,
} from "@/lib/tts/read-aloud-session";

import { loadSettings, saveSettings, type ReadAloudSettings } from "./voices";

const IDLE: ReadAloudState = { status: "idle", progress: null, device: null, error: null };

/** Gives reading aloud a document's sentences and the view they're shown in. */
export type ReadAloudSource = (container: HTMLElement) => {
  text: SentenceSource;
  surface: ReadAloudSurface;
};

/** Reading aloud for a document; `source` is null until the document is ready. */
export function useReadAloud(
  title: string,
  containerRef: RefObject<HTMLDivElement | null>,
  source: ReadAloudSource | null,
) {
  const [state, setState] = useState<ReadAloudState>(IDLE);
  const [settings, setSettings] = useState<ReadAloudSettings>(loadSettings);
  const sessionRef = useRef<ReadAloudSession | null>(null);
  const settingsRef = useRef(settings);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || !source) return;
    const { text, surface } = source(container);
    const session = new ReadAloudSession(text, surface, container, setState, title);
    session.player.configure(settingsRef.current);
    sessionRef.current = session;
    return () => {
      session.dispose();
      sessionRef.current = null;
    };
  }, [source, title, containerRef]);

  const updateSettings = (patch: Partial<ReadAloudSettings>) => {
    const next = { ...settingsRef.current, ...patch };
    settingsRef.current = next;
    setSettings(next);
    saveSettings(next);
    sessionRef.current?.player.configure(patch);
  };

  return {
    sessionRef,
    state,
    /** Reading holds the view on the sentence; the page can't be changed until paused. */
    scrollLocked: locksScroll(state.status),
    settings,
    setVoice: (voice: string) => updateSettings({ voice }),
    setSpeed: (speed: number) => updateSettings({ speed }),
    toggle: () => sessionRef.current?.toggle(),
    next: () => void sessionRef.current?.player.next(),
    previous: () => void sessionRef.current?.player.previous(),
    stop: () => sessionRef.current?.player.stop(),
    handleClick: (event: MouseEvent) => void sessionRef.current?.handleClick(event),
  };
}

export type ReadAloud = ReturnType<typeof useReadAloud>;
