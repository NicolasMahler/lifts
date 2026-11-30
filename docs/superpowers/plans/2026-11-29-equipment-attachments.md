# Equipment, Attachments and Copy Exercise Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Exercises get an equipment type and, for cable exercises, an attachment. Attachment variants are separate exercises, created fast with a copy button.

**Architecture:** A new pure module `src/core/equipment.js` owns the vocabularies, display names, normalisation of old records, the duplicate rule and copying. It is unit-tested. Starter data gains equipment values, and a tested backfill fills them into exercises already seeded on the phone without overwriting the owner's edits. The UI reads names through `displayName()` everywhere and adds equipment/attachment fields plus a copy icon.

**Tech Stack:** Same as the app: plain ES modules, Preact+htm, IndexedDB, `node --test`.

**Spec:** `docs/superpowers/specs/2026-11-29-equipment-attachments-design.md` (builds on `docs/superpowers/specs/2026-11-29-strength-tracker-design.md`)

## Global Constraints

- Equipment values, exactly: `Barbell`, `Dumbbell`, `Machine`, `Cable`, `Bodyweight`, `Other`.
- Attachment values, exactly: `Rope`, `Straight bar`, `Curved (EZ) bar`, `V-handle`, `Single handle`, `Lat bar`, `None`. They are stored only when equipment is `Cable`; otherwise `attachment` is `null`.
- Display name: `${name} · ${attachment}` when the attachment is set and not `None`; otherwise `name`.
- `isBodyweight === (equipment === 'Bodyweight')` for every exercise saved through the editor.
- Exercise ids never change. History, templates and backups stay valid.
- No build step, no npm dependencies. Bump `CACHE` in `sw.js` (`st-v1` → `st-v2`) and keep the precache test green.

## Review Focus

