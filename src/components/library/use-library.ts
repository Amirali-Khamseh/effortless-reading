"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import {
  deleteBook,
  folderAccess,
  librarySupported,
  listBooks,
  pickFolder,
  readBook,
  saveBook,
  type LibraryBook,
} from "@/lib/library/folder";
import { forgetFolder, loadSavedFolder, saveFolder } from "@/lib/library/saved-folder";

export type LibraryState =
  | { status: "checking" }
  | { status: "unsupported" }
  | { status: "no-folder" }
  /** The folder is remembered, but the browser needs the user's OK to use it again. */
  | { status: "locked"; folder: FileSystemDirectoryHandle }
  | { status: "ready"; folder: FileSystemDirectoryHandle; books: LibraryBook[] };

export type Library = ReturnType<typeof useLibrary>;

const errorName = (error: unknown) => (error instanceof DOMException ? error.name : "");

/** The library folder on disk: which folder it is, the books in it, and changes to them. */
export function useLibrary() {
  const [state, setState] = useState<LibraryState>({ status: "checking" });
  const [error, setError] = useState<string | null>(null);
  // The folder in use, so late results for a folder that was since replaced are dropped.
  const folderRef = useRef<FileSystemDirectoryHandle | null>(null);

  const failed = useCallback(async (folder: FileSystemDirectoryHandle, cause: unknown) => {
    if (folderRef.current !== folder) return;
    switch (errorName(cause)) {
      case "NotAllowedError":
      case "SecurityError":
        setState({ status: "locked", folder });
        return;
      case "NotFoundError":
        folderRef.current = null;
        await forgetFolder().catch(() => {});
        setState({ status: "no-folder" });
        setError(`The “${folder.name}” folder was moved or deleted. Choose it again.`);
        return;
      default:
        console.error(cause);
        setError(`Something went wrong while reading the “${folder.name}” folder.`);
    }
  }, []);

  const show = useCallback(
    async (folder: FileSystemDirectoryHandle) => {
      folderRef.current = folder;
      try {
        const books = await listBooks(folder);
        if (folderRef.current === folder) setState({ status: "ready", folder, books });
      } catch (cause) {
        await failed(folder, cause);
      }
    },
    [failed],
  );

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const folder = librarySupported() ? await loadSavedFolder() : null;
      if (cancelled) return;
      if (!librarySupported()) return setState({ status: "unsupported" });
      if (!folder) return setState({ status: "no-folder" });

      folderRef.current = folder;
      const access = await folderAccess(folder).catch(() => "prompt" as const);
      if (cancelled) return;
      if (access === "granted") await show(folder);
      else setState({ status: "locked", folder });
    })();
    return () => {
      cancelled = true;
    };
  }, [show]);

  /** Reads the folder again, to pick up changes made outside the app. */
  const refresh = useCallback(async () => {
    const folder = folderRef.current;
    if (folder && (await folderAccess(folder).catch(() => "prompt")) === "granted") {
      await show(folder);
    }
  }, [show]);

  async function chooseFolder() {
    let folder: FileSystemDirectoryHandle;
    try {
      folder = await pickFolder();
    } catch (cause) {
      if (errorName(cause) !== "AbortError") {
        console.error(cause);
        setError("Couldn’t open that folder.");
      }
      return;
    }
    setError(null);
    await saveFolder(folder).catch((cause) => console.error(cause));
    await show(folder);
  }

  /** Asks the browser for access to the remembered folder. Call it from a click. */
  async function unlock() {
    if (state.status !== "locked") return;
    const { folder } = state;
    setError(null);
    const access = await folderAccess(folder, true).catch(() => "denied" as const);
    if (access === "granted") await show(folder);
    else setError(`The browser didn’t allow access to “${folder.name}”.`);
  }

  /** The book's file, or null (with an error shown) if it can't be read. */
  async function open(name: string): Promise<File | null> {
    if (state.status !== "ready") return null;
    setError(null);
    try {
      return await readBook(state.folder, name);
    } catch (cause) {
      if (errorName(cause) === "NotFoundError") {
        setError(`“${name}” is no longer in the folder.`);
        await show(state.folder);
      } else {
        await failed(state.folder, cause);
      }
      return null;
    }
  }

  /** Copies a book that was opened from elsewhere into the folder. */
  async function add(file: File) {
    if (state.status !== "ready") return;
    const { folder } = state;
    try {
      await saveBook(folder, file);
      await show(folder);
    } catch (cause) {
      if (errorName(cause) === "QuotaExceededError") {
        setError(`There isn’t enough space to save “${file.name}” to the folder.`);
      } else if (errorName(cause) === "NoModificationAllowedError") {
        setError(`“${file.name}” couldn’t be saved because the folder is read-only.`);
      } else {
        await failed(folder, cause);
      }
    }
  }

  async function remove(name: string) {
    if (state.status !== "ready") return;
    const { folder } = state;
    setError(null);
    try {
      await deleteBook(folder, name);
    } catch (cause) {
      if (errorName(cause) !== "NotFoundError") {
        console.error(cause);
        setError(`Couldn’t delete “${name}”. It may be open in another app.`);
      }
    }
    await show(folder);
  }

  return { state, error, chooseFolder, unlock, refresh, open, add, remove };
}
