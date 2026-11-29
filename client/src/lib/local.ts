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

export interface VideoProbe {
  duration: number;
  width: number;
  height: number;
  poster?: string;
}

/** Human label for a pixel height, e.g. 2160 -> "4K", 1080 -> "1080p". */
export function resolutionLabel(width?: number, height?: number): string {
  const h = height || 0;
  if (h >= 2160) return '4K';
  if (h >= 1440) return '1440p';
  if (h >= 1080) return '1080p';
  if (h >= 720) return '720p';
  if (h >= 480) return '480p';
  if (h >= 360) return '360p';
  return h ? `${h}p` : 'Unknown';
}

/**
 * Reads duration and pixel dimensions from a local video file and grabs a
 * poster frame, entirely in the browser (no upload to a server).
 */
export function probeVideoFile(file: Blob): Promise<VideoProbe> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const video = document.createElement('video');
    let settled = false;
    const finish = (result: VideoProbe) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      video.removeAttribute('src');
      try {
        video.load();
      } catch {
        /* ignore */
      }
      URL.revokeObjectURL(url);
      resolve(result);
    };
    const timer = setTimeout(() => finish({ duration: 0, width: 0, height: 0 }), 8000);
    video.preload = 'metadata';
    video.muted = true;
    video.playsInline = true;
    video.onloadedmetadata = () => {
      const duration = Number.isFinite(video.duration) ? video.duration : 0;
      const width = video.videoWidth || 0;
      const height = video.videoHeight || 0;
      const grab = () => {
        let poster: string | undefined;
        try {
          if (width && height) {
            const canvas = document.createElement('canvas');
            canvas.width = 480;
            canvas.height = Math.max(1, Math.round((height / width) * 480));
            const ctx = canvas.getContext('2d');
            if (ctx) {
              ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
              poster = canvas.toDataURL('image/jpeg', 0.72);
            }
          }
        } catch {
          poster = undefined;
        }
        finish({ duration, width, height, poster });
      };
      video.onseeked = grab;
      const target = duration > 1 ? Math.min(duration * 0.25, duration - 0.1) : 0;
      try {
        video.currentTime = target;
      } catch {
        grab();
      }
      if (target === 0) grab();
    };
    video.onerror = () => finish({ duration: 0, width: 0, height: 0 });
    video.src = url;
  });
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
