export const MAX_FILE_SIZE = 200 * 1024 * 1024; // 200 MB

/** A book that can't be opened, with a message to show the reader. */
export class DocumentOpenError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DocumentOpenError";
  }
}
