// Backup file format. Spec §14.
import { DEFAULT_SETTINGS } from './seed.js';

const APP = 'strength-tracker';
const VERSION = 1;
const ARRAYS = ['exercises', 'templates', 'programs', 'sessions'];

export function buildExport(data, now) {
  return {
    app: APP, version: VERSION, exportedAt: now,
    exercises: data.exercises, templates: data.templates, programs: data.programs,
    sessions: data.sessions, days: data.days, settings: data.settings,
  };
}

const isObj = (x) => !!x && typeof x === 'object' && !Array.isArray(x);
const isRecord = (x) => isObj(x) && typeof x.id === 'string';
const isSavedDay = (d) => isRecord(d) && typeof d.name === 'string' && Array.isArray(d.exercises)
  && d.exercises.every(x => isObj(x) && typeof x.exerciseId === 'string');
const isSession = (s) => Array.isArray(s.entries) && s.entries.every(e => isObj(e) && Array.isArray(e.sets) && e.sets.every(isObj));

export function parseImport(text) {
  let file;
  try { file = JSON.parse(text); } catch { throw new Error("This file isn't valid JSON"); }
  if (!isObj(file) || file.app !== APP) throw new Error("This isn't a Strength Tracker backup");
  if (file.version !== VERSION) throw new Error(`Unsupported backup version: ${file.version}`);
  if (!ARRAYS.every(k => Array.isArray(file[k])) || !isObj(file.settings)) throw new Error('This backup is incomplete');
  // Saved days arrived later: a backup made before them has none (an empty library).
  const days = file.days ?? [];
  const intact = ARRAYS.every(k => file[k].every(isRecord)) && file.sessions.every(isSession)
    && Array.isArray(days) && days.every(isSavedDay);
  if (!intact) throw new Error('This backup is damaged');
  const { exercises, templates, programs, sessions } = file;
  return { exercises, templates, programs, sessions, days, settings: { ...DEFAULT_SETTINGS, ...file.settings } };
}
