// Deload targets for the final cycle. Spec §12.
import { roundTo, isWorking } from './calc.js';
import { lastTime } from './history.js';
import { programDay } from './programDay.js';

export function deloadTargets(program, sessions, dayId, settings) {
  const day = programDay(program, program.cycleCount, dayId); // the deload cycle, with its replacements
  if (!day) return {};
  const prevSession = sessions.find(s =>
    s.programId === program.id && s.cycle === program.cycleCount - 1 && s.dayId === dayId && !s.inProgress);

  const out = {};
  for (const { exerciseId } of day.exercises) {
    let source = prevSession
      ? prevSession.entries.filter(e => e.exerciseId === exerciseId).flatMap(e => e.sets.filter(isWorking))
      : [];
    if (!source.length) source = lastTime(sessions, exerciseId, { dayId });
    if (!source.length) continue;

    const count = Math.max(1, Math.ceil(source.length * settings.deloadSetFraction - 1e-9));
    out[exerciseId] = source.slice(0, count).map(s => ({
      reps: s.reps,
      weight: roundTo((s.weight ?? 0) * settings.deloadWeightPct / 100, 5),
    }));
  }
  return out;
}
