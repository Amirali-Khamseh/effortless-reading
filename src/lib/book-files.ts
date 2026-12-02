export type BookKind = "pdf" | "epub";

/** File types the reader opens, for a file input's `accept`. */
export const ACCEPTED_FILES = "application/pdf,.pdf,application/epub+zip,.epub";

/** Whether a file is a PDF or an EPUB, from its name and, if known, its MIME type. */
export function bookKind(name: string, type = ""): BookKind | null {
  const lower = name.toLowerCase();
  if (type === "application/pdf" || lower.endsWith(".pdf")) return "pdf";
  if (type === "application/epub+zip" || lower.endsWith(".epub")) return "epub";
  return null;
}
