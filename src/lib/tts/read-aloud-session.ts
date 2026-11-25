import type { PDFDocumentProxy } from "pdfjs-dist";
import type { PDFViewer } from "pdfjs-dist/web/pdf_viewer.mjs";

import { DocumentText } from "./document-text";
import { followScroll } from "./follow-scroll";
import { SentenceHighlighter, TEXT_SPAN_SELECTOR, textLayerSpans } from "./highlighter";
import type { Sentence } from "./page-text";
import {
  ReadAloudPlayer,
  type Position,
  type ReadAloudState,
  type ReadAloudStatus,
} from "./read-aloud-player";
import { TtsClient } from "./tts-client";

// One worker for the whole app, so the model stays loaded between documents.
let sharedClient: TtsClient | null = null;
const ttsClient = () => (sharedClient ??= new TtsClient());

/**
 * While reading, the view stays on the sentence being read and can't be
 * scrolled by hand. Pausing frees it.
 */
export function locksScroll(status: ReadAloudStatus) {
  return status === "playing" || status === "buffering";
}

/**
 * Connects the read-aloud player to the PDF viewer: highlights the sentence
 * being read, keeps the view on it while reading, and starts reading from
 * the page you're on or the sentence you click.
 */
export class ReadAloudSession {
  readonly player: ReadAloudPlayer;
  private text: DocumentText;
  private highlighter: SentenceHighlighter;
  private sentence: Sentence | null = null;
  private highlights: HTMLElement[] = [];
  /** Waiting for a page's text layer to render before scrolling to it. */
  private pendingScroll = false;

  constructor(
    pdf: PDFDocumentProxy,
    private container: HTMLElement,
    private viewer: () => PDFViewer | null,
    onState: (state: ReadAloudState) => void,
    private title: string,
  ) {
    this.text = new DocumentText(pdf);
    this.highlighter = new SentenceHighlighter(container);
    this.player = new ReadAloudPlayer(this.text, ttsClient(), {
      onState: (state) => {
        container.classList.toggle("reading-aloud", state.status !== "idle");
        container.classList.toggle("scroll-locked", locksScroll(state.status));
        this.updateMediaSession(state);
        onState(state);
      },
      onSentence: (sentence) => this.showSentence(sentence),
    });
    this.setUpMediaSession();
  }

  /** Starts reading at the first sentence visible on the current page. */
  async playFromView() {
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
    this.start({ page, index });
  }

  toggle() {
    const { status } = this.player.currentState;
    if (status === "idle") void this.playFromView();
    else if (status === "paused") this.resume();
    else this.player.pause();
  }

  /** While reading, clicking a sentence jumps to it. */
  async handleClick(event: MouseEvent) {
    if (this.player.currentState.status === "idle") return;
    if (!window.getSelection()?.isCollapsed) return;

    const target = event.target as HTMLElement;
    const span = target.closest<HTMLElement>(TEXT_SPAN_SELECTOR);
    const pageElement = span?.closest<HTMLElement>(".page");
    const page = Number(pageElement?.dataset.pageNumber);
    if (!span || !page) return;

    const spans = textLayerSpans(this.container, page) ?? [];
    const spanIndex = spans.indexOf(span);
    const offset = caretOffset(span, event.clientX, event.clientY);

    const sentences = await this.text.sentencesOn(page);
    const inSpan = sentences
      .map((sentence, index) => ({ sentence, index }))
      .filter(({ sentence }) => sentence.ranges.some((r) => r.span === spanIndex));
    if (!inSpan.length) return;

    const hit =
      inSpan.find(({ sentence }) =>
        sentence.ranges.some((r) => r.span === spanIndex && offset >= r.start && offset < r.end),
      ) ?? inSpan[0];
    this.start({ page, index: hit.index });
  }

