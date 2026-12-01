import type { Sentence } from "./page-text";
import type { TtsDevice } from "./protocol";
import type { GeneratedAudio, TtsClient } from "./tts-client";

export type ReadAloudStatus = "idle" | "loading" | "buffering" | "playing" | "paused";

export type ReadAloudState = {
  status: ReadAloudStatus;
  /** Model download progress from 0 to 1 while loading. */
  progress: number | null;
  device: TtsDevice | null;
  error: string | null;
};

export type Position = { page: number; index: number };

/** A document's sentences, page by page (pages are numbered from 1). */
export interface SentenceSource {
  readonly pageCount: number;
  sentencesOn(page: number): Promise<Sentence[]>;
}

type Request = { id: number; promise: Promise<GeneratedAudio> };

/** Sentences generated ahead of the one playing, to avoid gaps. */
const LOOKAHEAD = 2;
/** Pages without readable text to skip before giving up (e.g. image-only pages). */
const MAX_EMPTY_PAGES = 20;

/**
 * Reads a document aloud sentence by sentence: generates speech in the
 * background a few sentences ahead and plays it with the Web Audio API.
 */
export class ReadAloudPlayer {
  private state: ReadAloudState = { status: "idle", progress: null, device: null, error: null };
  private run = 0;
  private paused = false;
  private restartOnResume = false;
  private context: AudioContext | null = null;
  private source: AudioBufferSourceNode | null = null;
  private requests = new Map<string, Request>();
  private current: { position: Position; sentence: Sentence } | null = null;

  voice = "af_heart";
  speed = 1;

  constructor(
    private text: SentenceSource,
    private client: TtsClient,
    private events: {
      onState: (state: ReadAloudState) => void;
      onSentence: (sentence: Sentence | null) => void;
    },
  ) {}

  get currentState() {
    return this.state;
  }

  private setState(patch: Partial<ReadAloudState>) {
    this.state = { ...this.state, ...patch };
    this.events.onState(this.state);
  }

  /** Starts reading at a sentence. */
  async play(from: Position) {
    const run = ++this.run;
    this.stopAudio();
    this.paused = false;
    this.restartOnResume = false;

    this.context ??= new AudioContext();
    if (this.context.state === "suspended") await this.context.resume();

    try {
      if (!this.state.device) {
        this.setState({ status: "loading", progress: 0, error: null });
        const device = await this.client.load((loaded, total) => {
          if (run === this.run && total) this.setState({ progress: loaded / total });
        });
        if (run !== this.run) return;
        this.setState({ device, progress: null });
      }
      await this.loop(run, from);
    } catch (error) {
      if (run !== this.run) return;
      this.events.onSentence(null);
      this.setState({
        status: "idle",
        progress: null,
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }

  pause() {
    if (this.state.status !== "playing" && this.state.status !== "buffering") return;
    this.paused = true;
    void this.context?.suspend();
    this.setState({ status: "paused" });
  }

  resume() {
    if (this.state.status !== "paused") return;
    if (this.restartOnResume && this.current) {
      this.restartOnResume = false;
      void this.play(this.current.position);
      return;
    }
    this.paused = false;
    void this.context?.resume();
    this.setState({ status: this.source ? "playing" : "buffering" });
  }

  stop() {
    this.run++;
    this.stopAudio();
    this.cancelRequests(new Set());
    this.current = null;
    this.paused = false;
    this.events.onSentence(null);
    this.setState({ status: "idle", progress: null });
  }

  async next() {
    if (!this.current) return;
    const next = await this.after(this.current.position);
    if (next) void this.play(next.position);
  }

  async previous() {
    if (!this.current) return;
    const { page, index } = this.current.position;
    if (index > 0) return void this.play({ page, index: index - 1 });
    for (let p = page - 1; p >= Math.max(1, page - MAX_EMPTY_PAGES); p--) {
      const sentences = await this.text.sentencesOn(p);
      if (sentences.length) return void this.play({ page: p, index: sentences.length - 1 });
    }
    void this.play({ page, index: 0 });
  }

  /** Changes voice or speed, restarting the current sentence if reading. */
  configure(options: { voice?: string; speed?: number }) {
    this.voice = options.voice ?? this.voice;
    this.speed = options.speed ?? this.speed;
    this.cancelRequests(new Set());
    if (!this.current) return;
    if (this.state.status === "paused") this.restartOnResume = true;
    else if (this.state.status !== "idle") void this.play(this.current.position);
  }

  dispose() {
    this.stop();
    void this.context?.close();
    this.context = null;
  }

  private key(sentence: Sentence) {
    return `${sentence.id}|${this.voice}|${this.speed}`;
  }

  private request(sentence: Sentence): Request {
    const key = this.key(sentence);
    let request = this.requests.get(key);
    if (!request) {
      request = this.client.generate(sentence.text, this.voice, this.speed);
      this.requests.set(key, request);
    }
    return request;
  }

  /** Cancels pending generation except for the given keys. */
  private cancelRequests(keep: Set<string>) {
    const ids: number[] = [];
    for (const [key, request] of this.requests) {
      if (!keep.has(key)) {
        ids.push(request.id);
        this.requests.delete(key);
      }
    }
    this.client.cancel(ids);
  }

  /** The sentence at a position, moving past the end of pages as needed. */
  private async at(position: Position): Promise<{ position: Position; sentence: Sentence } | null> {
    let { page, index } = position;
    for (let skipped = 0; page <= this.text.pageCount && skipped <= MAX_EMPTY_PAGES; skipped++) {
      const sentences = await this.text.sentencesOn(page);
      if (index < sentences.length) return { position: { page, index }, sentence: sentences[index] };
      page++;
      index = 0;
    }
    return null;
  }

  private after(position: Position) {
    return this.at({ page: position.page, index: position.index + 1 });
  }

  private async loop(run: number, from: Position) {
    let next = await this.at(from);

    while (next && run === this.run) {
      const { sentence, position } = next;
      this.current = next;

      // The sentences to have ready: this one and the next few.
      const wanted = [sentence];
      let cursor: Position = position;
      for (let i = 0; i < LOOKAHEAD; i++) {
        const following = await this.after(cursor);
        if (!following) break;
        wanted.push(following.sentence);
        cursor = following.position;
      }
      if (run !== this.run) return;

      // Drop stale requests first so the worker gets to this sentence next
      // (after a jump, older look-ahead requests would otherwise go first).
      this.cancelRequests(new Set(wanted.map((s) => this.key(s))));
      const request = this.request(sentence);
      for (const following of wanted.slice(1)) this.request(following);

      if (!this.paused) this.setState({ status: "buffering" });
      const audio = await request.promise;
      if (run !== this.run) return;

      this.events.onSentence(sentence);
      if (!this.paused) this.setState({ status: "playing" });
      await this.playAudio(audio);
      if (run !== this.run) return;

      this.requests.delete(this.key(sentence));
      next = await this.after(position);
    }

    if (run === this.run) this.stop();
  }

  private playAudio({ samples, sampleRate }: GeneratedAudio) {
    const context = this.context!;
    const buffer = context.createBuffer(1, samples.length, sampleRate);
    buffer.copyToChannel(new Float32Array(samples), 0);
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.connect(context.destination);
    this.source = source;
    return new Promise<void>((resolve) => {
      source.onended = () => {
        if (this.source === source) this.source = null;
        resolve();
      };
      source.start();
    });
  }

  private stopAudio() {
    const source = this.source;
    this.source = null;
    if (source) {
      source.onended = null;
      try {
        source.stop();
      } catch {
        // Already stopped.
      }
    }
  }
}
