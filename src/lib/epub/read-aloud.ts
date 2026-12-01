import { caretAt } from "../tts/caret";
import { domSentences, type DomText } from "../tts/dom-text";
import type { Sentence, SpanRange } from "../tts/page-text";
import type { Position, SentenceSource } from "../tts/read-aloud-player";
import type { ReadAloudSurface } from "../tts/read-aloud-session";

import type { EpubView } from "./render";

/** Highlighted with the CSS Custom Highlight API, which leaves the book's DOM alone. */
const HIGHLIGHT = "tts-sentence";

/** The sentences on each page of a rendered EPUB. */
export class EpubText implements SentenceSource {
  private pages = new Map<number, DomText>();

  constructor(private view: EpubView) {}

  get pageCount() {
    return this.view.pageCount;
  }

  textOn(page: number): DomText {
    let text = this.pages.get(page);
    if (!text) {
      const element = this.view.page(page);
      text = element ? domSentences(element, page) : { sentences: [], nodes: [] };
      this.pages.set(page, text);
    }
    return text;
  }

  async sentencesOn(page: number): Promise<Sentence[]> {
    return this.textOn(page).sentences;
  }
}

function textRange(nodes: Text[], { span, start, end }: SpanRange): Range | null {
  const node = nodes[span];
  if (!node) return null;
  const range = document.createRange();
  range.setStart(node, Math.min(start, node.length));
  range.setEnd(node, Math.min(end, node.length));
  return range;
}

/** Reading aloud on EPUB pages. Every page is always rendered. */
export class EpubSurface implements ReadAloudSurface {
  constructor(
    private text: EpubText,
    private view: EpubView,
    private container: HTMLElement,
  ) {}

  /** The first sentence that starts below the top of the view. */
  async firstVisible(): Promise<Position> {
    const top = this.container.getBoundingClientRect().top;
    const page = this.view.pageAt(top);
    const { sentences, nodes } = this.text.textOn(page);
    const index = sentences.findIndex((sentence) => {
      const range = sentence.ranges[0] && textRange(nodes, sentence.ranges[0]);
      return range && range.getBoundingClientRect().top >= top;
    });
    if (index >= 0) return { page, index };
    // The rest of this page is above the view.
    return page < this.view.pageCount ? { page: page + 1, index: 0 } : { page, index: 0 };
  }

  async sentenceAt(event: MouseEvent): Promise<Position | null> {
    const target = event.composedPath()[0];
    if (!(target instanceof Node)) return null;
    const root = target.getRootNode();
    const caret = root instanceof ShadowRoot ? caretAt(event.clientX, event.clientY, [root]) : null;
    const node = caret && target.contains(caret.node) ? caret.node : target;

    const element = node instanceof Element ? node : node.parentElement;
    const page = Number(element?.closest<HTMLElement>(".epub-page")?.dataset.page);
    if (!page) return null;

    const { sentences, nodes } = this.text.textOn(page);
    let index = -1;
    if (node instanceof Text) {
      const span = nodes.indexOf(node);
      const offset = caret?.node === node ? caret.offset : 0;
      index = sentences.findIndex((s) =>
        s.ranges.some((r) => r.span === span && offset >= r.start && offset < r.end),
      );
      if (index < 0) index = sentences.findIndex((s) => s.ranges.some((r) => r.span === span));
    } else {
      index = sentences.findIndex((s) => s.ranges.some((r) => node.contains(nodes[r.span])));
    }
    return index >= 0 ? { page, index } : null;
  }

  highlight(sentence: Sentence) {
    const { nodes } = this.text.textOn(sentence.page);
    const ranges = sentence.ranges
      .map((range) => textRange(nodes, range))
      .filter((range): range is Range => !!range);
    if (typeof Highlight !== "undefined" && CSS.highlights) {
      CSS.highlights.set(HIGHLIGHT, new Highlight(...ranges));
    }
    return ranges;
  }

  clearHighlight() {
    if (typeof Highlight !== "undefined" && CSS.highlights) CSS.highlights.delete(HIGHLIGHT);
  }

  scrollToPage(page: number) {
    this.view.scrollToPage(page);
  }
}
