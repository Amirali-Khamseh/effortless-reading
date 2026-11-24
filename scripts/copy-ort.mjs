// Copies the ONNX Runtime WebAssembly files used by Transformers.js into
// public/ort so text-to-speech runs without loading code from a CDN.
import { copyFileSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";

const require = createRequire(import.meta.url);
// The entry point lives in dist/, next to the WebAssembly files.
const entry = require.resolve("@huggingface/transformers");
const dist = dirname(entry);
const out = join(process.cwd(), "public", "ort");

mkdirSync(out, { recursive: true });
for (const file of ["ort-wasm-simd-threaded.jsep.mjs", "ort-wasm-simd-threaded.jsep.wasm"]) {
  copyFileSync(join(dist, file), join(out, file));
}
