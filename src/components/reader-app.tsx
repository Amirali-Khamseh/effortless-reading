"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";

import {
  ErrorIcon,
  HeadphonesIcon,
  MenuBookIcon,
  ProgressActivityIcon,
} from "@/components/icons";
import { Logo } from "@/components/logo";
import { PdfDropzone } from "@/components/pdf-dropzone";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { openPdf, PdfOpenError, type OpenedPdf } from "@/lib/pdf/open";

// The viewer pulls in pdf.js and its styles, so load it only when needed.
const PdfViewer = dynamic(
  () => import("@/components/pdf-viewer").then((mod) => mod.PdfViewer),
  { ssr: false },
);

type State =
  | { status: "idle"; error?: string }
  | { status: "opening"; fileName: string }
  | { status: "ready"; document: OpenedPdf };

export function ReaderApp() {
  const [state, setState] = useState<State>({ status: "idle" });
  const abortRef = useRef<AbortController | null>(null);
  const documentRef = useRef<OpenedPdf | null>(null);

  const closeDocument = () => {
    abortRef.current?.abort();
    void documentRef.current?.pdf.loadingTask.destroy();
    documentRef.current = null;
  };

  useEffect(() => closeDocument, []);

  async function handleFile(file: File) {
    closeDocument();
    const controller = new AbortController();
    abortRef.current = controller;

    setState({ status: "opening", fileName: file.name });
    try {
      const document = await openPdf(file, controller.signal);
      documentRef.current = document;
      setState({ status: "ready", document });
    } catch (error) {
      if (controller.signal.aborted) return;
      if (error instanceof PdfOpenError) {
        setState({ status: "idle", error: error.message });
      } else {
        console.error(error);
        setState({ status: "idle", error: "Something went wrong while opening this PDF." });
      }
    }
  }

  function reset() {
    closeDocument();
    setState({ status: "idle" });
  }

  if (state.status === "ready") {
    return (
      <PdfViewer
        pdf={state.document.pdf}
        title={state.document.title}
        onClose={reset}
      />
    );
  }

  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-10 overflow-auto px-6 py-16 text-center">
      <div className="flex max-w-xl flex-col items-center gap-4">
        <Logo className="mb-2 h-16 w-auto" />
        <h1 className="text-4xl font-semibold tracking-tight text-balance">
          Read PDFs without the clutter. Listen when your eyes need a break.
        </h1>
        <p className="text-muted-foreground text-lg text-pretty">
          Open a PDF to read it in a clean, focused view with free text-to-speech
          that runs entirely in your browser. Your files never leave your device.
        </p>
      </div>

      <div className="flex w-full max-w-md flex-col gap-4">
        {state.status === "opening" ? (
          <div className="flex flex-col items-center gap-4 rounded-xl border p-10">
            <ProgressActivityIcon className="text-muted-foreground size-8 animate-spin" />
            <p className="max-w-full truncate text-sm">Opening {state.fileName}…</p>
            <Button variant="outline" onClick={reset}>
              Cancel
            </Button>
          </div>
        ) : (
          <PdfDropzone onFile={handleFile} />
        )}

        {state.status === "idle" && state.error && (
          <Alert variant="destructive">
            <ErrorIcon />
            <AlertTitle>Couldn&apos;t open that file</AlertTitle>
            <AlertDescription>{state.error}</AlertDescription>
          </Alert>
        )}
      </div>

      <ul className="text-muted-foreground flex flex-wrap justify-center gap-6 text-sm">
        <li className="flex items-center gap-2">
          <MenuBookIcon className="size-4" /> Pages exactly as published
        </li>
        <li className="flex items-center gap-2">
          <HeadphonesIcon className="size-4" /> Free in-browser TTS
        </li>
      </ul>
    </main>
  );
}
