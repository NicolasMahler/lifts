// App-wide data state. Every action writes to IndexedDB first, then updates state.
import { html, createContext, useContext, useEffect, useMemo, useState, useCallback } from '../../vendor/preact-htm.js';
import * as db from './db.js';

const DataContext = createContext(null);
let queue = Promise.resolve();

const upsert = (list, obj) => {
  const i = list.findIndex(x => x.id === obj.id);
  if (i === -1) return [...list, obj];
  const next = list.slice();
  next[i] = obj;
  return next;
};

async function loadAll() {
  const [exercises, templates, programs, sessions, settings] = await Promise.all([
    db.getAll('exercises'), db.getAll('templates'), db.getAll('programs'), db.getAll('sessions'), db.getSettings(),
  ]);
  return { exercises, templates, programs, sessions, settings };
}

export function DataProvider({ children }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => { loadAll().then(setData).catch(setError); }, []);

  // State first (so rapid edits build on each other), then IndexedDB. Writes are queued in order.
  const saveIn = useCallback((store, key) => async (obj) => {
    setData(d => ({ ...d, [key]: upsert(d[key], obj) }));
    queue = queue.then(() => db.put(store, obj)).catch(e => { setError(e); });
    await queue;
    return obj;
  }, []);

  const actions = useMemo(() => ({
    saveExercise: saveIn('exercises', 'exercises'),
    saveTemplate: saveIn('templates', 'templates'),
    saveProgram: saveIn('programs', 'programs'),
    saveSession: saveIn('sessions', 'sessions'),
    deleteTemplate: async (id) => {
      await db.remove('templates', id);
      setData(d => ({ ...d, templates: d.templates.filter(t => t.id !== id) }));
    },
    deleteSession: async (id) => {
      await db.remove('sessions', id);
      setData(d => ({ ...d, sessions: d.sessions.filter(s => s.id !== id) }));
    },
    saveSettings: async (s) => {
      await db.saveSettings(s);
      setData(d => ({ ...d, settings: s }));
      return s;
    },
    replaceAll: async (next) => {
      await db.replaceAll(next);
      setData(await loadAll());
    },
  }), [saveIn]);

  const value = useMemo(() => {
    if (!data) return null;
    return {
      ...data,
      exercisesById: Object.fromEntries(data.exercises.map(e => [e.id, e])),
      activeProgram: data.programs.find(p => p.status === 'active') ?? null,
      inProgressSession: data.sessions.find(s => s.inProgress) ?? null,
      actions,
    };
  }, [data, actions]);

  if (error) return html`<div class="screen"><h1>Couldn't open storage</h1><p class="muted">${String(error.message ?? error)}</p></div>`;
  if (!value) return html`<div class="screen"><p class="muted">Loading…</p></div>`;
  return html`<${DataContext.Provider} value=${value}>${children}<//>`;
}

export const useData = () => useContext(DataContext);
