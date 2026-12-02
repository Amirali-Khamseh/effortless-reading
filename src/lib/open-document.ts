import { bookKind } from "./book-files";
import { openEpub, type OpenedEpub } from "./epub/open";
import { DocumentOpenError, MAX_FILE_SIZE } from "./open-error";
import { openPdf, type OpenedPdf } from "./pdf/open";

export type OpenedDocument = ({ kind: "pdf" } & OpenedPdf) | ({ kind: "epub" } & OpenedEpub);

export async function openDocument(file: File, signal?: AbortSignal): Promise<OpenedDocument> {
  const kind = bookKind(file.name, file.type);
  if (!kind) throw new DocumentOpenError("That file isn't a PDF or an EPUB.");
  if (file.size > MAX_FILE_SIZE) {
    throw new DocumentOpenError("That book is larger than 200 MB.");
  }
  return kind === "pdf"
    ? { kind, ...(await openPdf(file, signal)) }
    : { kind, ...(await openEpub(file, signal)) };
}

/** Frees what an open document holds on to. */
export function releaseDocument(document: OpenedDocument) {
  if (document.kind === "pdf") void document.pdf.loadingTask.destroy();
}
