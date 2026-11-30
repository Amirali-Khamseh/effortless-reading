"use client";

import "pdfjs-dist/web/pdf_viewer.css";

import { cn } from "cn";
import { useEffect, useRef, useState } from "react";
import type { PDFDocumentProxy } from "pdfjs-dist";
import type { PDFViewer as PdfjsViewer } from "pdfjs-dist/web/pdf_viewer.mjs";

import {
  CloseIcon,
  FullscreenExitIcon,
  FullscreenIcon,
  KeyboardArrowDownIcon,
  KeyboardArrowUpIcon,
  ZoomInIcon,
  ZoomOutIcon,
} from "@/components/icons";
import { ReadAloudBar } from "@/components/read-aloud/read-aloud-bar";
import { useReadAloud } from "@/components/read-aloud/use-read-aloud";
import { TOUCH_ICON_BUTTON, TOUCH_INPUT, TOUCH_SELECT } from "@/components/touch-targets";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useAutoHideControls, useFocusMode } from "@/components/use-focus-mode";
import { handleMissingDestinations } from "@/lib/pdf/missing-destinations";
import { loadPdfjs } from "@/lib/pdf/pdfjs";
import { loadLastPage, saveLastPage } from "@/lib/reading-progress";

const FIT_MODES = ["auto", "page-width", "page-fit"];

const ZOOM_OPTIONS = [
  { value: "auto", label: "Automatic" },
  { value: "page-width", label: "Fit width" },
  { value: "page-fit", label: "Fit page" },
  ...[0.5, 0.75, 1, 1.25, 1.5, 2, 3].map((scale) => ({
    value: String(scale),
    label: `${scale * 100}%`,
  })),
];

type Zoom = { value: string; scale: number };

type PdfViewerProps = {
  pdf: PDFDocumentProxy;
  title: string;
  onClose: () => void;
};

