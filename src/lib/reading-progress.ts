/** Remembers the last page read in each book, keyed by its title. */

const STORAGE_KEY = "effortless-reading:last-page";

/** Older books are forgotten past this many, so storage can't grow forever. */
export const MAX_BOOKS = 100;

type Entry = { page: number; savedAt: number };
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

/** The page to reopen `title` at, or null if it hasn't been read before. */
export function loadLastPage(
  title: string,
  pageCount: number,
  store: PageStore | null = defaultStore(),
): number | null {
  if (!store) return null;
  try {
    const page = read(store)[title]?.page;
    if (!Number.isInteger(page) || page! < 1) return null;
    return Math.min(page!, pageCount);
  } catch {
    return null;
  }
}

export function saveLastPage(
  title: string,
  page: number,
  store: PageStore | null = defaultStore(),
) {
  if (!store) return;
  try {
    const progress = read(store);
    progress[title] = { page, savedAt: Date.now() };

    const newestFirst = Object.entries(progress)
      .sort(([, a], [, b]) => (b.savedAt ?? 0) - (a.savedAt ?? 0))
      .slice(0, MAX_BOOKS);
    store.setItem(STORAGE_KEY, JSON.stringify(Object.fromEntries(newestFirst)));
  } catch {
    // Storage can be unavailable (private mode) or full; the book just reopens at page 1.
  }
}
