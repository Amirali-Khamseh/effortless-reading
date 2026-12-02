import { describe, expect, it } from "vitest";

import { deleteBook, freeName, listBooks, readBook, saveBook } from "./folder";

const notFound = () => new DOMException("Not found", "NotFoundError");

/** Just enough of a FileSystemDirectoryHandle, kept in memory. */
function fakeFolder(initial: Record<string, string> = {}, { failWrites = false } = {}) {
  const files = new Map<string, File>(
    Object.entries(initial).map(([name, text]) => [name, new File([text], name)]),
  );
  const subfolders = new Set<string>();

  const fileHandle = (name: string) => ({
    kind: "file" as const,
    name,
    getFile: async () => {
      const file = files.get(name);
      if (!file) throw notFound();
      return file;
    },
    createWritable: async () => {
      const chunks: Blob[] = [];
      return {
        write: async (data: Blob) => {
          if (failWrites) throw new DOMException("Disk full", "QuotaExceededError");
          chunks.push(data);
        },
        close: async () => void files.set(name, new File(chunks, name)),
        abort: async () => {},
      };
    },
  });

  const folder = {
    kind: "directory" as const,
    name: "Books",
    async *keys() {
      yield* files.keys();
      yield* subfolders;
    },
    async *values() {
      for (const name of files.keys()) yield fileHandle(name);
      for (const name of subfolders) yield { kind: "directory" as const, name };
    },
    getFileHandle: async (name: string, options?: { create?: boolean }) => {
      if (!files.has(name)) {
        if (!options?.create) throw notFound();
        files.set(name, new File([], name));
      }
      return fileHandle(name);
    },
    removeEntry: async (name: string) => {
      if (!files.delete(name)) throw notFound();
    },
  };

  return {
    folder: folder as unknown as FileSystemDirectoryHandle,
    files,
    subfolders,
  };
}

describe("freeName", () => {
  it("keeps a free name", () => {
    expect(freeName("Dune.epub", ["Other.epub"])).toBe("Dune.epub");
  });

  it("numbers a taken name, ignoring case", () => {
    expect(freeName("Dune.epub", ["dune.EPUB"])).toBe("Dune (2).epub");
    expect(freeName("Dune.epub", ["Dune.epub", "Dune (2).epub"])).toBe("Dune (3).epub");
  });

  it("handles names without an extension", () => {
    expect(freeName("notes", ["notes"])).toBe("notes (2)");
    expect(freeName(".pdf", [".pdf"])).toBe(".pdf (2)");
  });
});

describe("listBooks", () => {
  it("lists PDFs and EPUBs sorted by name, skipping other entries", async () => {
    const { folder, subfolders } = fakeFolder({
      "Chapter 10.pdf": "1234",
      "Chapter 2.pdf": "12",
      "Novel.EPUB": "1",
      "notes.txt": "x",
      "._Chapter 2.pdf": "macOS metadata",
    });
    subfolders.add("Old.pdf");

    const books = await listBooks(folder);
    expect(books.map(({ name, kind, size }) => ({ name, kind, size }))).toEqual([
      { name: "Chapter 2.pdf", kind: "pdf", size: 2 },
      { name: "Chapter 10.pdf", kind: "pdf", size: 4 },
      { name: "Novel.EPUB", kind: "epub", size: 1 },
    ]);
  });
});

describe("saveBook", () => {
  it("copies a new book into the folder", async () => {
    const { folder } = fakeFolder();
    const name = await saveBook(folder, new File(["book"], "Dune.epub"));
    expect(name).toBe("Dune.epub");
    expect(await (await readBook(folder, "Dune.epub")).text()).toBe("book");
  });

  it("doesn't copy a book that is already there", async () => {
    const { folder, files } = fakeFolder({ "dune.epub": "book" });
    expect(await saveBook(folder, new File(["book"], "Dune.epub"))).toBe("dune.epub");
    expect([...files.keys()]).toEqual(["dune.epub"]);
  });

  it("keeps a different book with the same name under a new name", async () => {
    const { folder, files } = fakeFolder({ "Dune.epub": "first edition" });
    expect(await saveBook(folder, new File(["second"], "Dune.epub"))).toBe("Dune (2).epub");
    expect(await files.get("Dune.epub")?.text()).toBe("first edition");
    expect(await files.get("Dune (2).epub")?.text()).toBe("second");
  });

  it("leaves no empty file behind when writing fails", async () => {
    const { folder, files } = fakeFolder({}, { failWrites: true });
    await expect(saveBook(folder, new File(["book"], "Dune.epub"))).rejects.toMatchObject({
      name: "QuotaExceededError",
    });
    expect(files.size).toBe(0);
  });
});

describe("deleteBook", () => {
  it("removes the file", async () => {
    const { folder, files } = fakeFolder({ "Dune.epub": "book" });
    await deleteBook(folder, "Dune.epub");
    expect(files.size).toBe(0);
  });
});
