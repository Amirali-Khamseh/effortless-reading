"use client";

import { cn } from "cn";
import { useEffect, useMemo, useRef, useState } from "react";

import {
  KeyboardArrowDownIcon,
  KeyboardArrowUpIcon,
  TextDecreaseIcon,
  TextIncreaseIcon,
} from "@/components/icons";
import { useReadAloud, type ReadAloudSource } from "@/components/read-aloud/use-read-aloud";
import { ReaderFrame } from "@/components/reader-frame";
import { TOUCH_ICON_BUTTON, TOUCH_SELECT } from "@/components/touch-targets";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { EpubBook, TocEntry } from "@/lib/epub/book";
import { EpubSurface, EpubText } from "@/lib/epub/read-aloud";
import { EpubView } from "@/lib/epub/render";
import { loadLastLocation, saveLastLocation } from "@/lib/reading-progress";

const TEXT_SIZES = [0.8, 0.9, 1, 1.1, 1.25, 1.5, 1.75, 2];
const TEXT_SIZE_KEY = "effortless-reading:epub-text-size";

function loadTextSize() {
  try {
    const size = Number(localStorage.getItem(TEXT_SIZE_KEY));
    return TEXT_SIZES.includes(size) ? size : 1;
  } catch {
    return 1;
  }
}

function saveTextSize(size: number) {
  try {
    localStorage.setItem(TEXT_SIZE_KEY, String(size));
  } catch {
    // The size just isn't remembered.
  }
}

type EpubViewerProps = {
  book: EpubBook;
  title: string;
  onClose: () => void;
};

