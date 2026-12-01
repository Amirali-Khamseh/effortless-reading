import type { PDFViewer } from "pdfjs-dist/web/pdf_viewer.mjs";

import { caretAt } from "./caret";
import type { DocumentText } from "./document-text";
import { SentenceHighlighter, TEXT_SPAN_SELECTOR, textLayerSpans } from "./highlighter";
import type { Sentence } from "./page-text";
import type { Position } from "./read-aloud-player";
import type { ReadAloudSurface } from "./read-aloud-session";

/** Reading aloud on PDF pages, highlighting sentences in the PDF.js text layer. */
export class PdfSurface implements ReadAloudSurface {
  private highlighter: SentenceHighlighter;

  constructor(
    private text: DocumentText,
    private container: HTMLElement,
    private viewer: () => PDFViewer | null,
  ) {
    this.highlighter = new SentenceHighlighter(container);
  }

  /** The first sentence visible on the current page. */
  async firstVisible(): Promise<Position> {
    const page = this.viewer()?.currentPageNumber ?? 1;
    const sentences = await this.text.sentencesOn(page);
    const spans = textLayerSpans(this.container, page);
    const top = this.container.getBoundingClientRect().top;

    let index = 0;
    if (spans) {
      const visible = sentences.findIndex((sentence) => {
        const span = spans[sentence.ranges[0]?.span ?? -1];
        return span && span.getBoundingClientRect().top >= top;
      });
      if (visible > 0) index = visible;
    }
    return { page, index };
  }

  async sentenceAt(event: MouseEvent): Promise<Position | null> {
    const target = event.target as HTMLElement;
    const span = target.closest<HTMLElement>(TEXT_SPAN_SELECTOR);
    const pageElement = span?.closest<HTMLElement>(".page");
    const page = Number(pageElement?.dataset.pageNumber);
    if (!span || !page) return null;

    const spans = textLayerSpans(this.container, page) ?? [];
    const spanIndex = spans.indexOf(span);
    const offset = caretOffset(span, event.clientX, event.clientY);

    const sentences = await this.text.sentencesOn(page);
    const inSpan = sentences
      .map((sentence, index) => ({ sentence, index }))
      .filter(({ sentence }) => sentence.ranges.some((r) => r.span === spanIndex));
    if (!inSpan.length) return null;

    const hit =
      inSpan.find(({ sentence }) =>
        sentence.ranges.some((r) => r.span === spanIndex && offset >= r.start && offset < r.end),
      ) ?? inSpan[0];
    return { page, index: hit.index };
  }

  highlight(sentence: Sentence) {
    return this.highlighter.show(sentence);
  }

  clearHighlight() {
    this.highlighter.clear();
  }

  scrollToPage(page: number) {
    this.viewer()?.scrollPageIntoView({ pageNumber: page });
  }
}

/** Character offset within a text layer span at a screen point. */
function caretOffset(span: HTMLElement, x: number, y: number): number {
  const caret = caretAt(x, y);
  if (!caret || !span.contains(caret.node)) return 0;

  // The span may contain highlight elements; measure from its start.
  const measure = document.createRange();
  measure.setStart(span, 0);
  measure.setEnd(caret.node, caret.offset);
  return measure.toString().length;
}
