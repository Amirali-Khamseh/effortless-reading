/**
 * Remembers the library folder between visits. Folder handles can't go in
 * localStorage, but IndexedDB can store them.
 */

const DB_NAME = "effortless-reading";
const STORE = "library";
const FOLDER_KEY = "folder";

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function run<T>(
  mode: IDBTransactionMode,
  action: (store: IDBObjectStore) => IDBRequest,
): Promise<T> {
  const db = await openDb();
  try {
    return await new Promise<T>((resolve, reject) => {
      const transaction = db.transaction(STORE, mode);
      const request = action(transaction.objectStore(STORE));
      transaction.oncomplete = () => resolve(request.result as T);
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error);
    });
  } finally {
    db.close();
  }
}

export async function loadSavedFolder(): Promise<FileSystemDirectoryHandle | null> {
  try {
    const folder = await run<unknown>("readonly", (store) => store.get(FOLDER_KEY));
    return folder instanceof FileSystemDirectoryHandle ? folder : null;
  } catch {
    // IndexedDB can be unavailable (some private modes); then no folder is remembered.
    return null;
  }
}

export function saveFolder(folder: FileSystemDirectoryHandle): Promise<void> {
  return run("readwrite", (store) => store.put(folder, FOLDER_KEY));
}

export function forgetFolder(): Promise<void> {
  return run("readwrite", (store) => store.delete(FOLDER_KEY));
}
