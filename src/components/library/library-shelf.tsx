"use client";

import { useState } from "react";

import {
  DeleteIcon,
  ErrorIcon,
  FolderOpenIcon,
  LibraryBooksIcon,
  MenuBookIcon,
  PictureAsPdfIcon,
  RefreshIcon,
} from "@/components/icons";
import type { Library } from "@/components/library/use-library";
import { TOUCH_ICON_BUTTON } from "@/components/touch-targets";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";

type LibraryShelfProps = {
  library: Library;
  onOpen: (name: string) => void;
};

const sizeFormat = new Intl.NumberFormat(undefined, { maximumFractionDigits: 1 });

function formatSize(bytes: number): string {
  if (bytes < 1024 * 1024) return `${sizeFormat.format(Math.max(1, bytes / 1024))} KB`;
  return `${sizeFormat.format(bytes / (1024 * 1024))} MB`;
}

const withoutExtension = (name: string) => name.replace(/\.(pdf|epub)$/i, "");

/** The books in the library folder, or the steps to set one up. */
export function LibraryShelf({ library, onOpen }: LibraryShelfProps) {
  const { state, error } = library;
  // Kept after closing so the dialog's text doesn't vanish while it fades out.
  const [removal, setRemoval] = useState({ name: "", open: false });

  if (state.status === "checking") return null;

  const errorAlert = error && (
    <Alert variant="destructive">
      <ErrorIcon />
      <AlertDescription>{error}</AlertDescription>
    </Alert>
  );

  if (state.status === "unsupported") {
    return (
      <p className="text-muted-foreground text-sm text-balance">
        To keep your books in a folder on your computer, open this page in Chrome or Edge.
      </p>
    );
  }

  if (state.status === "no-folder" || state.status === "locked") {
    const locked = state.status === "locked";
    return (
      <section className="flex flex-col gap-4">
        <div className="flex flex-col items-center gap-4 rounded-xl border p-6">
          <LibraryBooksIcon className="text-muted-foreground size-8" />
          <div className="flex flex-col gap-1">
            <h2 className="font-medium">
              {locked ? `Your library is in “${state.folder.name}”` : "Keep a library on your computer"}
            </h2>
            <p className="text-muted-foreground text-sm text-balance">
              {locked
                ? "Your browser asks before the app opens the folder again."
                : "Choose a folder, and the books you open are saved there to read again later."}
            </p>
          </div>
          <div className="flex flex-wrap justify-center gap-2">
            {locked ? (
              <>
                <Button onClick={library.unlock}>Open library</Button>
                <Button variant="ghost" onClick={library.chooseFolder}>
                  Choose another folder
                </Button>
              </>
            ) : (
              <Button variant="outline" onClick={library.chooseFolder}>
                <FolderOpenIcon />
                Choose a folder
              </Button>
            )}
          </div>
        </div>
        {errorAlert}
      </section>
    );
  }

  const { folder, books } = state;

  return (
    <section className="flex flex-col gap-2 text-left" aria-label="Library">
      <div className="flex items-center gap-1">
        <h2 className="min-w-0 flex-1 truncate font-medium" title={folder.name}>
          {folder.name}
          <span className="text-muted-foreground font-normal">
            {" "}
            · {books.length} {books.length === 1 ? "book" : "books"}
          </span>
        </h2>
        <Button
          variant="ghost"
          size="icon-sm"
          className={TOUCH_ICON_BUTTON}
          aria-label="Reload folder"
          title="Reload folder"
          onClick={library.refresh}
        >
          <RefreshIcon />
        </Button>
        <Button variant="ghost" size="sm" onClick={library.chooseFolder}>
          <FolderOpenIcon />
          Change folder
        </Button>
      </div>

      {errorAlert}

      {books.length === 0 ? (
        <p className="text-muted-foreground rounded-xl border border-dashed p-6 text-center text-sm text-balance">
          No books in this folder yet. Books you open are saved here.
        </p>
      ) : (
        <ul className="divide-y overflow-hidden rounded-xl border">
          {books.map((book) => (
            <li key={book.name} className="flex items-center gap-1 pr-2">
              <button
                type="button"
                className="hover:bg-muted focus-visible:bg-muted flex min-w-0 flex-1 items-center gap-3 px-3 py-2.5 text-left outline-none"
                onClick={() => onOpen(book.name)}
              >
                {book.kind === "pdf" ? (
                  <PictureAsPdfIcon className="text-muted-foreground size-5 shrink-0" />
                ) : (
                  <MenuBookIcon className="text-muted-foreground size-5 shrink-0" />
                )}
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium" title={book.name}>
                    {withoutExtension(book.name)}
                  </span>
                  <span className="text-muted-foreground block text-xs">
                    {book.kind.toUpperCase()} · {formatSize(book.size)}
                  </span>
                </span>
              </button>
              <Button
                variant="ghost"
                size="icon-sm"
                className={TOUCH_ICON_BUTTON}
                aria-label={`Delete ${book.name}`}
                title="Delete from folder"
                onClick={() => setRemoval({ name: book.name, open: true })}
              >
                <DeleteIcon />
              </Button>
            </li>
          ))}
        </ul>
      )}

      <AlertDialog
        open={removal.open}
        onOpenChange={(open) => setRemoval((current) => ({ ...current, open }))}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="break-all">Delete “{removal.name}”?</AlertDialogTitle>
            <AlertDialogDescription>
              The file is deleted from your “{folder.name}” folder. It doesn’t go to the Recycle
              Bin or Trash, so this can’t be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => {
                setRemoval((current) => ({ ...current, open: false }));
                void library.remove(removal.name);
              }}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
