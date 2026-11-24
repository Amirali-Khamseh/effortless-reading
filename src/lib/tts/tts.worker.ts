/// <reference lib="webworker" />
import { env } from "@huggingface/transformers";
import { KokoroTTS } from "kokoro-js";

import type { TtsDevice, WorkerRequest, WorkerResponse } from "./protocol";

const MODEL_ID = "onnx-community/Kokoro-82M-v1.0-ONNX";

declare const self: DedicatedWorkerGlobalScope;

// Load the ONNX Runtime WebAssembly files from this site (see scripts/copy-ort.mjs)
// instead of a CDN. Only the model itself is fetched from Hugging Face, once,
// and the browser caches it.
env.allowLocalModels = false;
if (env.backends.onnx.wasm) {
  env.backends.onnx.wasm.wasmPaths = new URL("/ort/", self.location.origin).href;
}

const post = (message: WorkerResponse, transfer: Transferable[] = []) =>
  self.postMessage(message, transfer);

let tts: Promise<KokoroTTS> | null = null;
const cancelled = new Set<number>();
let queue: Promise<void> = Promise.resolve();

async function detectDevice(): Promise<TtsDevice> {
  try {
    const gpu = (navigator as Navigator & { gpu?: { requestAdapter(): Promise<unknown> } }).gpu;
    if (gpu && (await gpu.requestAdapter())) return "webgpu";
  } catch {
    // Fall through to WebAssembly.
  }
  return "wasm";
}

function load(preferred?: TtsDevice) {
  tts ??= (async () => {
    const device = preferred ?? (await detectDevice());
    const files = new Map<string, { loaded: number; total: number }>();

    const model = await KokoroTTS.from_pretrained(MODEL_ID, {
      device,
      // WebGPU needs full precision for correct output; on the CPU the
      // 8-bit model is smaller (about 90 MB) and fast enough.
      dtype: device === "webgpu" ? "fp32" : "q8",
      progress_callback: (info) => {
        if (info.status !== "progress") return;
        files.set(info.file, { loaded: info.loaded, total: info.total });
        let loaded = 0;
        let total = 0;
        for (const file of files.values()) {
          loaded += file.loaded;
          total += file.total;
        }
        post({ type: "progress", loaded, total });
      },
    });

    // The first WebGPU runs compile shaders for the input sizes they see,
    // which takes several seconds. Do that now with a typical sentence so the
    // first real one starts quickly.
    if (device === "webgpu") {
      await model.generate(
        "This short warm-up sentence prepares the voice, so that reading can begin without a long pause.",
        { voice: "af_heart" },
      );
    }

    post({ type: "ready", device });
    return model;
  })();

  tts.catch((error: unknown) => {
    tts = null;
    post({ type: "error", message: errorMessage(error) });
  });
  return tts;
}

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : String(error);
}

self.addEventListener("message", (event: MessageEvent<WorkerRequest>) => {
  const request = event.data;

  switch (request.type) {
    case "load":
      void load(request.device);
      break;

    case "cancel":
      for (const id of request.ids) cancelled.add(id);
      break;

    case "generate":
      // Generate one sentence at a time, in request order.
      queue = queue.then(async () => {
        if (cancelled.delete(request.id)) return;
        try {
          const model = await load();
          const audio = await model.generate(request.text, {
            voice: request.voice as never,
            speed: request.speed,
          });
          if (cancelled.delete(request.id)) return;
          const samples = audio.audio as Float32Array;
          post(
            { type: "audio", id: request.id, samples, sampleRate: audio.sampling_rate },
            [samples.buffer],
          );
        } catch (error) {
          post({ type: "error", id: request.id, message: errorMessage(error) });
        }
      });
      break;
  }
});
