export interface Box {
  top: number;
  bottom: number;
  left: number;
  right: number;
}

/** Space kept clear at the bottom of the view for the player, unless the caller measured it. */
export const BOTTOM_INSET = 96;

/** Where the sentence being read is kept, as a fraction of the visible height. */
const READING_LINE = 0.35;

/** Space kept between a sentence and the edge of the view when it has to be aligned to one. */
const EDGE_MARGIN = 24;

/** Smaller vertical moves than this (a sentence on the same line) don't scroll. */
const THRESHOLD = 8;

/**
 * How far to scroll so the sentence being read sits on the reading line, so
 * the page moves along with the reading instead of jumping once the sentence
 * leaves the view. Returns null when no scroll is needed.
 *
 * `view` is the scroll container and `parts` are the sentence's highlight
 * boxes, all in viewport coordinates. `bottomInset` is how much of the view
 * the player covers.
 */
export function followScroll(
  view: Box,
  parts: Box[],
  bottomInset = BOTTOM_INSET,
): { top: number; left: number } | null {
  if (!parts.length) return null;
  const top = Math.min(...parts.map((part) => part.top));
  const bottom = Math.max(...parts.map((part) => part.bottom));
  const left = Math.min(...parts.map((part) => part.left));
  const right = Math.max(...parts.map((part) => part.right));

  const visibleHeight = view.bottom - view.top - bottomInset;
  const readingLine = view.top + visibleHeight * READING_LINE;
  // A sentence taller than the space below the reading line starts near the top instead.
  const fits = bottom - top <= view.top + visibleHeight - readingLine;
  const dy = top - (fits ? readingLine : view.top + EDGE_MARGIN);

  // Horizontally, only scroll when the sentence is cut off (zoomed in past the page width).
  let dx = 0;
  if (left < view.left) {
    dx = left - view.left - EDGE_MARGIN;
  } else if (right > view.right) {
    // Bring the end into view, but never push the start out of it.
    dx = Math.min(right - view.right + EDGE_MARGIN, left - view.left - EDGE_MARGIN);
  }

  const scrollTop = Math.abs(dy) < THRESHOLD ? 0 : dy;
  if (scrollTop === 0 && dx === 0) return null;
  return { top: scrollTop, left: dx };
}
