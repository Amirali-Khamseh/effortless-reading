type Pdfjs = typeof import("pdfjs-dist");
type PdfjsViewer = typeof import("pdfjs-dist/web/pdf_viewer.mjs");

let loading: Promise<{ pdfjs: Pdfjs; viewer: PdfjsViewer }> | null = null;

/**
 * Loads pdf.js and its viewer components on demand, in the browser only.
 * Parsing runs in a Web Worker so large documents don't block the UI.
 */
export function loadPdfjs() {
  loading ??= (async () => {
    const pdfjs = await import("pdfjs-dist");
    if (!pdfjs.GlobalWorkerOptions.workerPort) {
      pdfjs.GlobalWorkerOptions.workerPort = new Worker(
        new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url),
        { type: "module" },
      );
    }
    // The viewer components read pdf.js from this global.
    (globalThis as { pdfjsLib?: Pdfjs }).pdfjsLib = pdfjs;
    const viewer = await import("pdfjs-dist/web/pdf_viewer.mjs");
    return { pdfjs, viewer };
  })();
  return loading;
}