1. **Exercises from before this change (owner's custom ones, old backups), which have no `equipment`** → they display and edit normally: read as `Bodyweight` if `isBodyweight`, else `Other`. Test in Task 1 (`normalizeExercise`).
2. **Owner already edited a starter exercise on the phone** → the backfill only fills missing fields and never overwrites. Test in Task 2 (`backfillStarters`).
3. **A copy saved without changing anything** → blocked as "Already exists", so history isn't split by accident. Test in Task 1 (`isDuplicate`).
4. **Switching equipment from Cable to something else in the editor** → attachment cleared to `null`, so the name loses the suffix. Test in Task 1 (`normalizeExercise`).
5. **The duplicate check against archived exercises** → archived ones don't block (the owner may re-create one). Test in Task 1.

---

### Task 1: Equipment core

**Files:**
- Create: `src/core/equipment.js`, `tests/equipment.test.js`

**Interfaces:**
- Consumes: `uid()` from `src/core/ids.js`
- Produces:
  - `EQUIPMENT: string[]`, `ATTACHMENTS: string[]` (values from Global Constraints, in that order)
  - `normalizeExercise(ex): Exercise` — returns a copy with `equipment` (default from `isBodyweight`), `attachment` (`null` unless equipment is `Cable`; a missing Cable attachment becomes `'None'`), and `isBodyweight = equipment === 'Bodyweight'`
  - `displayName(ex): string`
  - `isDuplicate(candidate, exercises): boolean` — true if another exercise (different `id`), not archived, has the same trimmed lowercase `name`, the same `equipment` and the same `attachment`
  - `copyExercise(ex): Exercise` — a normalised copy with a new `id` and `archived: false`

- [ ] **Step 1: Write failing tests** in `tests/equipment.test.js`:
  - `displayName({ name:'Triceps Pushdown', equipment:'Cable', attachment:'Rope' }) === 'Triceps Pushdown · Rope'`; attachment `'None'` → `'Triceps Pushdown'`; attachment `null` → plain name.
  - `normalizeExercise({ id:'x', name:'Pull-Up', isBodyweight:true })` has `equipment:'Bodyweight'`, `attachment:null`, `isBodyweight:true`.
  - `normalizeExercise({ id:'x', name:'Landmine Press', isBodyweight:false })` has `equipment:'Other'`.
  - **Focus 4:** `normalizeExercise({ ..., equipment:'Barbell', attachment:'Rope' })` has `attachment:null`.
  - `normalizeExercise({ ..., equipment:'Cable' })` has `attachment:'None'`.
  - `normalizeExercise({ ..., equipment:'Bodyweight', isBodyweight:false }).isBodyweight === true`.
  - **Focus 3:** `isDuplicate(copyExercise(rope), [rope])` is `true` where `rope` is a Cable/Rope pushdown; changing the copy's attachment to `'Straight bar'` makes it `false`; name differing only in case or whitespace still `true`.
  - **Focus 5:** same match against an archived exercise → `false`.
  - `isDuplicate(rope, [rope])` → `false` (same id is not a duplicate of itself).
  - `copyExercise(rope).id !== rope.id`, and its name, muscles, equipment and attachment are equal; `archived === false`.
- [ ] **Step 2: Run** `npm test` → FAIL (module not found).
- [ ] **Step 3: Implement** `src/core/equipment.js`.
- [ ] **Step 4: Run** `npm test` → PASS.
- [ ] **Step 5: Commit** `feat: equipment and attachment core`.

---

### Task 2: Starter equipment and backfill on the phone

**Files:**
- Modify: `src/core/seed.js` (each starter gets `equipment`, plus `attachment` for Cable), `src/data/store.js` (run the backfill after load), `tests/seed.test.js`

**Interfaces:**
- Consumes: `EQUIPMENT`, `ATTACHMENTS`, `normalizeExercise` (Task 1)
- Produces:
  - `backfillStarters(existing: Exercise[], starters: Exercise[]): Exercise[]` in `src/core/seed.js` — returns only the existing exercises that need saving. For each existing exercise whose id matches a starter and which has no `equipment` field, it returns it with the starter's `equipment` and `attachment` added. Every other field stays as is.

Starter values: `Barbell` for bench, incline bench, overhead press, barbell row, deadlift, barbell curl, skull crusher, close-grip bench, back squat, front squat, Romanian deadlift, hip thrust, shrug. `Dumbbell` for the dumbbell press variants, lateral raise, rear delt fly, dumbbell row, dumbbell curl, hammer curl, Bulgarian split squat. `Machine` for machine chest press, chest-supported row, leg press, leg extension, lying and seated leg curl, adductor machine, standing and seated calf raise, back extension. `Bodyweight` for push-up, dip, pull-up, chin-up, hanging leg raise. `Cable` with attachments: Triceps Pushdown → `Straight bar`, Overhead Triceps Extension → `Rope`, Face Pull → `Rope`, Cable Crunch → `Rope`, Seated Cable Row → `V-handle`, Lat Pulldown → `Lat bar`, Cable Fly → `Single handle`, Cable Lateral Raise → `Single handle`.

- [ ] **Step 1: Write failing tests** in `tests/seed.test.js`:
  - every starter has `equipment` in `EQUIPMENT`; `attachment` is in `ATTACHMENTS` when equipment is `Cable`, else `null`; `isBodyweight === (equipment === 'Bodyweight')`.
  - `STARTER_EXERCISES.find(e => e.id === 'face-pull')` has `equipment:'Cable'`, `attachment:'Rope'`.
  - **Focus 2:** given an existing `face-pull` the owner renamed to `'Face Pull (high)'` with no `equipment`, `backfillStarters` returns one record with name `'Face Pull (high)'`, `equipment:'Cable'`, `attachment:'Rope'`.
  - An existing starter that already has `equipment` → not returned. A custom exercise id → not returned.
- [ ] **Step 2: Run** `npm test` → FAIL.
- [ ] **Step 3: Implement** the starter fields and `backfillStarters`. In `store.js`, after `loadAll()`, save each returned record with `db.put('exercises', …)` and merge it into state.
- [ ] **Step 4: Run** `npm test` → PASS.
- [ ] **Step 5: Commit** `feat: starter equipment and backfill`.

---

### Task 3: Editor, copy icon and display names in the UI

**Files:**
- Modify: `src/ui/exercises.js`, `src/ui/templates.js:33`, `src/ui/workout.js:70,134`, `src/ui/history.js:38`, `src/ui/progress.js:67,88`, `sw.js` (`CACHE = 'st-v2'`, add `src/core/equipment.js` to `FILES`), `styles.css` (copy icon button)

**Interfaces:**
- Consumes: `EQUIPMENT`, `ATTACHMENTS`, `normalizeExercise`, `displayName`, `isDuplicate`, `copyExercise` (Task 1)
- Produces: `ExerciseEditor({ exercise, isCopy, onDone })`. When `isCopy` is true, the title reads "Copy exercise" and Save creates the passed (already copied) record.

Behaviour:
- Editor: the draft starts as `normalizeExercise(exercise)`, so old records open with sensible values. An Equipment select (`EQUIPMENT`). An Attachment select (`ATTACHMENTS`) shows only for `Cable`. The old "Bodyweight exercise" checkbox is removed: Bodyweight is now an equipment choice. Save passes the draft through `normalizeExercise`. Save is disabled while `isDuplicate(draft, exercises)` is true, with the note "Already exists".
- Picker (`ExercisePicker`) rows: the display name in bold, then a muted "muscle · equipment" line, then a copy button (`⧉`, `aria-label="Copy exercise"`) at the right. The copy button opens the editor with `copyExercise(e)` and `isCopy`. On save, the new exercise goes to `onPick` (so it is added to the day or workout). Search matches name, primary muscle, equipment and attachment. The list is sorted by `displayName`.
- Library: the same copy button on each row. Saving a copy just closes the sheet.
- Every other place that shows an exercise name uses `displayName(ex)`.

- [ ] **Step 1: Implement** the above.
- [ ] **Step 2: Run** `npm test` → PASS. The precache test confirms `src/core/equipment.js` is listed in `FILES`.
- [ ] **Step 3: Verify in the browser pane** (`node tools/serve.mjs`, then http://localhost:8080 at the 375×812 mobile size):
  - The starter "Face Pull" shows as "Face Pull · Rope".
  - In a template day: Add exercise → copy "Triceps Pushdown · Straight bar". The editor opens with the title "Copy exercise" and Save disabled ("Already exists"). Change the attachment to Rope → Save is enabled → the "Triceps Pushdown · Rope" row is added to the day.
  - Changing equipment from Cable to Machine hides Attachment, and the name loses its suffix.
  - Choosing Bodyweight → a workout card shows the bodyweight hint.
  - The custom Landmine Press shows equipment "Other".
  - Reload → everything persists. No console errors.
- [ ] **Step 4: Commit** `feat: equipment editor, copy exercise, attachment names`.