export function EpubViewer({ book, title, onClose }: EpubViewerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const hostRef = useRef<HTMLDivElement>(null);
  const [view, setView] = useState<EpubView | null>(null);
  const [page, setPage] = useState(1);
  const [tocIndex, setTocIndex] = useState(-1);
  const [textSize, setTextSize] = useState(loadTextSize);
  const textSizeRef = useRef(textSize);
  const pageCount = book.sections.length;

  // Books without a table of contents can still be browsed by section.
  const toc = useMemo<TocEntry[]>(
    () =>
      book.toc.length
        ? book.toc
        : book.sections.map((path, index) => ({
            label: `Section ${index + 1}`,
            path,
            fragment: null,
            depth: 0,
          })),
    [book],
  );

  const readAloudSource = useMemo<ReadAloudSource | null>(
    () =>
      view &&
      ((container) => {
        const text = new EpubText(view);
        return { text, surface: new EpubSurface(text, view, container) };
      }),
    [view],
  );
  const readAloud = useReadAloud(title, containerRef, readAloudSource);
  const { scrollLocked } = readAloud;

  useEffect(() => {
    const container = containerRef.current;
    const host = hostRef.current;
    if (!container || !host) return;

    // Kept apart from PDF progress, in case a PDF of the same book was read too.
    const progressKey = `epub:${title}`;
    const controller = new AbortController();
    const epubView = new EpubView(book, container, host);
    epubView.setTextScale(textSizeRef.current);
    let ready = false;
    let frame = 0;
    let saveTimer: number | undefined;

    const update = () => {
      setPage(epubView.currentPage());
      setTocIndex(epubView.currentEntry(toc));
    };
    const save = () => {
      window.clearTimeout(saveTimer);
      saveTimer = undefined;
      saveLastLocation(progressKey, epubView.location());
    };

    epubView
      .render(controller.signal)
      .then(() => {
        // Pick up where the reader left off last time.
        const last = loadLastLocation(progressKey, epubView.pageCount);
        if (last) epubView.scrollToLocation(last);
        ready = true;
        update();
        setView(epubView);
      })
      .catch((error) => {
        if (!controller.signal.aborted) console.error(error);
      });

    const onScroll = () => {
      if (!ready) return;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(update);
      window.clearTimeout(saveTimer);
      saveTimer = window.setTimeout(save, 300);
    };
    container.addEventListener("scroll", onScroll, { passive: true });

    return () => {
      controller.abort();
      container.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(frame);
      if (saveTimer !== undefined) save();
      epubView.destroy();
      setView(null);
    };
  }, [book, title, toc]);

  const goToPage = (pageNumber: number) => {
    view?.scrollToPage(Math.min(Math.max(1, pageNumber), pageCount));
  };

  const changeTextSize = (size: number) => {
    if (!view) return;
    // Text reflows at a new size; stay at the same place in the book.
    const location = view.location();
    view.setTextScale(size);
    view.scrollToLocation(location);
    textSizeRef.current = size;
    setTextSize(size);
    saveTextSize(size);
  };
  const sizeIndex = TEXT_SIZES.indexOf(textSize);

  // On phones the previous/next and text size buttons make room for the
  // title; scrolling and the two menus still do their jobs.
  const controls = (
    <>
      <div className="flex min-w-0 items-center gap-1">
        <Button
          variant="ghost"
          size="icon-sm"
          className={cn("max-sm:hidden", TOUCH_ICON_BUTTON)}
          aria-label="Previous chapter"
          disabled={!view || scrollLocked || page <= 1}
          onClick={() => goToPage(page - 1)}
        >
          <KeyboardArrowUpIcon />
        </Button>
        <Button
          variant="ghost"
          size="icon-sm"
          className={cn("max-sm:hidden", TOUCH_ICON_BUTTON)}
          aria-label="Next chapter"
          disabled={!view || scrollLocked || page >= pageCount}
          onClick={() => goToPage(page + 1)}
        >
          <KeyboardArrowDownIcon />
        </Button>
        <Select
          value={tocIndex >= 0 ? String(tocIndex) : null}
          disabled={!view || scrollLocked}
          onValueChange={(value) => {
            const entry = value === null ? undefined : toc[Number(value)];
            if (entry) view?.scrollToTarget(entry);
          }}
        >
          <SelectTrigger
            size="sm"
            className={cn("w-28 sm:w-48", TOUCH_SELECT)}
            aria-label="Contents"
          >
            <SelectValue placeholder="Contents">
              {(value: string | null) => (
                <span className="truncate">
                  {value === null ? "Contents" : toc[Number(value)]?.label}
                </span>
              )}
            </SelectValue>
          </SelectTrigger>
          <SelectContent className="w-auto max-w-[min(28rem,calc(100vw-2rem))]">
            {toc.map((entry, index) => (
              <SelectItem
                key={index}
                value={String(index)}
                className="*:first:min-w-0 *:first:shrink"
                style={{ paddingInlineStart: `${0.375 + entry.depth * 0.875}rem` }}
              >
                <span className="truncate">{entry.label}</span>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="flex items-center gap-1">
        <Button
          variant="ghost"
          size="icon-sm"
          className={cn("max-sm:hidden", TOUCH_ICON_BUTTON)}
          aria-label="Smaller text"
          disabled={!view || sizeIndex <= 0}
          onClick={() => changeTextSize(TEXT_SIZES[sizeIndex - 1])}
        >
          <TextDecreaseIcon />
        </Button>
        <Select
          value={String(textSize)}
          disabled={!view}
          onValueChange={(value) => value && changeTextSize(Number(value))}
        >
          <SelectTrigger size="sm" className={cn("sm:w-24", TOUCH_SELECT)} aria-label="Text size">
            <SelectValue>{() => `${Math.round(textSize * 100)}%`}</SelectValue>
          </SelectTrigger>
          <SelectContent>
            {TEXT_SIZES.map((size) => (
              <SelectItem key={size} value={String(size)}>
                {Math.round(size * 100)}%
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button
          variant="ghost"
          size="icon-sm"
          className={cn("max-sm:hidden", TOUCH_ICON_BUTTON)}
          aria-label="Larger text"
          disabled={!view || sizeIndex >= TEXT_SIZES.length - 1}
          onClick={() => changeTextSize(TEXT_SIZES[sizeIndex + 1])}
        >
          <TextIncreaseIcon />
        </Button>
      </div>
    </>
  );

  return (
    <ReaderFrame
      title={title}
      page={page}
      pageCount={pageCount}
      onClose={onClose} readAloud={readAloud} controls={controls}>
      <div
        ref={containerRef}
        // Containment keeps the book's fixed or stacked elements inside this
        // view, so a book can't cover the toolbar or the player.
        className="absolute inset-0 overflow-auto contain-content [scrollbar-gutter:stable] sm:px-4"
        onClick={(event) => {
          const link = view?.linkAt(event.nativeEvent);
          if (link) {
            event.preventDefault();
            // While reading aloud, a click on a link picks the sentence it's in instead.
            if (!scrollLocked) {
              view?.scrollToTarget(link);
              return;
            }
          }
          readAloud.handleClick(event.nativeEvent);
        }}
      >
        <div ref={hostRef} />
      </div>
    </ReaderFrame>
  );
}
