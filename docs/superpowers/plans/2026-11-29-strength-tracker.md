# Strength Tracker Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A personal, offline, installable iPhone web app for logging strength workouts in repeating cycles, with auto-deload, volume tracking and progress graphs.

**Architecture:** Pure-logic ES modules in `src/core/` hold every rule from the spec (volume, warm-ups, program flow, last time, PRs, deload, stats, backup) and are unit-tested with Node's built-in test runner. A thin IndexedDB layer (`src/data/`) persists plain objects. Preact + htm screens (`src/ui/`) call core functions and the data layer; no build step. A service worker makes it work offline; GitHub Pages hosts it.

**Tech Stack:** Plain HTML/CSS/JS ES modules · Preact + htm (vendored `htm/preact/standalone.module.js`) · Chart.js 4 (vendored UMD) · IndexedDB · Service Worker + Web App Manifest · Node 22 `node:test` (tests only, no npm dependencies) · GitHub Pages.

**Spec:** `docs/superpowers/specs/2026-11-29-strength-tracker-design.md`

## Global Constraints

- No build step. Everything the browser loads is a file in the repo. No CDN at runtime; libraries live in `vendor/`.
- No npm dependencies. `package.json` exists only for `"type": "module"` and `"test": "node --test tests/"`.
- Units: lb only. Weight inputs accept 2.5 lb steps. Deload weights round to the nearest 5 lb.
- Template cycle count: integer 6–12 inclusive. The final cycle (`cycle === cycleCount`) is the deload cycle — unless the template's `deload` is false (added 2026-11-30; use `isDeloadCycle(program, cycle)` from `src/core/program.js`).
- Muscle credit: primary 100%, each secondary 50%. Warm-up sets count 0 toward volume, PRs and last time.
- Deload defaults: `deloadWeightPct = 80`, `deloadSetFraction = 2/3`; both editable in Settings.
- Skip is always one-time: no prompt, never changes program days or template.
- Swap scopes, with this exact copy: "This cycle only" / "Rest of this program" / "Update template too".
- Only one active program at a time.
- Must run in iPhone Safari as a home-screen app and fully offline after first load.
- Vocabulary in UI copy: Template, Program, Cycle, Day, Session/Workout, Deload.

## Review Focus

