// IndexedDB wrapper. Plain objects in, plain objects out.
import { STARTER_EXERCISES, DEFAULT_SETTINGS } from '../core/seed.js';

const DB_NAME = 'strength-tracker';
const DB_VERSION = 1;
export const STORES = ['exercises', 'templates', 'programs', 'sessions'];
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
    open.onupgradeneeded = () => {
      const db = open.result;
      for (const s of STORES) if (!db.objectStoreNames.contains(s)) db.createObjectStore(s, { keyPath: 'id' });
      if (!db.objectStoreNames.contains(SETTINGS_STORE)) db.createObjectStore(SETTINGS_STORE);
      fresh = true;
    };
    open.onsuccess = async () => {
      const db = open.result;
      if (fresh) {
        const tx = db.transaction(['exercises', SETTINGS_STORE], 'readwrite');
        for (const e of STARTER_EXERCISES) tx.objectStore('exercises').put(e);
        tx.objectStore(SETTINGS_STORE).put(DEFAULT_SETTINGS, SETTINGS_KEY);
        await done(tx);
      }
      resolve(db);
    };
    open.onerror = () => reject(open.error);
  });
  return dbPromise;
}

export async function getAll(store) {
  const db = await openDB();
  return req(db.transaction(store).objectStore(store).getAll());
}

export async function put(store, obj) {
  const db = await openDB();
  const tx = db.transaction(store, 'readwrite');
  tx.objectStore(store).put(obj);
  await done(tx);
  return obj;
}

export async function remove(store, id) {
  const db = await openDB();
  const tx = db.transaction(store, 'readwrite');
  tx.objectStore(store).delete(id);
  await done(tx);
}

export async function getSettings() {
  const db = await openDB();
  const s = await req(db.transaction(SETTINGS_STORE).objectStore(SETTINGS_STORE).get(SETTINGS_KEY));
  return { ...DEFAULT_SETTINGS, ...s };
}

export async function saveSettings(settings) {
  const db = await openDB();
  const tx = db.transaction(SETTINGS_STORE, 'readwrite');
  tx.objectStore(SETTINGS_STORE).put(settings, SETTINGS_KEY);
  await done(tx);
  return settings;
}

// Replaces everything in one transaction: if any write fails, nothing changes.
export async function replaceAll(data) {
  const db = await openDB();
  const tx = db.transaction([...STORES, SETTINGS_STORE], 'readwrite');
  for (const s of STORES) {
    const os = tx.objectStore(s);
    os.clear();
    for (const obj of data[s]) os.put(obj);
  }
  tx.objectStore(SETTINGS_STORE).put({ ...DEFAULT_SETTINGS, ...data.settings }, SETTINGS_KEY);
  await done(tx);
}

export async function requestPersist() {
  try { return await navigator.storage?.persist?.(); } catch { return false; }
}
