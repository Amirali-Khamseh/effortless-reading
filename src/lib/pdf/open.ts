import type { PDFDocumentProxy } from "pdfjs-dist";

import { loadPdfjs } from "./pdfjs";

export const MAX_FILE_SIZE = 200 * 1024 * 1024; // 200 MB

export class PdfOpenError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PdfOpenError";
  }
}

export type OpenedPdf = {
  pdf: PDFDocumentProxy;
  title: string;
  fileName: string;
};

export function validatePdfFile(file: File): PdfOpenError | null {
  const looksLikePdf =
    file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
  if (!looksLikePdf) return new PdfOpenError("That file isn't a PDF.");
  if (file.size > MAX_FILE_SIZE) {
    return new PdfOpenError("That PDF is larger than 200 MB.");
  }
  return null;
}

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
  const invalid = validatePdfFile(file);
  if (invalid) throw invalid;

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
      throw new PdfOpenError(
        "This PDF is password-protected. Remove the password and try again.",
      );
    }
    if (error instanceof pdfjs.InvalidPDFException) {
      throw new PdfOpenError("This file looks damaged or isn't a valid PDF.");
    }
    throw new PdfOpenError("Couldn't open this PDF.");
  }

  const metadata = await pdf.getMetadata().catch(() => null);
  const info = metadata?.info as { Title?: unknown } | undefined;

  return { pdf, title: titleFrom(info?.Title, file.name), fileName: file.name };
}
