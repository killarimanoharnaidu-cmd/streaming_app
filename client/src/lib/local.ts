import type { LocalFile } from './types';

const DB_NAME = 'novaplay-local';
const DB_VERSION = 1;
const FILES = 'files';
const BLOBS = 'blobs';

let dbPromise: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(FILES)) db.createObjectStore(FILES, { keyPath: 'id' });
      if (!db.objectStoreNames.contains(BLOBS)) db.createObjectStore(BLOBS);
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbPromise;
}

function tx<T>(store: string, mode: IDBTransactionMode, run: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return openDb().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const transaction = db.transaction(store, mode);
        const request = run(transaction.objectStore(store));
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      }),
  );
}

export async function listLocalFiles(): Promise<LocalFile[]> {
  const all = await tx<LocalFile[]>(FILES, 'readonly', (s) => s.getAll() as IDBRequest<LocalFile[]>);
  return (all || []).sort((a, b) => (a.addedAt < b.addedAt ? 1 : -1));
}

export async function putLocalFile(file: LocalFile): Promise<void> {
  await tx(FILES, 'readwrite', (s) => s.put(file));
}

export async function deleteLocalFile(id: string): Promise<void> {
  await tx(FILES, 'readwrite', (s) => s.delete(id));
}

export async function putBlob(key: string, blob: Blob): Promise<void> {
  await tx(BLOBS, 'readwrite', (s) => s.put(blob, key));
}

export async function getBlob(key: string): Promise<Blob | undefined> {
  return tx<Blob | undefined>(BLOBS, 'readonly', (s) => s.get(key));
}

export async function deleteBlob(key: string): Promise<void> {
  await tx(BLOBS, 'readwrite', (s) => s.delete(key));
}

export async function storageEstimate(): Promise<{ usage: number; quota: number }> {
  if (navigator.storage?.estimate) {
    const { usage = 0, quota = 0 } = await navigator.storage.estimate();
    return { usage, quota };
  }
  return { usage: 0, quota: 0 };
}

export function saveBlobToDevice(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
