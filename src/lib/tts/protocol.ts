/** Messages exchanged between the app and the text-to-speech worker. */

export type TtsDevice = "webgpu" | "wasm";

export type WorkerRequest =
  | { type: "load"; device?: TtsDevice }
  | { type: "generate"; id: number; text: string; voice: string; speed: number }
  | { type: "cancel"; ids: number[] };

export type WorkerResponse =
  | { type: "progress"; loaded: number; total: number }
  | { type: "ready"; device: TtsDevice }
  | { type: "audio"; id: number; samples: Float32Array; sampleRate: number }
  | { type: "error"; id?: number; message: string };
