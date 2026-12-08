import type { StateStorage } from 'zustand/middleware';

/**
 * Browser storage for the demo: one IndexedDB database with a small key-value store (app state) and a blob store
 * (uploaded documents, used from phase B). Everything is local to this browser and this machine.
 * If IndexedDB is blocked (private window, some previews, tests) it falls back to memory and `storageMode()` says so,
 * so the UI can warn that data will not survive a reload.
 */

const DB_NAME = 'acaera-nba';
const DB_VERSION = 1;
const KV = 'kv';
const BLOBS = 'blobs';

export type StorageMode = 'indexeddb' | 'memory';

let dbPromise: Promise<IDBDatabase | null> | null = null;
let mode: StorageMode = 'memory';
const memKv = new Map<string, string>();
const memBlobs = new Map<string, Blob>();

export const storageMode = (): StorageMode => mode;

function open(): Promise<IDBDatabase | null> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve) => {
    try {
      if (typeof indexedDB === 'undefined') return resolve(null);
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(KV)) db.createObjectStore(KV);
        if (!db.objectStoreNames.contains(BLOBS)) db.createObjectStore(BLOBS);
      };
      req.onsuccess = () => { mode = 'indexeddb'; resolve(req.result); };
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
  return dbPromise;
}

function run<T>(db: IDBDatabase, store: string, kind: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest): Promise<T | undefined> {
  return new Promise((resolve, reject) => {
    try {
      const tx = db.transaction(store, kind);
      const req = fn(tx.objectStore(store));
      tx.oncomplete = () => resolve(req.result as T | undefined);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    } catch (e) {
      reject(e);
    }
  });
}

export async function kvGet(key: string): Promise<string | null> {
  const db = await open();
  if (!db) return memKv.get(key) ?? null;
  try { return (await run<string>(db, KV, 'readonly', (s) => s.get(key))) ?? null; } catch { return memKv.get(key) ?? null; }
}

export async function kvSet(key: string, value: string): Promise<void> {
  memKv.set(key, value);
  const db = await open();
  if (!db) return;
  try { await run(db, KV, 'readwrite', (s) => s.put(value, key)); } catch { /* quota or blocked: memory copy remains */ }
}

export async function kvDel(key: string): Promise<void> {
  memKv.delete(key);
  const db = await open();
  if (!db) return;
  try { await run(db, KV, 'readwrite', (s) => s.delete(key)); } catch { /* ignore */ }
}

export async function blobPut(key: string, blob: Blob): Promise<void> {
  const db = await open();
  if (!db) { memBlobs.set(key, blob); return; }
  await run(db, BLOBS, 'readwrite', (s) => s.put(blob, key)); // let quota errors reach the caller so the upload can say so
}

export async function blobGet(key: string): Promise<Blob | null> {
  const db = await open();
  if (!db) return memBlobs.get(key) ?? null;
  try { return (await run<Blob>(db, BLOBS, 'readonly', (s) => s.get(key))) ?? null; } catch { return null; }
}

export async function blobDel(key: string): Promise<void> {
  memBlobs.delete(key);
  const db = await open();
  if (!db) return;
  try { await run(db, BLOBS, 'readwrite', (s) => s.delete(key)); } catch { /* ignore */ }
}

/** Remove every stored key and blob (used by "Reset demo"). */
export async function wipeAll(): Promise<void> {
  memKv.clear();
  memBlobs.clear();
  const db = await open();
  if (!db) return;
  try {
    await run(db, KV, 'readwrite', (s) => s.clear());
    await run(db, BLOBS, 'readwrite', (s) => s.clear());
  } catch { /* ignore */ }
}

/** How much this site is storing and may store, when the browser can tell us. */
export async function storageUsage(): Promise<{ used: number; quota: number } | null> {
  try {
    const e = await navigator.storage?.estimate?.();
    return e && e.quota ? { used: e.usage ?? 0, quota: e.quota } : null;
  } catch {
    return null;
  }
}

/** Ask the browser not to evict our data under storage pressure. Safe to call repeatedly. */
export async function requestPersistence(): Promise<boolean> {
  try { return (await navigator.storage?.persist?.()) ?? false; } catch { return false; }
}

/**
 * zustand storage adapter. In environments without IndexedDB (tests, server rendering) it is synchronous and in memory,
 * so the store hydrates immediately and nothing needs to wait.
 */
export const stateStorage: StateStorage = {
  getItem: (name) => (typeof indexedDB === 'undefined' ? memKv.get(name) ?? null : kvGet(name)),
  setItem: (name, value) => (typeof indexedDB === 'undefined' ? void memKv.set(name, value) : kvSet(name, value)),
  removeItem: (name) => (typeof indexedDB === 'undefined' ? void memKv.delete(name) : kvDel(name)),
};
