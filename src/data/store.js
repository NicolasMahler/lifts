// App-wide data state. Actions update state first (so rapid edits build on each other),
// then write to IndexedDB through one ordered queue. A failed write shows a banner and
// rejects to the caller; it never unmounts the screen the user is on.
import { html, createContext, useContext, useEffect, useMemo, useState, useCallback } from '../../vendor/preact-htm.js';
import * as db from './db.js';
import { STARTER_EXERCISES, backfillStarters } from '../core/seed.js';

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
  const [loaded, templates, programs, sessions, days, settings] = await Promise.all([
    db.getAll('exercises'), db.getAll('templates'), db.getAll('programs'), db.getAll('sessions'), db.getAll('days'), db.getSettings(),
  ]);
  // One-time fill of equipment on starters seeded before equipment existed.
  const filled = backfillStarters(loaded, STARTER_EXERCISES);
  // If saving the fill-in fails, keep going with it in memory; it is retried on the next launch.
  for (const e of filled) await db.put('exercises', e).catch(() => {});
  const byId = Object.fromEntries(filled.map(e => [e.id, e]));
  const exercises = loaded.map(e => byId[e.id] ?? e);
  return { exercises, templates, programs, sessions, days, settings };
}

export function DataProvider({ children }) {
  const [data, setData] = useState(null);
  const [loadError, setLoadError] = useState(null);
  const [saveError, setSaveError] = useState(null);

  useEffect(() => { loadAll().then(setData).catch(setLoadError); }, []);

  // Queue a write; the returned promise rejects if it fails, and the banner appears.
  const write = useCallback((op) => {
    const p = queue.then(op);
    queue = p.then(() => setSaveError(null), (e) => setSaveError(e));
    return p;
  }, []);

  const saveIn = useCallback((store, key) => async (obj) => {
    setData(d => ({ ...d, [key]: upsert(d[key], obj) }));
    await write(() => db.put(store, obj));
    return obj;
  }, [write]);

  const actions = useMemo(() => ({
    saveExercise: saveIn('exercises', 'exercises'),
    saveTemplate: saveIn('templates', 'templates'),
    saveProgram: saveIn('programs', 'programs'),
    saveSession: saveIn('sessions', 'sessions'),
    saveDay: saveIn('days', 'days'),
    deleteDay: async (id) => {
      setData(d => ({ ...d, days: d.days.filter(x => x.id !== id) }));
      await write(() => db.remove('days', id));
    },
    deleteTemplate: async (id) => {
      setData(d => ({ ...d, templates: d.templates.filter(t => t.id !== id) }));
      await write(() => db.remove('templates', id));
    },
    deleteSession: async (id) => {
      setData(d => ({ ...d, sessions: d.sessions.filter(s => s.id !== id) }));
      await write(() => db.remove('sessions', id));
    },
    saveSettings: async (s) => {
      setData(d => ({ ...d, settings: s }));
      await write(() => db.saveSettings(s));
      return s;
    },
    // Not optimistic: state only changes once the whole import has been written.
    replaceAll: async (next) => {
      await write(() => db.replaceAll(next));
      setData(await loadAll());
    },
  }), [saveIn, write]);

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

  if (loadError) return html`<div class="screen"><h1>Couldn't open storage</h1><p class="muted">${String(loadError.message ?? loadError)}</p>
    <button class="btn primary" onClick=${() => location.reload()}>Reload</button></div>`;
  if (!value) return html`<div class="screen"><p class="muted">Loading…</p></div>`;
  return html`<${DataContext.Provider} value=${value}>
    ${saveError && html`<div class="save-error" role="alert">
      Couldn't save your last change. <button class="btn link" onClick=${() => location.reload()}>Reload</button>
    </div>`}
    ${children}
  <//>`;
}

export const useData = () => useContext(DataContext);
