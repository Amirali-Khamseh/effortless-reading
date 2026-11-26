"use client";

import { useCallback, useEffect, useState, type RefObject } from "react";

/** How long the pointer and keyboard stay still before focus-mode controls fade out. */
const HIDE_CONTROLS_AFTER_MS = 2500;

/**
 * Focus mode shows only the document, filling the screen. Where the browser
 * allows it (not on iPhone), it also goes fullscreen, so leaving fullscreen
 * leaves focus mode too. F toggles it and Esc leaves it.
 */
export function useFocusMode() {
  const [focused, setFocused] = useState(false);

  const enter = useCallback(() => {
    setFocused(true);
    if (document.fullscreenEnabled && !document.fullscreenElement) {
      // Focus mode still works if the browser refuses.
      document.documentElement.requestFullscreen().catch(() => {});
    }
  }, []);

  const exit = useCallback(() => {
    setFocused(false);
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.repeat) return;
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (isTypingTarget(event.target)) return;

      if (event.key === "f" || event.key === "F") {
        if (focused) exit();
        else enter();
      } else if (event.key === "Escape" && focused) {
        exit();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [focused, enter, exit]);

  // Leaving fullscreen with Esc or the browser's own controls ends focus mode.
  useEffect(() => {
    if (!focused) return;
    const onFullscreenChange = () => {
      if (!document.fullscreenElement) setFocused(false);
    };
    document.addEventListener("fullscreenchange", onFullscreenChange);
    return () => document.removeEventListener("fullscreenchange", onFullscreenChange);
  }, [focused]);

  // Don't stay fullscreen after the document is closed.
  useEffect(
    () => () => {
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    },
    [],
  );

  return { focused, enter, exit };
}

/**
 * While `enabled`, hides the controls inside `controlsRef` once the pointer and
 * keyboard go idle, and shows them again on any movement. They stay while
 * hovered, focused from the keyboard, or while one of their menus is open.
 */
export function useAutoHideControls(
  enabled: boolean,
  controlsRef: RefObject<HTMLElement | null>,
) {
  const [idle, setIdle] = useState(false);

  useEffect(() => {
    if (!enabled) return;

    let timer: number | undefined;
    let mouse = true;
    const inUse = () =>
      !!controlsRef.current?.querySelector(
        // A tap leaves the control it hit in :hover, so hover only counts for a mouse.
        mouse ? ":hover, :focus-visible, [data-popup-open]" : ":focus-visible, [data-popup-open]",
      );
    const scheduleHide = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        if (inUse()) scheduleHide();
        else setIdle(true);
      }, HIDE_CONTROLS_AFTER_MS);
    };
    const show = (event: Event) => {
      if (event instanceof PointerEvent) mouse = event.pointerType === "mouse";
      setIdle(false);
      scheduleHide();
    };

    scheduleHide();
    const events = ["pointermove", "pointerdown", "keydown"] as const;
    for (const type of events) window.addEventListener(type, show);
    return () => {
      window.clearTimeout(timer);
      for (const type of events) window.removeEventListener(type, show);
      setIdle(false);
    };
  }, [enabled, controlsRef]);

  return enabled && idle;
}

function isTypingTarget(target: EventTarget | null) {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable ||
      !!target.closest("input, textarea, select, [role='combobox'], [role='listbox']"))
  );
}
