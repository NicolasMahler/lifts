// Backup file format. Spec §14.
const APP = 'strength-tracker';
const VERSION = 1;
const ARRAYS = ['exercises', 'templates', 'programs', 'sessions'];

export function buildExport(data, now) {
  return {
    app: APP, version: VERSION, exportedAt: now,
    exercises: data.exercises, templates: data.templates, programs: data.programs,
    sessions: data.sessions, settings: data.settings,
  };
}

export function parseImport(text) {
  let file;
  try { file = JSON.parse(text); } catch { throw new Error("This file isn't valid JSON"); }
  if (!file || typeof file !== 'object' || file.app !== APP) throw new Error("This isn't a Strength Tracker backup");
  if (file.version !== VERSION) throw new Error(`Unsupported backup version: ${file.version}`);
  const complete = ARRAYS.every(k => Array.isArray(file[k])) && file.settings && typeof file.settings === 'object';
  if (!complete) throw new Error('This backup is incomplete');
  const { exercises, templates, programs, sessions, settings } = file;
  return { exercises, templates, programs, sessions, settings };
}
