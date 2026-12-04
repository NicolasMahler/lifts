// IndexedDB wrapper. Plain objects in, plain objects out.
// iOS Safari can drop the connection while the app is in the background, so every
// operation reconnects and retries once before giving up.
import { STARTER_EXERCISES, DEFAULT_SETTINGS } from '../core/seed.js';

const DB_NAME = 'strength-tracker';
// v2 (2026-12): + 'days' (saved days).
const DB_VERSION = 2;
export const STORES = ['exercises', 'templates', 'programs', 'sessions', 'days'];
const SETTINGS_STORE = 'settings';
const SETTINGS_KEY = 'settings';

let dbPromise = null;

const req = (r) => new Promise((resolve, reject) => {
  r.onsuccess = () => resolve(r.result);
  r.onerror = () => reject(r.error);
});
const done = (tx) => new Promise((resolve, reject) => {
  tx.oncomplete = () => resolve();
  tx.onerror = () => reject(tx.error);
  tx.onabort = () => reject(tx.error ?? new Error('Transaction aborted'));
});

export function openDB() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const open = indexedDB.open(DB_NAME, DB_VERSION);
    let fresh = false;
    open.onupgradeneeded = (e) => {
      const db = open.result;
      for (const s of STORES) if (!db.objectStoreNames.contains(s)) db.createObjectStore(s, { keyPath: 'id' });
      if (!db.objectStoreNames.contains(SETTINGS_STORE)) db.createObjectStore(SETTINGS_STORE);
      // Only a brand-new database is "fresh" (seed + default settings). An upgrade (e.g. v1 → v2
      // adding 'days') must not reseed or reset the owner's settings.
      fresh = e.oldVersion === 0;
    };
    open.onsuccess = async () => {
      const db = open.result;
      const forget = () => { dbPromise = null; };
      db.onclose = forget;
      db.onversionchange = () => { db.close(); forget(); };
      try {
        // Seed on first run, and again if a first-run seed failed (exercises store still empty).
        const empty = fresh || (await req(db.transaction('exercises').objectStore('exercises').count())) === 0;
        if (empty) {
          const tx = db.transaction(['exercises', SETTINGS_STORE], 'readwrite');
          for (const e of STARTER_EXERCISES) tx.objectStore('exercises').put(e);
          if (fresh) tx.objectStore(SETTINGS_STORE).put(DEFAULT_SETTINGS, SETTINGS_KEY);
          await done(tx);
        }
        resolve(db);
      } catch (e) {
        forget();
        reject(e);
      }
    };
    open.onerror = () => { dbPromise = null; reject(open.error); };
  });
  return dbPromise;
}

// Runs fn(tx) in a transaction; on failure drops the cached connection and tries once more.
async function run(storeNames, mode, fn) {
  for (let attempt = 0; ; attempt++) {
    try {
      const db = await openDB();
      const tx = db.transaction(storeNames, mode);
      const result = fn(tx);
      await done(tx);
      return await result;
    } catch (e) {
      dbPromise = null;
      if (attempt >= 1) throw e;
    }
  }
}

export const getAll = (store) => run(store, 'readonly', tx => req(tx.objectStore(store).getAll()));

export const put = (store, obj) => run(store, 'readwrite', tx => { tx.objectStore(store).put(obj); return obj; });

export const remove = (store, id) => run(store, 'readwrite', tx => { tx.objectStore(store).delete(id); });

export const getSettings = () => run(SETTINGS_STORE, 'readonly', tx => req(tx.objectStore(SETTINGS_STORE).get(SETTINGS_KEY)))
  .then(s => ({ ...DEFAULT_SETTINGS, ...s }));

export const saveSettings = (settings) => run(SETTINGS_STORE, 'readwrite', tx => {
  tx.objectStore(SETTINGS_STORE).put(settings, SETTINGS_KEY);
  return settings;
});

// Replaces everything in one transaction: if any write fails, the transaction aborts and nothing changes.
export const replaceAll = (data) => run([...STORES, SETTINGS_STORE], 'readwrite', tx => {
  try {
    for (const s of STORES) {
      const os = tx.objectStore(s);
      os.clear();
      for (const obj of data[s] ?? []) os.put(obj);
    }
    tx.objectStore(SETTINGS_STORE).put({ ...DEFAULT_SETTINGS, ...data.settings }, SETTINGS_KEY);
  } catch (e) {
    tx.abort();
    throw e;
  }
});

export async function requestPersist() {
  try { return await navigator.storage?.persist?.(); } catch { return false; }
}
