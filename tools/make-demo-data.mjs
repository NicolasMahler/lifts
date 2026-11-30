// Generates realistic fake data as a backup file for local testing.
//   node tools/make-demo-data.mjs            → writes dev/demo-backup.json
// Then import it in the app (Settings → Import backup) on http://localhost:8080.
// Uses the app's own rules (program flow, session building, deload), so the data is consistent.
import { mkdirSync, writeFileSync } from 'node:fs';
import { STARTER_EXERCISES, DEFAULT_SETTINGS } from '../src/core/seed.js';
import { copyExercise } from '../src/core/equipment.js';
import { createProgram, nextUp, advance, skip, completeSession } from '../src/core/program.js';
import { buildSession } from '../src/core/session.js';
import { deloadTargets } from '../src/core/deload.js';
import { buildExport } from '../src/core/backup.js';

// Deterministic randomness so every run gives the same data.
let seed = 42;
const rand = () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296);
const roundTo = (v, step) => Math.round(v / step) * step;

// --- Exercises: starters + a few cable variants made with the copy rule ---
const exercises = STARTER_EXERCISES.map(e => ({ ...e }));
const byId = Object.fromEntries(exercises.map(e => [e.id, e]));
const variant = (id, attachment, newId) => {
  const c = { ...copyExercise(byId[id]), id: newId, attachment };
  exercises.push(c);
  byId[newId] = c;
};
variant('triceps-pushdown', 'Rope', 'triceps-pushdown-rope');
variant('triceps-pushdown', 'Curved (EZ) bar', 'triceps-pushdown-ez');
variant('seated-cable-row', 'Straight bar', 'seated-cable-row-bar');
exercises.push({
  id: 'landmine-press', name: 'Landmine Press', primaryMuscle: 'Front Delts', secondaryMuscles: ['Triceps'],
  isBodyweight: false, archived: false, equipment: 'Other', attachment: null,
});
byId['landmine-press'] = exercises.at(-1);

// --- Starting loads (lb) and target reps per exercise; step = weekly increase ---
const PLAN = {
  'bench-press': [185, 8, 5], 'incline-db-press': [60, 10, 2.5], 'barbell-row': [155, 8, 5], 'lat-pulldown': [140, 10, 5],
  'overhead-press': [105, 8, 2.5], 'triceps-pushdown-rope': [50, 12, 2.5], 'db-curl': [30, 12, 2.5], 'face-pull': [40, 15, 2.5],
  'back-squat': [225, 6, 5], 'romanian-deadlift': [185, 8, 5], 'leg-press': [360, 10, 10], 'lying-leg-curl': [90, 12, 5],
  'standing-calf-raise': [150, 12, 5], 'pull-up': [0, 8, 0], 'dip': [0, 10, 0], 'seated-cable-row-bar': [130, 10, 5],
  'deadlift': [275, 5, 10], 'front-squat': [155, 6, 5], 'hip-thrust': [205, 10, 10], 'lateral-raise': [20, 15, 0],
  'hanging-leg-raise': [0, 12, 0], 'triceps-pushdown-ez': [55, 10, 2.5], 'hammer-curl': [35, 10, 2.5], 'landmine-press': [70, 10, 5],
  'leg-extension': [110, 12, 5], 'cable-crunch': [70, 15, 5],
};

const day = (id, name, exIds, sets = 3) => ({ id, name, isRest: false, exercises: exIds.map(exerciseId => ({ exerciseId, defaultSets: sets })) });
const rest = (id) => ({ id, name: 'Rest', isRest: true, exercises: [] });