export function PdfViewer({ pdf, title, onClose }: PdfViewerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const viewerRef = useRef<PdfjsViewer | null>(null);
  const [page, setPage] = useState(1);
  const [zoom, setZoom] = useState<Zoom>({ value: "auto", scale: 1 });
  const pageCount = pdf.numPages;
  const readAloud = useReadAloud(pdf, title, containerRef, viewerRef);
  const { sessionRef, scrollLocked } = readAloud;
  const focusMode = useFocusMode();
  const controlsRef = useRef<HTMLDivElement>(null);
  const controlsHidden = useAutoHideControls(focusMode.focused, controlsRef);
  const fadeControls = cn(
    "transition-opacity duration-300",
    controlsHidden && "pointer-events-none opacity-0",
  );

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let cancelled = false;
    let viewer: PdfjsViewer | null = null;

    void loadPdfjs().then(({ viewer: lib }) => {
      if (cancelled) return;

      const eventBus = new lib.EventBus();
      const linkService = new lib.PDFLinkService({
        eventBus,
        externalLinkTarget: lib.LinkTarget.BLANK,
        externalLinkRel: "noopener noreferrer nofollow",
      });
      viewer = new lib.PDFViewer({ container, eventBus, linkService });
      linkService.setViewer(viewer);

      // Pick up where the reader left off last time; until then, don't
      // overwrite that page with the viewer's starting page 1.
      const lastPage = loadLastPage(title, pdf.numPages);
      let resumed = false;

      eventBus.on("pagesinit", () => {
        if (!viewer) return;
        viewer.currentScaleValue = "auto";
        if (lastPage) viewer.currentPageNumber = lastPage;
        resumed = true;
      });
      eventBus.on("pagechanging", ({ pageNumber }: { pageNumber: number }) => {
        setPage(pageNumber);
        if (resumed) saveLastPage(title, pageNumber);
      });
      eventBus.on(
        "scalechanging",
        ({ scale, presetValue }: { scale: number; presetValue?: string }) =>
          setZoom({ value: presetValue ?? String(scale), scale }),
      );
      eventBus.on("textlayerrendered", ({ pageNumber }: { pageNumber: number }) =>
        sessionRef.current?.handleTextLayerRendered(pageNumber),
      );

      viewer.setDocument(pdf);
      linkService.setDocument(pdf, null);
      handleMissingDestinations(linkService, pdf);
      viewerRef.current = viewer;
    });

    // Keep fit-to-width/page modes fitted when the window is resized.
    const resizeObserver = new ResizeObserver(() => {
      const current = viewerRef.current;
      if (current && FIT_MODES.includes(current.currentScaleValue)) {
        current.currentScaleValue = current.currentScaleValue;
      }
    });
    resizeObserver.observe(container);

    return () => {
      cancelled = true;
      resizeObserver.disconnect();
      viewer?.setDocument(null);
      viewerRef.current = null;
    };
  }, [pdf, title, sessionRef]);

  const goToPage = (pageNumber: number) => {
    const viewer = viewerRef.current;
    if (!viewer) return;
    viewer.currentPageNumber = Math.min(Math.max(1, pageNumber), pageCount);
  };

  const zoomLabel =
    ZOOM_OPTIONS.find((option) => option.value === zoom.value)?.label ??
    `${Math.round(zoom.scale * 100)}%`;

  return (
    <div
      data-reader
      className={cn(
        "flex min-h-0 flex-1 flex-col",
        // Cover the app header too, whether or not the browser went fullscreen.
        focusMode.focused && "fixed inset-0 z-40",
      )}
    >
      {/* On phones the previous/next page and zoom in/out buttons make room for
          the title; scrolling, the page field and the zoom menu still do their jobs. */}
      <div
        className={cn(
          "bg-background flex h-12 shrink-0 items-center gap-1 border-b px-2 sm:gap-2 sm:px-3",
          focusMode.focused && "hidden",
        )}
      >
        <h1 className="min-w-0 flex-1 truncate text-sm font-medium" title={title}>
          {title}
        </h1>

        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="icon-sm"
            className={cn("max-sm:hidden", TOUCH_ICON_BUTTON)}
            aria-label="Previous page"
            disabled={scrollLocked || page <= 1}
            onClick={() => goToPage(page - 1)}
          >
            <KeyboardArrowUpIcon />
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            className={cn("max-sm:hidden", TOUCH_ICON_BUTTON)}
            aria-label="Next page"
            disabled={scrollLocked || page >= pageCount}
            onClick={() => goToPage(page + 1)}
          >
            <KeyboardArrowDownIcon />
          </Button>
          <PageInput
            key={page}
            page={page}
            pageCount={pageCount}
            disabled={scrollLocked}
            onSubmit={goToPage}
          />
        </div>

        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="icon-sm"
            className={cn("max-sm:hidden", TOUCH_ICON_BUTTON)}
            aria-label="Zoom out"
            onClick={() => viewerRef.current?.decreaseScale()}
          >
            <ZoomOutIcon />
          </Button>
          <Select
            value={zoom.value}
            onValueChange={(value) => {
              if (viewerRef.current && value) {
                viewerRef.current.currentScaleValue = value;
              }
            }}
          >
            <SelectTrigger size="sm" className={cn("sm:w-32", TOUCH_SELECT)} aria-label="Zoom">
              <SelectValue>
                {() => (
                  <>
                    <span className="sm:hidden">{Math.round(zoom.scale * 100)}%</span>
                    <span className="max-sm:hidden">{zoomLabel}</span>
                  </>
                )}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              {ZOOM_OPTIONS.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button
            variant="ghost"
            size="icon-sm"
            className={cn("max-sm:hidden", TOUCH_ICON_BUTTON)}
            aria-label="Zoom in"
            onClick={() => viewerRef.current?.increaseScale()}
          >
            <ZoomInIcon />
          </Button>
        </div>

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
        <div
          ref={containerRef}
          // `isolate` keeps PDF.js link layers (z-index in the hundreds) under the controls.
          className="absolute inset-0 isolate overflow-auto [scrollbar-gutter:stable]"
          onClick={(event) => readAloud.handleClick(event.nativeEvent)}
        >
          <div className="pdfViewer" />
        </div>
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
            scrollLocked={scrollLocked}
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

function PageInput({
  page,
  pageCount,
  disabled,
  onSubmit,
}: {
  page: number;
  pageCount: number;
  disabled?: boolean;
  onSubmit: (page: number) => void;
}) {
  const [draft, setDraft] = useState(String(page));

  const submit = () => {
    const value = Number.parseInt(draft, 10);
    if (Number.isFinite(value)) onSubmit(value);
    else setDraft(String(page));
  };

  return (
    <div className="text-muted-foreground flex items-center gap-1.5 text-sm tabular-nums">
      <Input
        aria-label="Page number"
        inputMode="numeric"
        className={cn("h-7 w-14 text-center", TOUCH_INPUT)}
        disabled={disabled}
        value={draft}
        onChange={(event) => setDraft(event.target.value.replace(/\D/g, ""))}
        onFocus={(event) => event.target.select()}
        onBlur={submit}
        onKeyDown={(event) => {
          if (event.key === "Enter") submit();
          if (event.key === "Escape") setDraft(String(page));
        }}
      />
      <span>/ {pageCount}</span>
    </div>
  );
}
