"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import type { PDFDocumentProxy } from "pdfjs-dist";
import type { PDFViewer } from "pdfjs-dist/web/pdf_viewer.mjs";

import type { ReadAloudState } from "@/lib/tts/read-aloud-player";
import { locksScroll, ReadAloudSession } from "@/lib/tts/read-aloud-session";

import { loadSettings, saveSettings, type ReadAloudSettings } from "./voices";

const IDLE: ReadAloudState = { status: "idle", progress: null, device: null, error: null };

export function useReadAloud(
  pdf: PDFDocumentProxy,
  title: string,
  containerRef: RefObject<HTMLDivElement | null>,
  viewerRef: RefObject<PDFViewer | null>,
) {
  const [state, setState] = useState<ReadAloudState>(IDLE);
  const [settings, setSettings] = useState<ReadAloudSettings>(loadSettings);
  const sessionRef = useRef<ReadAloudSession | null>(null);
  const settingsRef = useRef(settings);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const session = new ReadAloudSession(
      pdf,
      container,
      () => viewerRef.current,
      setState,
      title,
    );
    session.player.configure(settingsRef.current);
    sessionRef.current = session;
    return () => {
      session.dispose();
      sessionRef.current = null;
    };
  }, [pdf, title, containerRef, viewerRef]);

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
