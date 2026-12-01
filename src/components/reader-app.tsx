"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";

import { ErrorIcon, ProgressActivityIcon } from "@/components/icons";
import { BookDropzone } from "@/components/book-dropzone";
import { Logo } from "@/components/logo";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { openDocument, releaseDocument, type OpenedDocument } from "@/lib/open-document";
import { DocumentOpenError } from "@/lib/open-error";

// The viewers pull in pdf.js and its styles, so load them only when needed.
const PdfViewer = dynamic(
  () => import("@/components/pdf-viewer").then((mod) => mod.PdfViewer),
  { ssr: false },
);
const EpubViewer = dynamic(
  () => import("@/components/epub-viewer").then((mod) => mod.EpubViewer),
  { ssr: false },
);

type State =
  | { status: "idle"; error?: string }
  | { status: "opening"; fileName: string }
  | { status: "ready"; document: OpenedDocument };

export function ReaderApp() {
  const [state, setState] = useState<State>({ status: "idle" });
  const abortRef = useRef<AbortController | null>(null);
  const documentRef = useRef<OpenedDocument | null>(null);

  const closeDocument = () => {
    abortRef.current?.abort();
    if (documentRef.current) releaseDocument(documentRef.current);
    documentRef.current = null;
  };

  useEffect(() => closeDocument, []);

  async function handleFile(file: File) {
    closeDocument();
    const controller = new AbortController();
    abortRef.current = controller;

    setState({ status: "opening", fileName: file.name });
    try {
      const document = await openDocument(file, controller.signal);
      documentRef.current = document;
      setState({ status: "ready", document });
    } catch (error) {
      if (controller.signal.aborted) return;
      if (error instanceof DocumentOpenError) {
        setState({ status: "idle", error: error.message });
      } else {
        console.error(error);
        setState({ status: "idle", error: "Something went wrong while opening this book." });
      }
    }
  }

  function reset() {
    closeDocument();
    setState({ status: "idle" });
  }

  if (state.status === "ready") {
    const { document } = state;
    return document.kind === "pdf" ? (
      <PdfViewer pdf={document.pdf} title={document.title} onClose={reset} />
    ) : (
      <EpubViewer book={document.book} title={document.title} onClose={reset} />
    );
  }

  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-10 overflow-auto px-6 py-16 text-center">
      <div className="flex max-w-xl flex-col items-center gap-4">
        <Logo className="mb-2 h-16 w-auto" />
        <h1 className="text-4xl font-semibold tracking-tight text-balance">
          Let your book read itself
        </h1>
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
          <BookDropzone onFile={handleFile} />
        )}

        {state.status === "idle" && state.error && (
          <Alert variant="destructive">
            <ErrorIcon />
            <AlertTitle>Couldn&apos;t open that file</AlertTitle>
            <AlertDescription>{state.error}</AlertDescription>
          </Alert>
        )}
      </div>
    </main>
  );
}
