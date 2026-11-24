import type { TtsDevice, WorkerRequest, WorkerResponse } from "./protocol";

export type GeneratedAudio = { samples: Float32Array; sampleRate: number };

type Pending = {
  resolve: (audio: GeneratedAudio) => void;
  reject: (error: Error) => void;
};

/** Runs Kokoro text-to-speech in a Web Worker. */
export class TtsClient {
  private worker: Worker;
  private nextId = 1;
  private pending = new Map<number, Pending>();
  private loading: Promise<TtsDevice> | null = null;
  private onProgressListener: ((loaded: number, total: number) => void) | null = null;

  constructor() {
    this.worker = new Worker(new URL("./tts.worker.ts", import.meta.url), {
      type: "module",
    });
    this.worker.addEventListener("message", (event: MessageEvent<WorkerResponse>) =>
      this.handle(event.data),
    );
  }

  private readyResolvers: {
    resolve: (device: TtsDevice) => void;
    reject: (error: Error) => void;
  } | null = null;

  private send(message: WorkerRequest) {
    this.worker.postMessage(message);
  }

  private handle(message: WorkerResponse) {
    switch (message.type) {
      case "progress":
        this.onProgressListener?.(message.loaded, message.total);
        break;
      case "ready":
        this.readyResolvers?.resolve(message.device);
        break;
      case "audio": {
        const pending = this.pending.get(message.id);
        this.pending.delete(message.id);
        pending?.resolve({ samples: message.samples, sampleRate: message.sampleRate });
        break;
      }
      case "error": {
        const error = new Error(message.message);
        if (message.id === undefined) {
          this.readyResolvers?.reject(error);
          this.loading = null;
          return;
        }
        const pending = this.pending.get(message.id);
        this.pending.delete(message.id);
        pending?.reject(error);
        break;
      }
    }
  }

  /** Downloads (first time only) and initializes the model. */
  load(
    onProgress?: (loaded: number, total: number) => void,
    device?: TtsDevice,
  ): Promise<TtsDevice> {
    if (onProgress) this.onProgressListener = onProgress;
    this.loading ??= new Promise<TtsDevice>((resolve, reject) => {
      this.readyResolvers = { resolve, reject };
      this.send({ type: "load", device });
    });
    return this.loading;
  }

  generate(text: string, voice: string, speed: number) {
    const id = this.nextId++;
    const promise = new Promise<GeneratedAudio>((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
    });
    this.send({ type: "generate", id, text, voice, speed });
    return { id, promise };
  }

  /** Drops queued requests; their promises never settle. */
  cancel(ids: number[]) {
    if (!ids.length) return;
    for (const id of ids) this.pending.delete(id);
    this.send({ type: "cancel", ids });
  }

  dispose() {
    this.worker.terminate();
    this.pending.clear();
  }
}
