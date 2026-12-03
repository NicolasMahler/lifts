// A program day as it is in a given cycle, and replacing an exercise in a program beyond today's
// workout. No imports, so deload.js and program.js can both use it without an import cycle.
//
// 'cycle': stored in program.exerciseSwaps[cycle] ({ from: to }) and applied by programDay for that
// cycle only. 'program': the program's own days change (all remaining cycles). Templates are never
// touched. On a day that already has the new exercise, the old one is dropped (no duplicates).

const swapIn = (exercises, from, to) => (exercises.some(x => x.exerciseId === to)
  ? exercises.filter(x => x.exerciseId !== from)
  : exercises.map(x => (x.exerciseId === from ? { ...x, exerciseId: to } : x)));

// The day as it is in `cycle`: the program's day with that cycle's replacements applied.
export function programDay(program, cycle, dayId) {
  const day = program.days.find(d => d.id === dayId);
  const swaps = program.exerciseSwaps?.[cycle];
  if (!day || !swaps) return day;
  let exercises = day.exercises;
  for (const [from, to] of Object.entries(swaps)) exercises = swapIn(exercises, from, to);
  return exercises === day.exercises ? day : { ...day, exercises };
}

// Whether any day, as it is in `cycle`, has the exercise.
export const usesExercise = (program, exerciseId, cycle) =>
  program.days.some(d => programDay(program, cycle, d.id).exercises.some(x => x.exerciseId === exerciseId));

// Add from → to to one cycle's swaps. If `from` is itself a swapped-in exercise (X → from), the
// chain collapses to X → to, and X → X (replaced back to the original) is dropped; so repeated
// replaces in a cycle always end on the last pick.
function addSwap(swaps = {}, from, to) {
  const next = { ...swaps };
  let chained = false;
  for (const [k, v] of Object.entries(next)) {
    if (v === from) { chained = true; if (k === to) delete next[k]; else next[k] = to; }
  }
  if (!chained) { delete next[from]; if (from !== to) next[from] = to; }
  return next;
}

export function replaceExercise(program, { from, to, scope, cycle }) {
  if (scope === 'cycle') {
    return { ...program, exerciseSwaps: { ...(program.exerciseSwaps ?? {}), [cycle]: addSwap(program.exerciseSwaps?.[cycle], from, to) } };
  }
  if (scope === 'program') {
    // This and later cycles: swaps into `from` now point at `to`; swaps of `from`/`to` themselves
    // would override the new days, so they go.
    const swaps = {};
    for (const [c, s] of Object.entries(program.exerciseSwaps ?? {})) {
      if (Number(c) < cycle) { swaps[c] = s; continue; }
      const kept = {};
      for (const [k, v] of Object.entries(s)) {
        if (k === from || k === to) continue;
        kept[k] = v === from ? to : v;
      }
      if (Object.keys(kept).length) swaps[c] = kept;
    }
    return { ...program, exerciseSwaps: swaps, days: program.days.map(d => ({ ...d, exercises: swapIn(d.exercises, from, to) })) };
  }
  return program;
}