const templates = [
  {
    id: 'tpl-ppl', name: 'Push/Pull/Legs', cycleCount: 6, days: [
      day('ppl-push', 'Push', ['bench-press', 'overhead-press', 'dip', 'lateral-raise', 'triceps-pushdown-ez']),
      day('ppl-pull', 'Pull', ['deadlift', 'pull-up', 'seated-cable-row-bar', 'face-pull', 'hammer-curl']),
      day('ppl-legs', 'Legs', ['front-squat', 'hip-thrust', 'leg-extension', 'standing-calf-raise', 'cable-crunch']),
      rest('ppl-rest'),
    ],
  },
  {
    id: 'tpl-ul', name: 'Upper/Lower', cycleCount: 8, days: [
      day('ul-upper', 'Upper', ['bench-press', 'barbell-row', 'overhead-press', 'triceps-pushdown-rope', 'db-curl']),
      day('ul-lower', 'Lower', ['back-squat', 'romanian-deadlift', 'lying-leg-curl', 'standing-calf-raise']),
      rest('ul-rest1'),
      day('ul-upper2', 'Upper 2', ['incline-db-press', 'lat-pulldown', 'landmine-press', 'pull-up', 'face-pull']),
      day('ul-lower2', 'Lower 2', ['leg-press', 'romanian-deadlift', 'hanging-leg-raise', 'standing-calf-raise']),
      rest('ul-rest2'),
    ],
  },
];

const settings = { ...DEFAULT_SETTINGS, bodyweight: 182 };
const programs = [];
const sessions = [];
let clock = new Date('2026-10-12T17:30:00.000Z');
const tick = () => { const iso = clock.toISOString(); clock = new Date(clock.getTime() + 86400000); return iso; };

// Fill one built session with plausible numbers and tick every set.
function fill(session, program, cycleIndex) {
  const targets = session.isDeload ? deloadTargets(program, sessions, session.dayId, settings) : {};
  const doneMuscles = new Set();
  for (const entry of session.entries) {
    const ex = byId[entry.exerciseId];
    const [base, reps, step] = PLAN[entry.exerciseId] ?? [50, 10, 2.5];
    const work = roundTo(base + step * cycleIndex, step >= 5 ? 5 : 2.5);
    entry.sets = entry.sets.map((s, i) => {
      const t = targets[entry.exerciseId]?.[i];
      const last = i === entry.sets.length - 1;
      const r = t ? t.reps : Math.max(1, reps - (last && rand() < 0.45 ? 1 + Math.floor(rand() * 2) : 0));
      const set = { reps: r, weight: t ? t.weight : work, isWarmup: false, done: true };
      if (ex.isBodyweight) set.bodyweightAtTime = settings.bodyweight;
      if (!session.isDeload && rand() < 0.25) set.rpe = 7 + Math.round(rand() * 4) / 2;
      return set;
    });
    // Two warm-ups on the first exercise for each primary muscle (heavy barbell work only).
    if (!doneMuscles.has(ex.primaryMuscle) && ex.equipment === 'Barbell' && !session.isDeload) {
      const w = (pct, r) => ({ reps: r, weight: roundTo(work * pct, 5), isWarmup: true, done: true });
      entry.sets = [w(0.5, 10), w(0.75, 5), ...entry.sets];
    }
    doneMuscles.add(ex.primaryMuscle);
  }
  return session;
}

function run(template, { stopAfterPositions = Infinity, skipAt = [] } = {}) {
  let program = createProgram(template, clock.toISOString());
  program.id = `prog-${template.id}`;
  let n = 0;
  while (program.status === 'active' && n < stopAfterPositions) {
    const next = nextUp(program);
    const now = tick();
    if (next.day.isRest) program = advance(program, 'rest', now);
    else if (skipAt.includes(n)) program = skip(program, now);
    else {
      const s = fill(buildSession({ program, next, sessions, settings, now }), program, next.cycle - 1);
      s.inProgress = false;
      s.date = now;
      sessions.push(s);
      program = completeSession(program, s, now);
    }
    n++;
  }
  programs.push(program);
  return program;
}

run(templates[0], { skipAt: [13] });                              // finished 6-cycle PPL incl. deload, one skipped day
run(templates[1], { stopAfterPositions: 3 * 6 + 2, skipAt: [9] }); // Upper/Lower: into cycle 4, one skipped day

settings.lastBackupAt = new Date('2026-11-20T09:00:00.000Z').toISOString();
const file = buildExport({ exercises, templates, programs, sessions, settings }, new Date().toISOString());
mkdirSync(new URL('../dev/', import.meta.url), { recursive: true });
writeFileSync(new URL('../dev/demo-backup.json', import.meta.url), JSON.stringify(file, null, 1));
console.log(`wrote dev/demo-backup.json: ${exercises.length} exercises, ${templates.length} templates, ${programs.length} programs, ${sessions.length} workouts (last ${sessions.at(-1).date.slice(0, 10)})`);
