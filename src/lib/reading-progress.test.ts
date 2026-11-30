import { describe, expect, it, vi } from "vitest";

import { loadLastPage, MAX_BOOKS, saveLastPage } from "./reading-progress";

function memoryStore(initial: Record<string, string> = {}) {
  const items = new Map(Object.entries(initial));
  return {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, value),
  };
}

describe("reading progress", () => {
  it("has nothing for a book that hasn't been read", () => {
    expect(loadLastPage("Dune", 400, memoryStore())).toBeNull();
  });

  it("reopens a book at the last page saved for its title", () => {
    const store = memoryStore();
    saveLastPage("Dune", 12, store);
    saveLastPage("Dune", 37, store);
    saveLastPage("Emma", 5, store);
    expect(loadLastPage("Dune", 400, store)).toBe(37);
    expect(loadLastPage("Emma", 300, store)).toBe(5);
  });

  it("keeps the saved page inside the book", () => {
    const store = memoryStore();
    saveLastPage("Dune", 500, store);
    expect(loadLastPage("Dune", 400, store)).toBe(400);
  });

  it("ignores broken or unexpected saved data", () => {
    expect(loadLastPage("Dune", 400, memoryStore({ "effortless-reading:last-page": "{" }))).toBeNull();
    expect(
      loadLastPage("Dune", 400, memoryStore({ "effortless-reading:last-page": '{"Dune":{"page":"x"}}' })),
    ).toBeNull();
  });

  it("forgets the least recently read books past the limit", () => {
    vi.useFakeTimers();
    const store = memoryStore();
    for (let i = 0; i <= MAX_BOOKS; i++) {
      vi.setSystemTime(i * 1000);
      saveLastPage(`Book ${i}`, 2, store);
    }
    vi.useRealTimers();
    expect(loadLastPage("Book 0", 10, store)).toBeNull();
    expect(loadLastPage("Book 1", 10, store)).toBe(2);
    expect(loadLastPage(`Book ${MAX_BOOKS}`, 10, store)).toBe(2);
  });

  it("does nothing without storage", () => {
    expect(() => saveLastPage("Dune", 3, null)).not.toThrow();
    expect(loadLastPage("Dune", 400, null)).toBeNull();
  });
});
