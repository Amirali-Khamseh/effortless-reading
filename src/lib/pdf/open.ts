import type { PDFDocumentProxy } from "pdfjs-dist";

import { DocumentOpenError } from "../open-error";

import { loadPdfjs } from "./pdfjs";

export type OpenedPdf = {
  pdf: PDFDocumentProxy;
  title: string;
  fileName: string;
};

function titleFrom(metadataTitle: unknown, fileName: string): string {
  const title = typeof metadataTitle === "string" ? metadataTitle.trim() : "";
  // Many PDFs carry placeholder titles such as "Microsoft Word - draft.docx".
  if (title && !/^(untitled|microsoft word|document\d*$)/i.test(title)) {
    return title;
  }
  return fileName.replace(/\.pdf$/i, "");
}

export async function openPdf(
  file: File,
  signal?: AbortSignal,
): Promise<OpenedPdf> {
  const { pdfjs } = await loadPdfjs();
  const data = new Uint8Array(await file.arrayBuffer());
  signal?.throwIfAborted();

  const task = pdfjs.getDocument({ data });
  signal?.addEventListener("abort", () => void task.destroy(), { once: true });

  let pdf: PDFDocumentProxy;
  try {
    pdf = await task.promise;
  } catch (error) {
    signal?.throwIfAborted();
    if (error instanceof pdfjs.PasswordException) {
      throw new DocumentOpenError(
        "This PDF is password-protected. Remove the password and try again.",
      );
    }
    if (error instanceof pdfjs.InvalidPDFException) {
      throw new DocumentOpenError("This file looks damaged or isn't a valid PDF.");
    }
    throw new DocumentOpenError("Couldn't open this PDF.");
  }

  const metadata = await pdf.getMetadata().catch(() => null);
  const info = metadata?.info as { Title?: unknown } | undefined;

  return { pdf, title: titleFrom(info?.Title, file.name), fileName: file.name };
}
