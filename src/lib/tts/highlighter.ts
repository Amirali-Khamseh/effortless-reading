import type { Sentence } from "./page-text";

const HIGHLIGHT_CLASS = "tts-highlight";

/**
 * Selects PDF.js text spans: it sets `dir` on every one of them and on nothing
 * else in the text layer. (Their `role` isn't reliable; accessibility code
 * removes it from spans that contain links.)
 */
export const TEXT_SPAN_SELECTOR = ".textLayer span[dir]";

/** The text layer spans of a page, in text item order. */
export function textLayerSpans(container: HTMLElement, pageNumber: number) {
  const page = container.querySelector(`.page[data-page-number="${pageNumber}"]`);
  if (!page?.querySelector(".textLayer")) return null;
  return Array.from(page.querySelectorAll<HTMLElement>(TEXT_SPAN_SELECTOR));
}

/**
 * Highlights the sentence being read in the PDF.js text layer, wrapping the
 * exact characters in place the way PDF.js highlights search results.
 */
export class SentenceHighlighter {
  private marked: Array<{ span: HTMLElement; text: string }> = [];

  constructor(private container: HTMLElement) {}

  /** Returns the highlight elements, or null if the page's text layer isn't rendered. */
  show(sentence: Sentence): HTMLElement[] | null {
    this.clear();
    const spans = textLayerSpans(this.container, sentence.page);
    if (!spans?.length) return null;

    const bySpan = new Map<number, Array<[number, number]>>();
    for (const range of sentence.ranges) {
      const list = bySpan.get(range.span) ?? [];
      list.push([range.start, range.end]);
      bySpan.set(range.span, list);
    }

    const highlights: HTMLElement[] = [];
    for (const [index, ranges] of bySpan) {
      const span = spans[index];
      if (!span) continue;
      const text = span.textContent ?? "";
      const fragment = document.createDocumentFragment();
      let cursor = 0;
      for (const [start, end] of ranges.sort((a, b) => a[0] - b[0])) {
        if (start > cursor) fragment.append(text.slice(cursor, start));
        const mark = document.createElement("span");
        mark.className = HIGHLIGHT_CLASS;
        mark.textContent = text.slice(Math.max(start, cursor), end);
        fragment.append(mark);
        highlights.push(mark);
        cursor = Math.max(cursor, end);
      }
      if (cursor < text.length) fragment.append(text.slice(cursor));
      this.marked.push({ span, text });
      span.replaceChildren(fragment);
    }
    return highlights;
  }

  clear() {
    for (const { span, text } of this.marked) {
      if (span.isConnected) span.textContent = text;
    }
    this.marked = [];
  }
}
