import { DocumentOpenError } from "../open-error";

import { parseEpub, type EpubBook } from "./book";

export type OpenedEpub = {
  book: EpubBook;
  title: string;
  fileName: string;
};

async function unzip(data: Uint8Array): Promise<Record<string, Uint8Array>> {
  const fflate = await import("fflate");
  return new Promise((resolve, reject) => {
    // Unzips in a worker, so a large book doesn't freeze the page.
    fflate.unzip(data, (error, files) => (error ? reject(error) : resolve(files)));
  });
}

export async function openEpub(file: File, signal?: AbortSignal): Promise<OpenedEpub> {
  const data = new Uint8Array(await file.arrayBuffer());
  signal?.throwIfAborted();

  let files: Record<string, Uint8Array>;
  try {
    files = await unzip(data);
  } catch {
    signal?.throwIfAborted();
    throw new DocumentOpenError("This file looks damaged or isn't a valid EPUB.");
  }
  signal?.throwIfAborted();

  const book = parseEpub(files, file.name);
  return { book, title: book.title, fileName: file.name };
}
