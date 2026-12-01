/** Remembers where each book was left, keyed by its title. */

const STORAGE_KEY = "effortless-reading:last-page";

/** Older books are forgotten past this many, so storage can't grow forever. */
export const MAX_BOOKS = 100;

/** `offset` is how far into the page reading was, from 0 to 1 (EPUB pages are long). */
type Entry = { page: number; offset?: number; savedAt: number };

export type SavedLocation = { page: number; offset: number };
type Progress = Record<string, Entry>;

type PageStore = Pick<Storage, "getItem" | "setItem">;

const defaultStore = (): PageStore | null =>
  typeof localStorage === "undefined" ? null : localStorage;

function read(store: PageStore): Progress {
  const parsed: unknown = JSON.parse(store.getItem(STORAGE_KEY) ?? "{}");
  return parsed && typeof parsed === "object" && !Array.isArray(parsed)
    ? (parsed as Progress)
    : {};
}

/** Where to reopen `key`, or null if it hasn't been read before. */
export function loadLastLocation(
  key: string,
  pageCount: number,
  store: PageStore | null = defaultStore(),
): SavedLocation | null {
  if (!store) return null;
  try {
    const entry = read(store)[key];
    const page = entry?.page;
    if (!Number.isInteger(page) || page < 1) return null;
    if (page > pageCount) return { page: pageCount, offset: 0 };
    const offset = entry.offset;
    const valid = typeof offset === "number" && offset >= 0 && offset <= 1;
    return { page, offset: valid ? offset : 0 };
  } catch {
    return null;
  }
}

export function saveLastLocation(
  key: string,
  { page, offset }: SavedLocation,
  store: PageStore | null = defaultStore(),
) {
  if (!store) return;
  try {
    const progress = read(store);
    progress[key] = offset ? { page, offset, savedAt: Date.now() } : { page, savedAt: Date.now() };

    const newestFirst = Object.entries(progress)
      .sort(([, a], [, b]) => (b.savedAt ?? 0) - (a.savedAt ?? 0))
      .slice(0, MAX_BOOKS);
    store.setItem(STORAGE_KEY, JSON.stringify(Object.fromEntries(newestFirst)));
  } catch {
    // Storage can be unavailable (private mode) or full; the book just reopens at the start.
  }
}

/** The page to reopen `title` at, or null if it hasn't been read before. */
export function loadLastPage(
  title: string,
  pageCount: number,
  store: PageStore | null = defaultStore(),
): number | null {
  return loadLastLocation(title, pageCount, store)?.page ?? null;
}

export function saveLastPage(
  title: string,
  page: number,
  store: PageStore | null = defaultStore(),
) {
  saveLastLocation(title, { page, offset: 0 }, store);
}
