// What a workout summary shows — right after Finish workout, and for any past workout opened from
// History: time, volume, sets, how it compares with the last time this day was done BEFORE it
// (prior = sessions dated earlier, so old workouts compare correctly), new records, and each
// exercise's best set against last time.
import { isWorking, effectiveWeight, e1rm, sessionVolume } from './calc.js';
import { lastTime, prFlags } from './history.js';
import { workoutLength } from './session.js';

// Best set: highest estimated 1RM; sets it can't estimate (over 12 reps) by weight, then reps.
const rank = (s, ex) => [e1rm(s, ex) ?? -1, effectiveWeight(s, ex), s.reps ?? 0];
const better = (a, b, ex) => {
  const x = rank(a, ex), y = rank(b, ex);
  for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return x[i] > y[i];
  return false;
};
const bestOf = (sets, ex) => sets.reduce((best, s) => (!best || better(s, best, ex) ? s : best), null);

const signed = (n, unit) => `${n > 0 ? '+' : '−'}${Math.abs(n)} ${unit}`;
// '+10 lb' / '−5 lb' when the weight differs, else '+1 rep' / '−2 reps', else 'same'; null with no last time.
export function setChange(now, last, ex) {
  if (!last) return null;
  // Bodyweight exercises: the added weight, so a change in bodyweight doesn't read as progress.
  const lifted = (s) => (ex?.isBodyweight ? (s.weight ?? 0) : effectiveWeight(s, ex));
  const dw = Math.round((lifted(now) - lifted(last)) * 100) / 100;
  if (dw) return signed(dw, 'lb');
  const dr = (now.reps ?? 0) - (last.reps ?? 0);
  if (dr) return signed(dr, Math.abs(dr) === 1 ? 'rep' : 'reps');
  return 'same';
}

export function workoutSummary({ session, sessions, exercisesById }) {
  const prior = sessions.filter(s => s.id !== session.id && !s.inProgress && s.date < session.date);
  const length = workoutLength(session);
  const volume = sessionVolume(session, exercisesById);
  const sets = session.entries.reduce((n, e) => n + e.sets.filter(isWorking).length, 0);

  const prev = prior.filter(s => s.programId === session.programId && s.dayId === session.dayId)
    .reduce((a, s) => (!a || s.date > a.date ? s : a), null);
  let previous = null;
  if (prev) {
    const prevVolume = sessionVolume(prev, exercisesById);
    const prevLength = workoutLength(prev);
    previous = {
      date: prev.date,
      volumePct: prevVolume > 0 ? Math.round(((volume - prevVolume) / prevVolume) * 100) : null,
      lengthDiff: length != null && prevLength != null ? length - prevLength : null,
    };
  }

  const records = [], bests = [];
  for (const entry of session.entries) {
    const ex = exercisesById[entry.exerciseId];
    const working = entry.sets.filter(isWorking);
    if (!ex || !working.length) continue;
    const best = bestOf(working, ex);
    bests.push({ exerciseId: entry.exerciseId, set: best, change: setChange(best, bestOf(lastTime(prior, ex.id, { dayId: session.dayId }), ex), ex) });
    if (session.isDeload) continue;
    const flagged = working.filter((s, i) => {
      const f = prFlags(s, ex, prior, { earlierSets: working.slice(0, i) });
      return f.e1rm || f.weight;
    });
    if (flagged.length) records.push({ exerciseId: entry.exerciseId, set: bestOf(flagged, ex) });
  }
  return { length, volume, sets, previous, records, bests };
}