  /** PDF.js renders text layers lazily; highlight once the sentence's page is ready. */
  handleTextLayerRendered(pageNumber: number) {
    if (this.sentence?.page !== pageNumber) return;
    this.highlights = this.highlighter.show(this.sentence) ?? [];
    if (this.pendingScroll && this.highlights.length) {
      this.pendingScroll = false;
      this.keepInView(this.highlights);
    }
  }

  dispose() {
    this.player.dispose();
    this.highlighter.clear();
    this.container.classList.remove("reading-aloud", "scroll-locked");
    if ("mediaSession" in navigator) {
      for (const action of ["play", "pause", "previoustrack", "nexttrack", "stop"] as const) {
        navigator.mediaSession.setActionHandler(action, null);
      }
      navigator.mediaSession.metadata = null;
    }
  }

  private start(position: Position) {
    void this.player.play(position);
  }

  /** Picks up where reading paused, going back to the sentence if you scrolled away. */
  private resume() {
    this.player.resume();
    this.followSentence();
  }

  private showSentence(sentence: Sentence | null) {
    this.sentence = sentence;
    this.pendingScroll = false;
    this.highlighter.clear();
    this.highlights = sentence ? (this.highlighter.show(sentence) ?? []) : [];
    // A sentence can still arrive after pausing; leave the view where you put it.
    if (this.player.currentState.status !== "paused") this.followSentence();
  }

  /** Scrolls to the sentence being read, first bringing its page in if it isn't rendered. */
  private followSentence() {
    const sentence = this.sentence;
    if (!sentence) return;
    // Text layers of pages scrolled far away get hidden or removed; their highlights have no boxes.
    const highlights = this.highlights.filter((element) => element.getClientRects().length);
    if (highlights.length) {
      this.keepInView(highlights);
    } else {
      this.pendingScroll = true;
      this.viewer()?.scrollPageIntoView({ pageNumber: sentence.page });
    }
  }

  /** Scrolls the page along with the reading (see `followScroll`). */
  private keepInView(elements: HTMLElement[]) {
    const delta = followScroll(
      this.container.getBoundingClientRect(),
      elements.map((element) => element.getBoundingClientRect()),
    );
    if (!delta) return;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    this.container.scrollBy({ ...delta, behavior: reduceMotion ? "auto" : "smooth" });
  }

  private setUpMediaSession() {
    if (!("mediaSession" in navigator)) return;
    const session = navigator.mediaSession;
    session.setActionHandler("play", () => this.toggle());
    session.setActionHandler("pause", () => this.player.pause());
    session.setActionHandler("previoustrack", () => void this.player.previous());
    session.setActionHandler("nexttrack", () => void this.player.next());
    session.setActionHandler("stop", () => this.player.stop());
  }

  private updateMediaSession(state: ReadAloudState) {
    if (!("mediaSession" in navigator)) return;
    const session = navigator.mediaSession;
    session.playbackState =
      state.status === "idle" ? "none" : state.status === "paused" ? "paused" : "playing";
    if (state.status !== "idle" && !session.metadata) {
      session.metadata = new MediaMetadata({ title: this.title, artist: "Effortless Reading" });
    }
  }
}

/** Character offset within a text layer span at a screen point. */
function caretOffset(span: HTMLElement, x: number, y: number): number {
  type CaretDocument = Document & {
    caretPositionFromPoint?: (x: number, y: number) => { offsetNode: Node; offset: number } | null;
    caretRangeFromPoint?: (x: number, y: number) => Range | null;
  };
  const doc = document as CaretDocument;
  const position = doc.caretPositionFromPoint?.(x, y);
  const range = doc.caretRangeFromPoint?.(x, y);
  const node = position?.offsetNode ?? range?.startContainer;
  const offset = position?.offset ?? range?.startOffset;
  if (!node || offset === undefined || !span.contains(node)) return 0;

  // The span may contain highlight elements; measure from its start.
  const measure = document.createRange();
  measure.setStart(span, 0);
  measure.setEnd(node, offset);
  return measure.toString().length;
}
