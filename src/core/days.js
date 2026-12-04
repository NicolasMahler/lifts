// Saved days: a reusable day (name + exercises) kept in a library. A template day made from one is
// a COPY that remembers where it came from (sourceDayId), so editing a saved day never silently
// changes templates or running programs; the template shows when its copy differs and lets you
// push the change either way. Pure functions.

const copyExercises = (exercises) => exercises.map(x => ({ ...x }));

// A saved day from a template day (a copy).
export const savedDayFrom = (day, id) => ({ id, name: day.name, exercises: copyExercises(day.exercises) });

// Paste a saved day into a (usually empty) template day: its name and exercises, and remember it.
export const pasteDay = (day, saved) => ({ ...day, name: saved.name, exercises: copyExercises(saved.exercises), sourceDayId: saved.id });

const sameExercise = (a, b) => a.exerciseId === b.exerciseId && a.defaultSets === b.defaultSets;

// Whether a template day's exercises (which, their order, their sets) differ from the saved day.
// The name doesn't count: renaming a day in one template isn't a change to its exercises.
export const dayDiffers = (day, saved) =>
  day.exercises.length !== saved.exercises.length || day.exercises.some((x, i) => !sameExercise(x, saved.exercises[i]));

// Exercise ids in the template day that the saved day doesn't have ("Added here").
export const addedHere = (day, saved) => {
  const have = new Set(saved.exercises.map(x => x.exerciseId));
  return new Set(day.exercises.map(x => x.exerciseId).filter(id => !have.has(id)));
};

// The saved day a template day came from, or null (never pasted, kept here only, or deleted).
export const linkedSource = (day, savedDays) => (day.sourceDayId && savedDays.find(s => s.id === day.sourceDayId)) || null;

// How many templates have at least one day made from this saved day.
export const templatesUsing = (templates, savedId) => templates.filter(t => t.days.some(d => d.sourceDayId === savedId)).length;

// "Push A" → "Push A 2" (or 3, …) when that name is taken.
export function copyName(name, savedDays) {
  const taken = new Set(savedDays.map(s => s.name));
  if (!taken.has(name)) return name;
  let n = 2;
  while (taken.has(`${name} ${n}`)) n++;
  return `${name} ${n}`;
}
