/**
 * Local copy of a savegame (E132).
 *
 * With many AI airlines a save has several million characters (24 Hard AIs: 8.8 MB after 30 years). That does not
 * fit into `localStorage` (about 5 MB), so from mid-1988 every save in the browser failed. The copy is therefore
 * compressed (gzip, about 5 times smaller) and kept in IndexedDB, which holds far more.
 *
 * Fallbacks, so that no save is lost:
 * - No IndexedDB (or it refuses): the copy goes to `localStorage` as plain JSON, as before.
 * - Older saves are still in `localStorage`: reading looks in IndexedDB first, then there.
 *
 * Storing: after a copy reached IndexedDB, an older `localStorage` copy of the same key is removed, so only one
 * copy exists and a stale one can never be loaded.
 */

/** Where compressed copies live. Replaceable for tests. */
export interface PayloadBackend {
  get(key: string): Promise<Uint8Array | null>;
  put(key: string, bytes: Uint8Array): Promise<void>;
  remove(key: string): Promise<void>;
}

const DB_NAME = 'neo_saves';
const STORE = 'payloads';

/** The real backend: one IndexedDB object store keyed by the save key. */
function indexedDbBackend(): PayloadBackend | null {
  if (typeof indexedDB === 'undefined') return null;

  let opened: Promise<IDBDatabase> | null = null;
  const open = () => {
    if (!opened) {
      opened = new Promise<IDBDatabase>((resolve, reject) => {
        const request = indexedDB.open(DB_NAME, 1);
        request.onupgradeneeded = () => request.result.createObjectStore(STORE);
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
      // A failed open must not stay cached: the next try may work (private window closed, quota freed).
      opened.catch(() => { opened = null; });
    }
    return opened;
  };

  const run = async <T>(mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> => {
    const db = await open();
    return new Promise<T>((resolve, reject) => {
      const tx = db.transaction(STORE, mode);
      const request = action(tx.objectStore(STORE));
      // For writes the transaction must be complete, not only the request, before the data is safe.
      tx.oncomplete = () => resolve(request.result);
      tx.onerror = () => reject(tx.error ?? request.error);
      tx.onabort = () => reject(tx.error ?? new Error('IndexedDB transaction aborted'));
    });
  };

  return {
    get: async (key) => {
      const value = await run('readonly', (s) => s.get(key));
      return value instanceof Uint8Array ? value : null;
    },
    put: async (key, bytes) => { await run('readwrite', (s) => s.put(bytes, key)); },
    remove: async (key) => { await run('readwrite', (s) => s.delete(key)); },
  };
}

let backendOverride: PayloadBackend | null | undefined;

/** Tests only: replaces the backend (null = none, so everything falls back to `localStorage`). */
export function setPayloadBackendForTests(backend: PayloadBackend | null | undefined): void {
  backendOverride = backend;
}

function backend(): PayloadBackend | null {
  return backendOverride !== undefined ? backendOverride : indexedDbBackend();
}

// --- gzip ------------------------------------------------------------------

async function gzip(text: string): Promise<Uint8Array> {
  const stream = new Blob([text]).stream().pipeThrough(new CompressionStream('gzip'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

async function gunzip(bytes: Uint8Array): Promise<string> {
  const stream = new Blob([bytes as BlobPart]).stream().pipeThrough(new DecompressionStream('gzip'));
  return new Response(stream).text();
}

const canCompress = () => typeof CompressionStream !== 'undefined' && typeof DecompressionStream !== 'undefined';

// --- localStorage fallback --------------------------------------------------

function readLocal(key: string): unknown | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch (e) {
    console.warn(`[saves] could not read ${key}`, e);
    return null;
  }
}

function writeLocal(key: string, value: unknown): boolean {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch (e) {
    console.warn(`[saves] could not write ${key}`, e);
    return false;
  }
}

function removeLocal(key: string): void {
  try {
    localStorage.removeItem(key);
  } catch (e) {
    console.warn(`[saves] could not remove ${key}`, e);
  }
}

// --- public API --------------------------------------------------------------

/** Stores a copy. False when it could be stored nowhere. */
export async function storePayload(key: string, value: unknown): Promise<boolean> {
  const store = backend();
  if (store && canCompress()) {
    try {
      await store.put(key, await gzip(JSON.stringify(value)));
      removeLocal(key); // an older, larger copy in localStorage is now outdated
      return true;
    } catch (e) {
      console.warn(`[saves] IndexedDB write failed for ${key}, trying localStorage`, e);
    }
  }
  const stored = writeLocal(key, value);
  // An older IndexedDB copy would win on reading: it goes once the newer copy is safe.
  if (stored && store) await store.remove(key).catch(() => undefined);
  return stored;
}

/** Reads a copy: IndexedDB first, then `localStorage` (saves from before E132). Null when there is none. */
export async function fetchPayload<T = any>(key: string): Promise<T | null> {
  const store = backend();
  if (store && canCompress()) {
    try {
      const bytes = await store.get(key);
      if (bytes) return JSON.parse(await gunzip(bytes)) as T;
    } catch (e) {
      console.warn(`[saves] IndexedDB read failed for ${key}, trying localStorage`, e);
    }
  }
  return readLocal(key) as T | null;
}

/** Removes a copy from both places. */
export async function dropPayload(key: string): Promise<void> {
  removeLocal(key);
  const store = backend();
  if (!store) return;
  try {
    await store.remove(key);
  } catch (e) {
    console.warn(`[saves] IndexedDB remove failed for ${key}`, e);
  }
}
