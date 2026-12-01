"use client";

import { cn } from "cn";
import { useRef, type ReactNode } from "react";

import { CloseIcon, FullscreenExitIcon, FullscreenIcon } from "@/components/icons";
import { ReadAloudBar } from "@/components/read-aloud/read-aloud-bar";
import type { ReadAloud } from "@/components/read-aloud/use-read-aloud";
import { TOUCH_ICON_BUTTON } from "@/components/touch-targets";
import { Button } from "@/components/ui/button";
import { useAutoHideControls, useFocusMode } from "@/components/use-focus-mode";

type ReaderFrameProps = {
  title: string;
  onClose: () => void;
  readAloud: ReadAloud;
  /** Navigation and zoom controls for the toolbar. */
  controls: ReactNode;
  /** The scrolling document view. */
  children: ReactNode;
};

/**
 * What every open book has around its pages: the toolbar with the title,
 * focus mode and close buttons, and the read-aloud bar over the pages.
 */
export function ReaderFrame({ title, onClose, readAloud, controls, children }: ReaderFrameProps) {
  const focusMode = useFocusMode();
  const controlsRef = useRef<HTMLDivElement>(null);
  const controlsHidden = useAutoHideControls(focusMode.focused, controlsRef);
  const fadeControls = cn(
    "transition-opacity duration-300",
    controlsHidden && "pointer-events-none opacity-0",
  );

  return (
    <div
      data-reader
      className={cn(
        "flex min-h-0 flex-1 flex-col",
        // Cover the app header too, whether or not the browser went fullscreen.
        focusMode.focused && "fixed inset-0 z-40",
      )}
    >
      <div
        className={cn(
          "bg-background flex h-12 shrink-0 items-center gap-1 border-b px-2 sm:gap-2 sm:px-3",
          focusMode.focused && "hidden",
        )}
      >
        <h1 className="min-w-0 flex-1 truncate text-sm font-medium" title={title}>
          {title}
        </h1>

        {controls}

        <Button
          variant="ghost"
          size="icon-sm"
          className={TOUCH_ICON_BUTTON}
          aria-label="Focus mode"
          title="Focus mode (F)"
          onClick={focusMode.enter}
        >
          <FullscreenIcon />
        </Button>
        <Button
          variant="ghost"
          size="icon-sm"
          className={TOUCH_ICON_BUTTON}
          aria-label="Close document"
          onClick={onClose}
        >
          <CloseIcon />
        </Button>
      </div>

      <div className="bg-muted relative min-h-0 flex-1">
        {children}
        <div ref={controlsRef} className="contents">
          {focusMode.focused && (
            <Button
              variant="ghost"
              size="icon"
              aria-label="Exit focus mode"
              title="Exit focus mode (Esc)"
              // Solid like the read-aloud bar, as on phones it always sits over the page.
              className={cn(
                "border-border bg-background/95 absolute top-3 right-6 z-10 rounded-full shadow-lg backdrop-blur",
                TOUCH_ICON_BUTTON,
                fadeControls,
              )}
              onClick={focusMode.exit}
            >
              <FullscreenExitIcon />
            </Button>
          )}
          <ReadAloudBar
            className={fadeControls}
            state={readAloud.state}
            settings={readAloud.settings}
            scrollLocked={readAloud.scrollLocked}
            onToggle={readAloud.toggle}
            onNext={readAloud.next}
            onPrevious={readAloud.previous}
            onStop={readAloud.stop}
            onVoiceChange={readAloud.setVoice}
            onSpeedChange={readAloud.setSpeed}
          />
        </div>
      </div>
    </div>
  );
}
