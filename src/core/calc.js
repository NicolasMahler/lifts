// Volume, effective weight, estimated 1RM. Spec §9.

export const roundTo = (value, step = 5) => Math.round(value / step) * step;

export const isWorking = (set) => !!set.done && !set.isWarmup;

export function effectiveWeight(set, exercise) {
  const w = set.weight ?? 0;
  return exercise?.isBodyweight ? (set.bodyweightAtTime ?? 0) + w : w;
}

export function setVolume(set, exercise) {
  return isWorking(set) ? (set.reps ?? 0) * effectiveWeight(set, exercise) : 0;
}

export function sessionVolume(session, exercisesById) {
  let total = 0;
  for (const entry of session.entries) {
    const ex = exercisesById[entry.exerciseId];
    for (const set of entry.sets) total += setVolume(set, ex);
  }
  return total;
}

export function muscleVolume(sessions, exercisesById) {
  const out = {};
  const add = (m, v) => { out[m] = (out[m] ?? 0) + v; };
  for (const session of sessions) {
    for (const entry of session.entries) {
      const ex = exercisesById[entry.exerciseId];
      if (!ex) continue;
      for (const set of entry.sets) {
        const v = setVolume(set, ex);
        if (!v) continue;
        add(ex.primaryMuscle, v);
        for (const m of ex.secondaryMuscles ?? []) add(m, v * 0.5);
      }
    }
  }
  return out;
}

export function e1rm(set, exercise) {
  const reps = set.reps ?? 0;
  if (reps < 1 || reps > 12) return null;
  const w = effectiveWeight(set, exercise);
  return reps === 1 ? w : w * (1 + reps / 30);
}
