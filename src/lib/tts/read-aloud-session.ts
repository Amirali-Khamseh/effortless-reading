import { followScroll } from "./follow-scroll";
import type { Sentence } from "./page-text";
import {
  ReadAloudPlayer,
  type Position,
  type ReadAloudState,
  type ReadAloudStatus,
  type SentenceSource,
} from "./read-aloud-player";
import { TtsClient } from "./tts-client";

/** Room left between the sentence being read and the top of the player. */
const EDGE_GAP = 16;

/** Something on screen: a highlight element or a range of text. */
export type Measurable = Pick<Element, "getBoundingClientRect" | "getClientRects">;

/** What reading aloud needs from the view a document is shown in. */
export interface ReadAloudSurface {
  /** Where to start reading: the first sentence in view. */
  firstVisible(): Promise<Position>;
  /** The sentence that was clicked, if any. */
  sentenceAt(event: MouseEvent): Promise<Position | null>;
  /** Highlights a sentence; returns its parts, or null if its page isn't rendered yet. */
  highlight(sentence: Sentence): Measurable[] | null;
  clearHighlight(): void;
  /** Brings a page into view, so it renders and its sentence can be highlighted. */
  scrollToPage(page: number): void;
}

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
 * Connects the read-aloud player to the document view: highlights the
 * sentence being read, keeps the view on it while reading, and starts reading
 * from what's in view or the sentence you click.
 */
export class ReadAloudSession {
  readonly player: ReadAloudPlayer;
  private sentence: Sentence | null = null;
  private highlights: Measurable[] = [];
  /** Waiting for a page to render before scrolling to it. */
  private pendingScroll = false;

  constructor(
    text: SentenceSource,
    private surface: ReadAloudSurface,
    private container: HTMLElement,
    onState: (state: ReadAloudState) => void,
    private title: string,
  ) {
    this.player = new ReadAloudPlayer(text, ttsClient(), {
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

  /** Starts reading at the first sentence in view. */
  async playFromView() {
    this.start(await this.surface.firstVisible());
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
    const position = await this.surface.sentenceAt(event);
    if (position) this.start(position);
  }

  /** Pages can render lazily; highlight once the sentence's page is ready. */
  handlePageRendered(pageNumber: number) {
    if (this.sentence?.page !== pageNumber) return;
    this.highlights = this.surface.highlight(this.sentence) ?? [];
    if (this.pendingScroll && this.highlights.length) {
      this.pendingScroll = false;
      this.keepInView(this.highlights);
    }
  }

  dispose() {
    this.player.dispose();
    this.surface.clearHighlight();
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
    this.surface.clearHighlight();
    this.highlights = sentence ? (this.surface.highlight(sentence) ?? []) : [];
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
      this.surface.scrollToPage(sentence.page);
    }
  }

  /** Scrolls the page along with the reading (see `followScroll`). */
  private keepInView(elements: Measurable[]) {
    // The reader measures the player into this property (see ReaderFrame).
    const inset = parseFloat(getComputedStyle(this.container).getPropertyValue("--player-inset"));
    const delta = followScroll(
      this.container.getBoundingClientRect(),
      elements.map((element) => element.getBoundingClientRect()),
      Number.isFinite(inset) ? inset + EDGE_GAP : undefined,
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
