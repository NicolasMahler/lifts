// A program day as it is in a given cycle, and replacing an exercise in a program / template beyond
// today's workout. No imports, so deload.js and program.js can both use it without an import cycle.
//
// Replacing (or removing) only ever changes the same day (by day id) — never other days that happen to have the
// exercise. Templates and programs share day ids (a program copies its template's days).
// On a day that already has the new exercise, the old one is dropped (no duplicates).

const swapIn = (exercises, from, to) => (exercises.some(x => x.exerciseId === to)
  ? exercises.filter(x => x.exerciseId !== from)
  : exercises.map(x => (x.exerciseId === from ? { ...x, exerciseId: to } : x)));

const replaceInDay = (days, dayId, from, to) =>
  days.map(d => (d.id === dayId ? { ...d, exercises: swapIn(d.exercises, from, to) } : d));

// The day as it is in `cycle`. (st-v46 briefly stored per-cycle swaps in program.exerciseSwaps;
// programs saved then still apply them for that cycle.)
export function programDay(program, cycle, dayId) {
  const day = program.days.find(d => d.id === dayId);
  const swaps = program.exerciseSwaps?.[cycle];
  if (!day || !swaps) return day;
  let exercises = day.exercises;
  for (const [from, to] of Object.entries(swaps)) exercises = swapIn(exercises, from, to);
  return exercises === day.exercises ? day : { ...day, exercises };
}

// Whether the program's day (as it is this cycle) has the exercise.
export const dayHasExercise = (program, cycle, dayId, exerciseId) =>
  !!programDay(program, cycle, dayId)?.exercises.some(x => x.exerciseId === exerciseId);

// This program, every remaining cycle: that day's exercise is replaced.
export const replaceInProgram = (program, { dayId, from, to }) =>
  ({ ...program, days: replaceInDay(program.days, dayId, from, to) });

// The template (future programs): the same day's exercise is replaced, if the template still has it.
export const replaceInTemplate = (template, { dayId, from, to }) =>
  ({ ...template, days: replaceInDay(template.days, dayId, from, to) });

const removeFromDay = (days, dayId, exerciseId) =>
  days.map(d => (d.id === dayId ? { ...d, exercises: d.exercises.filter(x => x.exerciseId !== exerciseId) } : d));

// This program, every remaining cycle: the exercise comes off that day.
export const removeFromProgram = (program, { dayId, exerciseId }) =>
  ({ ...program, days: removeFromDay(program.days, dayId, exerciseId) });

// The template (future programs): the exercise comes off the same day, if the template still has it.
export const removeFromTemplate = (template, { dayId, exerciseId }) =>
  ({ ...template, days: removeFromDay(template.days, dayId, exerciseId) });
