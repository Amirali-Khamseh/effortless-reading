/** Reads and writes the books in the library folder on the user's disk. */

import { bookKind, type BookKind } from "../book-files";

export type LibraryBook = {
  /** The file's name in the folder, which is also its key. */
  name: string;
  kind: BookKind;
  size: number;
  lastModified: number;
};

const byName = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });

/** Whether this browser can keep a library in a folder (Chrome and Edge can). */
export function librarySupported(): boolean {
  return typeof window !== "undefined" && typeof window.showDirectoryPicker === "function";
}

/** Asks the user for a folder. Rejects with an AbortError if they cancel. */
export async function pickFolder(): Promise<FileSystemDirectoryHandle> {
  if (!window.showDirectoryPicker) throw new Error("Folders aren't supported in this browser.");
  return window.showDirectoryPicker({ id: "library", mode: "readwrite", startIn: "documents" });
}

/**
 * Whether the app may read and write `folder`. The browser can forget this
 * between visits; with `ask`, the user is asked again (only allowed after a click).
 */
export async function folderAccess(
  folder: FileSystemDirectoryHandle,
  ask = false,
): Promise<PermissionState> {
  const mode = { mode: "readwrite" } as const;
  const state = (await folder.queryPermission?.(mode)) ?? "granted";
  if (state !== "prompt" || !ask) return state;
  return (await folder.requestPermission?.(mode)) ?? "granted";
}

/** The PDFs and EPUBs directly inside `folder`, sorted by name. */
export async function listBooks(folder: FileSystemDirectoryHandle): Promise<LibraryBook[]> {
  const books: LibraryBook[] = [];
  for await (const entry of folder.values()) {
    // Dot files include macOS "._name.pdf" metadata files, which only look like books.
    if (entry.kind !== "file" || entry.name.startsWith(".")) continue;
    const kind = bookKind(entry.name);
    if (!kind) continue;
    try {
      const file = await (entry as FileSystemFileHandle).getFile();
      books.push({ name: entry.name, kind, size: file.size, lastModified: file.lastModified });
    } catch {
      // Skip files that vanish or are locked while listing.
    }
  }
  return books.sort((a, b) => byName.compare(a.name, b.name));
}

export async function readBook(folder: FileSystemDirectoryHandle, name: string): Promise<File> {
  const handle = await folder.getFileHandle(name);
  return handle.getFile();
}

/**
 * `name`, or `name (2)`, `name (3)`… if it is taken. Names are compared
 * ignoring case, as Windows and macOS do.
 */
export function freeName(name: string, taken: Iterable<string>): string {
  const used = new Set(Array.from(taken, (n) => n.toLowerCase()));
  if (!used.has(name.toLowerCase())) return name;
  const dot = name.lastIndexOf(".");
  const stem = dot > 0 ? name.slice(0, dot) : name;
  const extension = dot > 0 ? name.slice(dot) : "";
  for (let n = 2; ; n += 1) {
    const candidate = `${stem} (${n})${extension}`;
    if (!used.has(candidate.toLowerCase())) return candidate;
  }
}

async function namesIn(folder: FileSystemDirectoryHandle): Promise<string[]> {
  const names: string[] = [];
  for await (const name of folder.keys()) names.push(name);
  return names;
}

/**
 * Copies `file` into `folder` and returns its name there. A file with the same
 * name and size counts as the same book, so it isn't copied twice.
 */
export async function saveBook(folder: FileSystemDirectoryHandle, file: File): Promise<string> {
  const names = await namesIn(folder);
  const sameName = names.find((n) => n.toLowerCase() === file.name.toLowerCase());
  if (sameName) {
    const existing = await readBook(folder, sameName).catch(() => null);
    if (existing?.size === file.size) return sameName;
  }

  const name = freeName(file.name, names);
  const handle = await folder.getFileHandle(name, { create: true });
  try {
    const writable = await handle.createWritable();
    try {
      await writable.write(file);
      await writable.close();
    } catch (error) {
      await writable.abort().catch(() => {});
      throw error;
    }
  } catch (error) {
    // Don't leave an empty file behind.
    await folder.removeEntry(name).catch(() => {});
    throw error;
  }
  return name;
}

/** Deletes a book from disk. It doesn't go to the trash. */
export function deleteBook(folder: FileSystemDirectoryHandle, name: string): Promise<void> {
  return folder.removeEntry(name);
}