1. **Bodyweight exercise logged before bodyweight is set in Settings** → volume must stay a finite number (bodyweight treated as 0) and the workout screen must show "Set your bodyweight in Settings". Test in Task 1 (`setVolume` with `bodyweightAtTime` undefined).
2. **Rows left with only grey placeholder values (never ✓'d)** → not counted anywhere and not used as "last time". Test in Task 1 (`setVolume` of `done: false` is 0) and Task 4 (`lastTime` ignores undone sets).
3. **Template edited or exercise archived while a program is running** → the running program keeps its own copy; history still shows archived exercises by name. Test in Task 3 (`createProgram` deep copy).
4. **Importing a wrong, corrupted or empty file** → rejected with a readable message and existing data untouched. Test in Task 6 (`parseImport` throws before any write).
5. **Deload when the previous cycle's day was skipped or the order was swapped** → targets still found by `dayId`, else last time, else no targets. Test in Task 5.

---

## File Structure

```
index.html                 app entry; iOS meta tags; loads vendor + src/app.js
manifest.webmanifest       PWA manifest
sw.js                      service worker (cache-first app shell)
styles.css                 all styling (dark, large tap targets)
icons/                     icon-192.png, icon-512.png, apple-touch-icon.png
vendor/preact-htm.js       htm/preact standalone ES module
vendor/chart.umd.js        Chart.js 4 UMD (global `Chart`)
src/app.js                 root component, tab routing, data provider
src/core/ids.js            uid()
src/core/calc.js           volume, effective weight, e1RM, rounding
src/core/seed.js           MUSCLES, STARTER_EXERCISES, DEFAULT_SETTINGS
src/core/warmup.js         warm-up eligibility rule
src/core/program.js        program creation, position, advance, skip, swap
src/core/history.js        lastTime, prFlags
src/core/deload.js         deloadTargets
src/core/stats.js          series for Progress charts
src/core/backup.js         buildExport, parseImport
src/data/db.js             IndexedDB wrapper
src/data/store.js          app data state + actions (Preact context)
src/ui/components.js       TabBar, Sheet, Card, Button, NumberInput
src/ui/today.js            Today screen
src/ui/workout.js          Workout logging screen
src/ui/history.js          History list + session edit
src/ui/progress.js         Progress charts
src/ui/templates.js        Template list + editor
src/ui/exercises.js        Exercise library + editor + picker
src/ui/settings.js         Settings, export, import
tests/*.test.js            node:test unit tests for src/core
tools/serve.mjs            tiny static dev server (node http) on port 8080
tools/make-icons.ps1       renders PNG icons with System.Drawing
.claude/launch.json        preview config for tools/serve.mjs
.gitignore                 .superpowers/
```

## Shared data shapes (from spec §8, plus one addition)

```
Exercise { id, name, primaryMuscle, secondaryMuscles: string[], isBodyweight: boolean, archived: boolean }
Template { id, name, cycleCount, days: Day[] }
Day      { id, name, isRest: boolean, exercises: [{ exerciseId, defaultSets }] }
Program  { id, templateId, name, cycleCount, days: Day[], status: 'active'|'finished',
           startedAt, finishedAt: string|null, position: { cycle, dayIndex },
           cycleOrderOverrides: { [cycle: number]: string[] /* dayIds */ },
           dayLog: [{ cycle, dayIndex, dayId, outcome: 'done'|'skipped'|'rest', sessionId?: string }] }
Session  { id, programId, cycle, dayId, date /* ISO */, isDeload, inProgress,
           entries: [{ exerciseId, sets: Set[] }] }
Set      { reps: number|null, weight: number|null, isWarmup: boolean, done: boolean,
           rpe?: number, bodyweightAtTime?: number }
Settings { bodyweight: number|null, deloadWeightPct: 80, deloadSetFraction: 2/3, rpeEnabled: false, lastBackupAt: string|null }
```

**Addition (builder call):** `Set.done`. Rows exist in the session as soon as the workout opens (for autosave), but only rows the owner ✓'d count. Every calculation ignores `done: false`.

---

### Task 1: Scaffold, test harness, volume maths

**Files:**
- Create: `package.json`, `.gitignore`, `src/core/ids.js`, `src/core/calc.js`, `tests/calc.test.js`

**Interfaces:**
- Produces:
  - `uid(): string` (crypto.randomUUID)
  - `roundTo(value: number, step = 5): number` — `Math.round(value / step) * step`
  - `isWorking(set): boolean` — `set.done && !set.isWarmup`
  - `effectiveWeight(set, exercise): number` — bodyweight exercises: `(set.bodyweightAtTime ?? 0) + (set.weight ?? 0)`; others: `set.weight ?? 0`
  - `setVolume(set, exercise): number` — `isWorking ? (set.reps ?? 0) * effectiveWeight : 0`
  - `sessionVolume(session, exercisesById): number`
  - `muscleVolume(sessions: Session[], exercisesById): Record<string, number>` — primary ×1, each secondary ×0.5
  - `e1rm(set, exercise): number|null` — Epley `w × (1 + reps/30)`; reps 1 → `w`; reps <1 or >12 → `null`

- [ ] **Step 1: Init repo and harness.** `git init` in the project root. `package.json`: `{ "name": "strength-tracker", "private": true, "type": "module", "scripts": { "test": "node --test tests/" } }`. `.gitignore`: `.superpowers/`.

- [ ] **Step 2: Write failing tests** in `tests/calc.test.js` (`import { test } from 'node:test'; import assert from 'node:assert/strict'`). Fixtures: `bench = { id:'bench-press', primaryMuscle:'Chest', secondaryMuscles:['Triceps','Front Delts'], isBodyweight:false }`, `pullup = { id:'pull-up', primaryMuscle:'Lats/Upper Back', secondaryMuscles:['Biceps'], isBodyweight:true }`.
  - `setVolume({reps:8, weight:185, done:true, isWarmup:false}, bench) === 1480`
  - warm-up set `{...same, isWarmup:true}` → `0`; `{...same, done:false}` → `0`
  - `setVolume({reps:10, weight:25, bodyweightAtTime:180, done:true, isWarmup:false}, pullup) === 2050`
  - **Review Focus 1:** `setVolume({reps:10, weight:0, done:true, isWarmup:false}, pullup) === 0` and `Number.isFinite(...)`
  - `muscleVolume([{entries:[{exerciseId:'bench-press', sets:[{reps:8,weight:185,done:true,isWarmup:false}]}]}], {'bench-press':bench})` deep-equals `{ Chest:1480, Triceps:740, 'Front Delts':740 }`
  - `e1rm({reps:5, weight:200}, bench)` ≈ `233.333` (use `Math.abs(x-233.333)<0.01`); reps 1 → `200`; reps 13 → `null`; reps 0 → `null`
  - `roundTo(148)===150`, `roundTo(147.4)===145`, `roundTo(129.5)===130`

- [ ] **Step 3: Run** `npm test` → FAIL (module not found).
- [ ] **Step 4: Implement** `src/core/ids.js` and `src/core/calc.js` with the signatures above.
- [ ] **Step 5: Run** `npm test` → all PASS.
- [ ] **Step 6: Commit** `git add -A && git commit -m "feat: project scaffold and volume maths"` (also add the spec and this plan to the first commit).

---

### Task 2: Muscles, starter exercises, warm-up rule

**Files:**
- Create: `src/core/seed.js`, `src/core/warmup.js`, `tests/seed.test.js`, `tests/warmup.test.js`

**Interfaces:**
- Produces:
  - `MUSCLES: string[]` — exactly: `'Chest','Front Delts','Side Delts','Rear Delts','Lats/Upper Back','Traps','Lower Back','Biceps','Triceps','Forearms','Abs','Quads','Hamstrings','Glutes','Calves','Adductors'`
  - `STARTER_EXERCISES: Exercise[]` — ~40 common lifts, stable slug ids (e.g. `'bench-press'`, `'pull-up'`), `archived:false`. Bodyweight: pull-up, chin-up, dip, push-up, hanging leg raise (at least).
  - `DEFAULT_SETTINGS: Settings` — values from the shared shapes.
  - `warmupAllowed(entries, index, exercisesById): boolean` — true iff no entry before `index` has the same `primaryMuscle`.

- [ ] **Step 1: Write failing tests.**
  - seed: `MUSCLES.length === 16`; every exercise's primary and secondaries are in `MUSCLES`; ids unique; `STARTER_EXERCISES.length >= 35`; `DEFAULT_SETTINGS.deloadWeightPct === 80`.
  - warmup, with bench (Chest), incline (Chest), row (Lats/Upper Back): `[bench, incline]` → `[true, false]`; `[bench, row, incline]` → `[true, true, false]`; `[row]` → `[true]`.
- [ ] **Step 2: Run** `npm test` → FAIL.
- [ ] **Step 3: Implement** both modules.
- [ ] **Step 4: Run** `npm test` → PASS.
- [ ] **Step 5: Commit** `feat: muscles, starter exercises, warm-up rule`.

---

### Task 3: Program engine

**Files:**
- Create: `src/core/program.js`, `tests/program.test.js`

**Interfaces:**
- Consumes: `uid()` (Task 1)
- Produces (all pure; return new objects, never mutate inputs):
  - `createProgram(template, now: string): Program` — deep-copies `days` (`structuredClone`), `position {cycle:1, dayIndex:0}`, `status:'active'`, `cycleOrderOverrides:{}`, `dayLog:[]`, `finishedAt:null`.
  - `cycleOrder(program, cycle): string[]` — `cycleOrderOverrides[cycle] ?? program.days.map(d => d.id)`
  - `nextUp(program): { cycle, dayIndex, day, isDeload } | null` — `null` when finished; `isDeload = isDeloadCycle(program, cycle)` (was `cycle === cycleCount` before deload became optional)
  - `advance(program, outcome: 'done'|'skipped'|'rest', now: string, sessionId?): Program` — appends to `dayLog`, moves to the next index, wraps to `cycle+1, 0`, and sets `status:'finished'`, `finishedAt: now` after the last position of the last cycle.
  - `skip(program, now): Program` — `advance(program, 'skipped', now)`
  - `swap(program, template, targetDayId, scope: 'cycle'|'program'|'template'): { program, template }` — exchanges the next-up day with `targetDayId`, which must sit later in the current cycle's order (otherwise `throw new Error('Can only swap with a later day this cycle')`).
    - `'cycle'`: write the swapped order to `cycleOrderOverrides[currentCycle]`; template returned unchanged.
    - `'program'`: swap the two days in `program.days`; if an override exists for the current cycle, swap there too; template unchanged.
    - `'template'`: as `'program'`, plus swap the same two dayIds in `template.days` (skip silently if either id isn't in the template).

- [ ] **Step 1: Write failing tests.** Fixture template `{ id:'t1', name:'UL', cycleCount:6, days:[A,B,C] }` with day ids `'A','B','C'`.
  - **Review Focus 3:** after `createProgram`, mutate `template.days[0].name = 'X'` → `program.days[0].name` unchanged.
  - new program: `nextUp` → `{cycle:1, dayIndex:0, day.id:'A', isDeload:false}`.
  - 3 × `advance(..., 'done')` → `nextUp` is `{cycle:2, dayIndex:0}`; `dayLog.length === 3`.
  - `cycleCount:6`, 18 advances → `status 'finished'`, `nextUp === null`, `finishedAt` set; at 15 advances, `nextUp.isDeload === true`.
  - `swap(p, t, 'C', 'cycle')` at the start → `cycleOrder(p,1)` is `['C','B','A']`, `nextUp.day.id === 'C'`; after 3 advances `cycleOrder(p,2)` is `['A','B','C']`; `t.days` order unchanged.
  - `swap(p, t, 'C', 'program')` → `cycleOrder(p,2)` is `['C','B','A']`; template unchanged.
  - `swap(p, t, 'C', 'template')` → template day ids `['C','B','A']`.
  - after one advance (now at B), `swap(p, t, 'A', 'cycle')` throws.
  - `skip` → `dayLog[0].outcome === 'skipped'`, `program.days` and template unchanged.
- [ ] **Step 2: Run** `npm test` → FAIL.
- [ ] **Step 3: Implement** `src/core/program.js`.
- [ ] **Step 4: Run** `npm test` → PASS.
- [ ] **Step 5: Commit** `feat: program engine with cycles, skip and swap`.

---

### Task 4: Last time and PRs

**Files:**
- Create: `src/core/history.js`, `tests/history.test.js`

**Interfaces:**
- Consumes: `isWorking`, `effectiveWeight`, `e1rm` (Task 1)
- Produces:
  - `lastTime(sessions, exerciseId, { excludeSessionId } = {}): Set[]` — working sets for that exercise from the most recent (by `date`) session that is not deload, not `inProgress`, not excluded, and has ≥1 working set of it; else `[]`.
  - `prFlags(set, exercise, priorSessions): { e1rm: boolean, weight: boolean }` — compares against working sets of the same exercise in non-deload, non-in-progress `priorSessions`. Strictly greater only. If there are no prior working sets, both `false`. Warm-up or undone set → both `false`. Deload sessions are never passed as the current set's session by callers (UI does not show PRs in deload).

- [ ] **Step 1: Write failing tests.**
  - two sessions (older 8×185, newer 8×190) → `lastTime` returns the newer sets.
  - newer session `isDeload:true` → returns the older.
  - newer session `inProgress:true` → returns the older.
  - **Review Focus 2:** session whose only sets are `done:false` is skipped.
  - warm-ups are not returned.
  - no history → `[]`.
  - `prFlags({reps:8, weight:195, done:true, isWarmup:false}, bench, [session 8×190])` → `{e1rm:true, weight:true}`; `8×190` (tie) → both false; `12×150` vs prior `8×190` → `{e1rm:false, weight:false}` (e1rm 210 < 240.67); no priors → both false.
- [ ] **Step 2: Run** → FAIL. **Step 3: Implement.** **Step 4: Run** → PASS.
- [ ] **Step 5: Commit** `feat: last time and PR detection`.

---

### Task 5: Deload targets

**Files:**
- Create: `src/core/deload.js`, `tests/deload.test.js`

**Interfaces:**
- Consumes: `roundTo`, `isWorking` (Task 1), `lastTime` (Task 4)
- Produces:
  - `deloadTargets(program, sessions, dayId, settings): Record<exerciseId, Array<{ reps: number, weight: number }>>`
    - For each exercise in the program's day `dayId`: source = working sets from the non-in-progress session with `programId === program.id`, `cycle === program.cycleCount - 1`, `dayId === dayId`. If none, source = `lastTime(sessions, exerciseId)`. If still none, omit the exercise.
    - `count = Math.max(1, Math.ceil(n * settings.deloadSetFraction - 1e-9))`; take the first `count` source sets in order.
    - each target: `reps` = source reps; `weight = roundTo(source.weight * settings.deloadWeightPct / 100, 5)`. For bodyweight exercises `weight` is the added weight, so the same formula applies (0 stays 0).

- [ ] **Step 1: Write failing tests** (program `cycleCount:6`, settings `{deloadWeightPct:80, deloadSetFraction:2/3}`):
  - prev cycle 5 has 3 × 8×185 → 2 targets `{reps:8, weight:150}`.
  - 4 sets → 3 targets; 1 set → 1 target; 6 sets → 4 targets.
  - `deloadWeightPct:70`, 185 → `130`.
  - **Review Focus 5:** day skipped in cycle 5 (no session) but an older session has 3 × 8×180 → 2 × `{8, 145}` (144 → 145).
  - **Review Focus 5:** the cycle-5 session for that `dayId` is found even when cycle 5's order was swapped (session lookup is by `dayId`, so build the fixture with a swapped override and assert the same result).
  - no history at all → exercise key absent.
  - bodyweight pull-up with added weight 0 → `{reps:10, weight:0}`.
- [ ] **Step 2: Run** → FAIL. **Step 3: Implement.** **Step 4: Run** → PASS.
- [ ] **Step 5: Commit** `feat: deload target generation`.

---

### Task 6: Progress stats and backup format

**Files:**
- Create: `src/core/stats.js`, `src/core/backup.js`, `tests/stats.test.js`, `tests/backup.test.js`

**Interfaces:**
- Consumes: `isWorking`, `effectiveWeight`, `e1rm`, `setVolume`, `sessionVolume`, `muscleVolume` (Task 1)
- Produces:
  - `exerciseSeries(sessions, exerciseId, exercisesById): Array<{ sessionId, date, isDeload, e1rm, topWeight, volume }>` — completed sessions containing ≥1 working set of the exercise, sorted by date ascending; `e1rm` = best e1RM of the session (null if none qualify); `topWeight` = max effective weight.
  - `muscleSeries(sessions, programs, exercisesById, muscle): Array<{ programId, cycle, label, isDeload, volume }>` — one point per (program, cycle) with completed sessions, ordered by program `startedAt` then cycle; `label = \`${program.name} C${cycle}\``; `isDeload = isDeloadCycle(program, cycle)` (was `cycle === program.cycleCount` before deload became optional).
  - `workoutSeries(sessions, exercisesById): Array<{ sessionId, date, isDeload, volume }>` — completed sessions by date.
  - `buildExport(data: {exercises, templates, programs, sessions, settings}, now: string): object` — `{ app:'strength-tracker', version:1, exportedAt: now, ...data }`
  - `parseImport(text: string): {exercises, templates, programs, sessions, settings}` — throws `Error` with a readable message on: invalid JSON ("This file isn't valid JSON"), `app !== 'strength-tracker'` ("This isn't a Strength Tracker backup"), `version !== 1`, any of the four arrays missing or not arrays, or `settings` not an object ("This backup is incomplete").

- [ ] **Step 1: Write failing tests.**
  - stats: two bench sessions (8×185, then 5×200 + 8×160) → `exerciseSeries` length 2, second `topWeight === 200`, second `e1rm ≈ 233.33` (5×200 beats 8×160 ≈ 202.67), second `volume === 2280`; in-progress sessions excluded; warm-up-only session excluded.
  - `muscleSeries` for 'Chest' over one program with cycles 1 and 6 (cycleCount 6) → 2 points, second `isDeload:true`, labels `'UL C1'`, `'UL C6'`.
  - backup: round trip `parseImport(JSON.stringify(buildExport(d, now)))` deep-equals `d`.
  - **Review Focus 4:** `parseImport('nope')`, `parseImport('{}')`, `parseImport('{"app":"strength-tracker","version":1}')` each throw with the messages above.
- [ ] **Step 2: Run** → FAIL. **Step 3: Implement.** **Step 4: Run** → PASS.
- [ ] **Step 5: Commit** `feat: progress series and backup format`.

---

### Task 7: Storage layer and app shell

**Files:**
- Create: `index.html`, `styles.css`, `vendor/preact-htm.js`, `vendor/chart.umd.js`, `src/data/db.js`, `src/data/store.js`, `src/ui/components.js`, `src/app.js`, `tools/serve.mjs`, `.claude/launch.json`

**Interfaces:**
- Consumes: `STARTER_EXERCISES`, `DEFAULT_SETTINGS` (Task 2), `uid` (Task 1)
- Produces:
  - `db.js`: `openDB(): Promise<IDBDatabase>` (name `'strength-tracker'`, version 1, object stores `exercises`, `templates`, `programs`, `sessions` keyed by `id`, and `settings` keyed by `'settings'`); `getAll(store)`, `put(store, obj)`, `remove(store, id)`, `getSettings()`, `saveSettings(s)`, `replaceAll(data)` (single readwrite transaction across all stores: clears, then writes), `requestPersist()` (`navigator.storage?.persist?.()`). On first open with an empty `exercises` store, seed `STARTER_EXERCISES` and `DEFAULT_SETTINGS`.
  - `store.js`: `DataProvider` component and `useData()` hook returning `{ exercises, exercisesById, templates, programs, sessions, settings, activeProgram, inProgressSession, actions }`. `actions`: `saveExercise(e)`, `saveTemplate(t)`, `deleteTemplate(id)`, `saveProgram(p)`, `saveSession(s)`, `deleteSession(id)`, `saveSettings(s)`, `replaceAll(data)`. Each writes to IndexedDB first, then updates state.
  - `components.js`: `TabBar({ tab, onTab })` with tabs exactly `Today · History · Progress · Templates · Settings`; `Sheet({ open, onClose, children })` (bottom sheet with dim backdrop); `Card`, `Button({ kind: 'primary'|'ghost' })`; `NumberInput({ value, placeholder, step, onChange })` using `inputmode="decimal"`.
  - `app.js`: renders `DataProvider` > current tab screen + `TabBar`. Screens not yet built render a placeholder heading.

- [ ] **Step 1: Vendor libraries.** Ask the owner before downloading. Then download `https://unpkg.com/htm@3/preact/standalone.module.js` → `vendor/preact-htm.js` and `https://cdn.jsdelivr.net/npm/chart.js@4/dist/chart.umd.js` → `vendor/chart.umd.js`. Record the exact resolved versions in a comment at the top of each file.
- [ ] **Step 2: Implement** `db.js`, `store.js`, `components.js`, `app.js`, `index.html` (viewport `width=device-width, initial-scale=1, viewport-fit=cover`; `<script src="vendor/chart.umd.js">`; `<script type="module" src="src/app.js">`), `styles.css` (dark theme from the mockup `screens-v3.html`; min tap target 44px; safe-area padding for the tab bar).
- [ ] **Step 3: Implement** `tools/serve.mjs` (static files from repo root on port 8080, correct MIME for `.js`, `.css`, `.json`, `.webmanifest`, `.png`, `.svg`) and `.claude/launch.json` entry `{ "name": "app", "runtimeExecutable": "node", "runtimeArgs": ["tools/serve.mjs"], "port": 8080 }`.
- [ ] **Step 4: Verify in the browser pane** (preview `app`, mobile viewport): tab bar shows the five tabs and switches screens; DevTools → IndexedDB `strength-tracker` has 5 stores and the starter exercises; reload keeps data; no console errors. `npm test` still passes.
- [ ] **Step 5: Commit** `feat: storage layer and app shell`.

---

### Task 8: Exercises and Templates screens

**Files:**
- Create: `src/ui/exercises.js`, `src/ui/templates.js`
- Modify: `src/app.js` (route Templates tab)

**Interfaces:**
- Consumes: `useData()` (Task 7), `MUSCLES` (Task 2), `uid` (Task 1)
- Produces:
  - `ExercisePicker({ onPick, onClose })` — searchable sheet of non-archived exercises, with "New exercise" at the top. Reused by the Workout screen (Task 10).
  - `ExerciseEditor({ exercise?, onDone })` — name, primary muscle (single select from `MUSCLES`), secondary muscles (multi-select, primary excluded), bodyweight toggle, archive button.
  - `TemplatesScreen()` — list of templates + "New template"; link to the exercise library.
  - Template editor: name; cycle count stepper limited to 6–12; ordered days (add training day, add rest day, rename, delete, move up/down); per training day, exercises in order (add via `ExercisePicker`, remove, move up/down, `defaultSets` stepper 1–10, default 3); "Start program" button (disabled while another program is active, with the message "Finish or end your current program first").

- [ ] **Step 1: Implement** the components above.
- [ ] **Step 2: Verify in the browser pane:** create template "Upper/Lower" with cycle count 8 and days Upper, Lower, Rest, Upper 2, Lower 2, Rest; the cycle count can't go below 6 or above 12; add Bench Press to Upper with 3 default sets; create a custom exercise "Landmine Press" (Front Delts primary, Triceps secondary) and add it; reload → everything persists; archive an exercise → it disappears from the picker.
- [ ] **Step 3: Commit** `feat: exercise library and template editor`.

---

### Task 9: Today screen

**Files:**
- Create: `src/ui/today.js`
- Modify: `src/ui/templates.js` (Start program → `createProgram` + `saveProgram`), `src/app.js`

**Interfaces:**
- Consumes: `createProgram`, `nextUp`, `advance`, `skip`, `swap`, `cycleOrder` (Task 3); `useData()`, `Sheet` (Task 7)
- Produces: `TodayScreen({ onStartWorkout(sessionId) })`

Layout top to bottom (spec §13, owner decision):
1. **Backup reminder card**: shown when at least one session exists and `settings.lastBackupAt` is null or more than 14 days ago. Text "Last backup N days ago" / "No backup yet", plus an "Export now" link to Settings.
2. **Cycle card**: "Cycle X of N" (append "· Deload" on the final cycle), one segment per day in `cycleOrder(program, cycle)`: done/skipped/rest filled, next-up highlighted; day names underneath.
3. **Next-up card** at the bottom:
   - Training day: day name, exercise count; "Start workout" creates a Session (`inProgress:true`, `isDeload` from `nextUp`, one entry per day exercise with blank set rows) and navigates to Workout. If `inProgressSession` exists, the button reads "Resume workout" instead.
   - Rest day: "Rest day" + "Done" → `advance(program, 'rest')`.
   - "Skip" → `skip` with no prompt.
   - "Swap" → sheet listing the later days this cycle; picking one opens the scope sheet: title "Swap {current} with {target}?", options "This cycle only" / "Rest of this program" / "Update template too" (subtitles as in the mockup), Cancel. Calls `swap` and saves the program (and template for that scope).
- No active program: "No program running" + a list of templates with "Start".
- Program finished: "Program complete" + "Repeat this template" / "Start a different template" / "Edit template".

- [ ] **Step 1: Implement** the screen.
- [ ] **Step 2: Verify in the browser pane** with the Task 8 template: Start → Today shows "Cycle 1 of 8", Upper next; Skip → Lower next, segment 1 shows skipped; Swap Lower ↔ Upper 2 "This cycle only" → Upper 2 next, and after reaching cycle 2 the order is normal again; repeat with "Update template too" → the template editor shows the new order; rest day Done advances. Temporarily set the cycle count to 6 on a 2-day template and click through to the end → "Program complete" options appear.
- [ ] **Step 3: Commit** `feat: today screen with skip, swap and program flow`.

---

### Task 10: Workout logging screen

**Files:**
- Create: `src/ui/workout.js`
- Modify: `src/app.js`

**Interfaces:**
- Consumes: `lastTime`, `prFlags` (Task 4); `deloadTargets` (Task 5); `warmupAllowed` (Task 2); `setVolume`, `sessionVolume` (Task 1); `advance` (Task 3); `ExercisePicker` (Task 8); `useData()`, `NumberInput` (Task 7)
- Produces: `WorkoutScreen({ sessionId, onFinish })` and `SessionEditor({ session, mode: 'live'|'edit' })` (History in Task 11 reuses it with `mode:'edit'`).

Behaviour (spec §10–13, layout B from the mockup):
- Header: "{Day} · Cycle X of N" (+ "Deload" badge), running workout volume (`sessionVolume`).
- One card per entry: exercise name + primary muscle. Rows: Set label ("W" for warm-ups, else 1..n), reps box, lb box, ✓ button.
- **Placeholders:** normal cycles → `lastTime(...)` reps and weight by working-set index; deload → `deloadTargets(...)` by index. Shown as grey placeholder text in empty boxes. ✓ on a row copies any empty box from its placeholder, then sets `done:true`. A row with no value and no placeholder can't be ✓'d.
- Initial rows on session create: working-row count = `max(lastTime length, deload target count, defaultSets)`, using the deload target count alone during deload.
- "+ Set" appends a working row. "+ Warm-up" only when `warmupAllowed(entries, index, ...)`, and it inserts the warm-up after any existing warm-ups and before working rows. Long-press or swipe to delete a row (builder's choice of gesture; it must also work with a visible delete button in `mode:'edit'`).
- Bodyweight exercises: lb box is "added lb"; `bodyweightAtTime = settings.bodyweight ?? undefined` is stored on ✓; if `settings.bodyweight` is null, show "Set your bodyweight in Settings" on that card (**Review Focus 1**).
- RPE box per row only when `settings.rpeEnabled`.
- PR badge on a ✓'d working row when either `prFlags` flag is true; never in deload sessions.
- "+ Exercise" (this session only) via `ExercisePicker`; remove exercise from the session via the card's menu.
- **Autosave:** every change calls `saveSession` (`inProgress:true`).
- "Finish": sets `inProgress:false`, `date = now`, then `advance(program, 'done', now, session.id)` and save. In `mode:'edit'` there is no Finish; changes save directly.

- [ ] **Step 1: Implement** the screen.
- [ ] **Step 2: Verify in the browser pane:** log Upper (Bench 2 warm-ups + 3 sets, Incline 3 sets); Incline has no "+ Warm-up"; workout volume excludes warm-ups (check by hand: 3 × 8 × 185 = 4440 for bench). Reload mid-workout → Today shows "Resume workout" and the sets are intact. Next cycle's Upper shows grey 8 / 185 placeholders; ✓ without typing logs 8 × 185; typing 190 shows a PR badge. Rows left un-✓'d don't affect volume (**Review Focus 2**). A pull-up with no bodyweight set shows the bodyweight message, and volume stays a number.
- [ ] **Step 3: Verify the deload** by making a 6-cycle, 1-day template and clicking through to cycle 6: placeholders show ⌈n × 2/3⌉ rows at 80% rounded to 5, the "Deload" badge is shown, and no PR badges appear.
- [ ] **Step 4: Commit** `feat: workout logging with placeholders, warm-ups, PRs, autosave`.

---

### Task 11: History screen

**Files:**
- Create: `src/ui/history.js`
- Modify: `src/app.js`

**Interfaces:**
- Consumes: `useData()` (Task 7), `SessionEditor` (Task 10), `sessionVolume` (Task 1)
- Produces: `HistoryScreen()`

- Completed sessions grouped by program (newest first), then by cycle; each row shows date, day name, volume, and a "Deload" badge if applicable.
- Tap a row → `SessionEditor` with `mode:'edit'`: edit or delete sets; "Delete workout" with a confirm (removes the session and clears the matching `dayLog.sessionId`, leaving the position as done).
- Archived exercises still show by name (**Review Focus 3**).

- [ ] **Step 1: Implement.**
- [ ] **Step 2: Verify in the browser pane:** sessions from Task 10 appear grouped correctly; editing a weight updates the volume shown and the next "last time" placeholder; archiving Bench still shows "Bench Press" in history.
- [ ] **Step 3: Commit** `feat: history with session editing`.

---

### Task 12: Progress screen

**Files:**
- Create: `src/ui/progress.js`
- Modify: `src/app.js`

**Interfaces:**
- Consumes: `exerciseSeries`, `muscleSeries`, `workoutSeries` (Task 6); global `Chart` (Task 7); `MUSCLES` (Task 2)
- Produces: `ProgressScreen()`

- Segmented control: **Exercise · Muscle · Workout**.
- Exercise: exercise picker (only exercises with history); headline = latest e1RM with a PR badge if it's the best ever; line chart with a sub-toggle **Est. 1RM · Top weight · Volume**.
- Muscle: muscle select from `MUSCLES`; bar chart of `muscleSeries` volume, x labels = `label`.
- Workout: line chart of `workoutSeries` volume per session.
- All charts: deload points drawn hollow/dashed in a distinct color; the all-time best point in gold (Exercise view). Empty state: "Log a few workouts to see progress".
- Destroy Chart instances on unmount and on data change.

- [ ] **Step 1: Implement.**
- [ ] **Step 2: Verify in the browser pane** with the Task 10 data: all three views render; deload points look distinct; switching tabs repeatedly produces no "Canvas is already in use" errors in the console.
- [ ] **Step 3: Commit** `feat: progress charts`.

---

### Task 13: Settings, export and import

**Files:**
- Create: `src/ui/settings.js`
- Modify: `src/app.js`

**Interfaces:**
- Consumes: `buildExport`, `parseImport` (Task 6); `useData()` incl. `replaceAll`, `saveSettings` (Task 7)
- Produces: `SettingsScreen()`

- Fields: Bodyweight (lb), Deload weight % (50–95), Deload set fraction (choices ½, ⅔, ¾; stored as a number), RPE toggle.
- **Export:** builds the JSON, filename `strength-tracker-YYYY-MM-DD.json`. Use `navigator.share({ files: [new File(...)] })` when `navigator.canShare?.({files})`; otherwise trigger an `<a download>`. On success set `lastBackupAt = now`. Show "Last backup: {date}".
- **Import:** file input (`accept="application/json,.json"`) → `parseImport`; on error show the message and change nothing (**Review Focus 4**); on success confirm "This replaces all current data" → `replaceAll`.

- [ ] **Step 1: Implement.**
- [ ] **Step 2: Verify in the browser pane:** export downloads a file; the backup reminder on Today disappears; importing that file restores identical data; importing a random `.json` shows "This isn't a Strength Tracker backup" and the data is unchanged; changing Deload weight % to 70 changes the deload placeholders.
- [ ] **Step 3: Commit** `feat: settings with export and import`.

---

### Task 14: Installable and offline

**Files:**
- Create: `manifest.webmanifest`, `sw.js`, `icons/*`, `tools/make-icons.ps1`
- Modify: `index.html`, `src/app.js` (register the SW, call `requestPersist()` on start)

**Interfaces:**
- Consumes: `requestPersist()` (Task 7)

- `manifest.webmanifest`: `name: "Strength Tracker"`, `short_name: "Lifts"`, `display: "standalone"`, `start_url: "./"`, `scope: "./"`, `background_color` and `theme_color` matching `styles.css`, icons 192/512. Use relative paths everywhere, because GitHub Pages serves from `/<repo>/`.
- `index.html`: `<link rel="manifest">`, `<link rel="apple-touch-icon" href="icons/apple-touch-icon.png">` (180×180), `<meta name="apple-mobile-web-app-capable" content="yes">`, `<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">`, `<meta name="theme-color">`.
- `sw.js`: `const CACHE = 'st-v1'`; precache every app file (explicit list); cache-first for same-origin GETs; on `activate`, delete old caches. Comment at the top: "Bump CACHE on every deploy."
- `tools/make-icons.ps1`: draws a simple barbell glyph on the theme background with System.Drawing and writes the three PNGs.

- [ ] **Step 1: Implement.**
- [ ] **Step 2: Verify in the browser pane:** Application → Manifest shows no errors and the SW is activated; turn the network to offline and reload → the app loads and data is intact.
- [ ] **Step 3: Commit** `feat: PWA manifest, icons, offline service worker`.

---

### Task 15: Publish to GitHub Pages

**Files:**
- Create: `README.md` (install steps for iPhone, how to deploy an update, reminder to bump `CACHE`)

- [ ] **Step 1: Ask the owner** for the repo name and whether it may be public (GitHub Pages on free accounts requires a public repo). Do not create or push anything without that go-ahead.
- [ ] **Step 2:** `gh repo create <name> --public --source . --push`, then enable Pages from `main` / root: `gh api -X POST repos/{owner}/<name>/pages -f "source[branch]=main" -f "source[path]=/"`.
- [ ] **Step 3: Verify:** `gh api repos/{owner}/<name>/pages` reports `"status": "built"`; the site URL loads in the browser pane with no console errors and the manifest is found.
- [ ] **Step 4:** The owner opens the URL in iPhone Safari → Share → Add to Home Screen, then logs a test set offline (airplane mode).
- [ ] **Step 5: Commit** README `docs: install and deploy notes` and push.
