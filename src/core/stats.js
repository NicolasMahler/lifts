// Series for the Progress charts. Spec §13.
import { isWorking, effectiveWeight, e1rm, setVolume, sessionVolume, muscleVolume } from './calc.js';
import { MUSCLES } from './seed.js';
import { displayName } from './equipment.js';
import { isDeloadCycle } from './program.js';

const completed = (sessions) => sessions.filter(s => !s.inProgress);
const byDate = (a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0);

export function exerciseSeries(sessions, exerciseId, exercisesById) {
  const ex = exercisesById[exerciseId];
  const out = [];
  for (const s of [...completed(sessions)].sort(byDate)) {
    const sets = s.entries.filter(e => e.exerciseId === exerciseId).flatMap(e => e.sets.filter(isWorking));
    if (!sets.length) continue;
    const e1rms = sets.map(x => e1rm(x, ex)).filter(v => v !== null);
    out.push({
      sessionId: s.id,
      date: s.date,
      isDeload: !!s.isDeload,
      e1rm: e1rms.length ? Math.max(...e1rms) : null,
      topWeight: Math.max(...sets.map(x => effectiveWeight(x, ex))),
      volume: sets.reduce((sum, x) => sum + setVolume(x, ex), 0),
    });
  }
  return out;
}

export function muscleSeries(sessions, programs, exercisesById, muscle) {
  const groups = new Map();
  for (const s of completed(sessions)) {
    const key = `${s.programId}|${s.cycle}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(s);
  }
  const progById = Object.fromEntries(programs.map(p => [p.id, p]));
  const out = [];
  for (const [key, group] of groups) {
    const [programId, cycleStr] = key.split('|');
    const program = progById[programId];
    if (!program) continue;
    const cycle = Number(cycleStr);
    out.push({
      programId, cycle,
      label: `${program.name} C${cycle}`,
      isDeload: isDeloadCycle(program, cycle),
      volume: muscleVolume(group, exercisesById)[muscle] ?? 0,
      _start: program.startedAt,
    });
  }
  out.sort((a, b) => (a._start < b._start ? -1 : a._start > b._start ? 1 : a.cycle - b.cycle));
  return out.map(({ _start, ...p }) => p);
}

// Which exercise chart measures have at least one value. Est. 1RM only exists for sets of
// 1–12 reps, so a high-rep exercise (e.g. 15-rep cable crunches) has none.
export function exerciseMetrics(series) {
  return ['e1rm', 'topWeight', 'volume'].filter(k => series.some(p => p[k] != null));
}

// Progress dropdowns only offer things that have logged data.
export function exercisesWithData(sessions, exercises) {
  const logged = new Set();
  for (const s of completed(sessions)) {
    for (const e of s.entries) if (e.sets.some(isWorking)) logged.add(e.exerciseId);
  }
  return exercises.filter(e => logged.has(e.id)).sort((a, b) => displayName(a, exercises).localeCompare(displayName(b, exercises)));
}

export function musclesWithData(sessions, exercisesById) {
  const vol = muscleVolume(completed(sessions), exercisesById);
  return MUSCLES.filter(m => (vol[m] ?? 0) > 0);
}

export function workoutSeries(sessions, exercisesById) {
  return [...completed(sessions)].sort(byDate).map(s => ({
    sessionId: s.id, date: s.date, isDeload: !!s.isDeload, volume: sessionVolume(s, exercisesById),
  }));
}
