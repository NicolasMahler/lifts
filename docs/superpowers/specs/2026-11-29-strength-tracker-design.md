# Strength Tracker — Design

Date: 2026-11-29
Status: Reviewed (builder check done) — awaiting owner approval

Items marked **(call)** are decisions made during design that the owner has not explicitly confirmed. Everything else was decided by the owner.

---

## 1. Intent

A personal strength-training log for the owner's iPhone. Single user, never distributed. The point is to log sets quickly during a workout, always see what to beat from last time, and see progress over time — per exercise, per muscle, and per workout — via graphs.

## 2. Goals

- Log sets (reps × weight) fast, one-handed, mid-workout.
- Run routines as repeating **cycles** of days (not tied to the calendar), with rest days as positions in the cycle.
- Show last time's reps and weight for every exercise while logging.
- Compute set, workout and body-part volume.
- Progress graphs and PR flags.
- Auto-generate a lighter final (deload) cycle.
- Never lose data: export/import backup.

## 3. Non-goals (for now)

- Other users, accounts, cloud sync.
- Rest timer.
- Per-cycle planning (target sets/reps/weights that change cycle to cycle). Possibly later.
- Calendar or day-of-week scheduling.
- kg units.
- Native App Store build.

## 4. Anti-goals (failure even if it "works")

- Losing logged history.
- Logging that is slow or fiddly mid-set (small tap targets, many screens per set).
- Wrong volume numbers (e.g., counting warm-ups, double-counting muscles).

## 5. Constraints

- **Platform:** installable web app (PWA) used on iPhone via Safari → Add to Home Screen. Must work fully offline after first load.
- **No build step:** plain HTML/CSS/JS ES modules. Libraries (Preact + htm for UI, Chart.js for graphs) are vendored as files in the repo, not loaded from a CDN.
- **Hosting:** GitHub Pages (https, free).
- **Storage:** on-device IndexedDB. Call `navigator.storage.persist()` on startup. iOS can evict web storage, so backup export is mandatory, not optional.
- **Units:** lb only.

## 6. Approaches considered

| Approach | Trade-off | Decision |
|---|---|---|
| 1. Plain files, no build (Preact+htm, Chart.js, IndexedDB) | Zero tooling on Windows, easy to maintain for years; can get messy if it grows a lot | **Chosen** |
| 2. Vite + React | Best tooling for growth; needs Node and a build each deploy | Rejected — overhead not worth it for a one-person app of this scope. Migration path if planning features grow it. |
| 3. Ionic/Capacitor | Most native look; heaviest; a real App Store build still needs a Mac | Rejected |

Hosting: GitHub Pages chosen over Netlify by owner.

---

## 7. Concepts and vocabulary

- **Exercise** — a lift in the library, tagged with one primary muscle and zero or more secondary muscles.
- **Template** — the saved routine design: a name, a cycle count (6–12), and an ordered list of days.
- **Day** — an entry in a template's day list. Either a **training day** (name + ordered exercises) or a **rest day**.
- **Cycle** — one full pass through the template's day list. A 6-day list (Upper, Lower, Rest, Upper 2, Lower 2, Rest) run for 8 cycles = 48 positions.
- **Program** — one run of a template. Starting a program copies the template's days into the program, so one-off changes to the program don't touch the template.
- **Session** — one logged training day within a program.
- **Deload cycle** — the final cycle of a program, generated lighter from the previous cycle. **(call)** It is part of the cycle count: an 8-cycle program = 7 normal cycles + 1 deload. **(2026-11-30, owner)** Optional per template ("Deload" checkbox, on by default); with it off, all cycles are normal. Stored as `deload` on the template and copied to the program; a missing field means on.

## 8. Data model

```
Exercise   { id, name, primaryMuscle, secondaryMuscles[], isBodyweight, archived }
Template   { id, name, cycleCount (6..12), deload (bool, default true; missing = true), days: Day[] }
Day        { id, name, isRest, exercises: [{ exerciseId, defaultSets }] }
Program    { id, templateId, name, cycleCount, deload (copied from template), days: Day[] (copy), status: active|finished,
             startedAt, finishedAt, position: { cycle, dayIndex },
             cycleOrderOverrides: { [cycle]: dayId[] },   // from "This cycle only" swaps
             dayLog: [{ cycle, dayIndex, dayId, outcome: done|skipped|rest, sessionId? }] }
Session    { id, programId, cycle, dayId, date, isDeload, inProgress,
             entries: [{ exerciseId, sets: Set[] }] }
Set        { reps, weight, isWarmup, done, rpe?, bodyweightAtTime? }   // done = row was ✓'d; only done sets count anywhere
Settings   { bodyweight, deloadWeightPct (80), deloadSetFraction (2/3), rpeEnabled (false),
             lastBackupAt }
```

- **(call)** `defaultSets` per exercise in a template: how many set rows the logging screen opens with the first time. After that, the default is however many sets were logged last time. The owner described the builder as "a simple list of days and exercises"; this adds one number per exercise.
- **(call)** Only one active program at a time.
- **(call)** `bodyweightAtTime` is stored on each bodyweight-exercise set so that changing bodyweight in settings later does not rewrite past volume.

### Muscle list (call)

Chest, Front Delts, Side Delts, Rear Delts, Lats/Upper Back, Traps, Lower Back, Biceps, Triceps, Forearms, Abs, Quads, Hamstrings, Glutes, Calves, Adductors.

## 9. Calculations

- **Effective weight** = `weight`, or for bodyweight exercises `bodyweightAtTime + weight` (weight = added load, 0 if none).
- **Set volume** = reps × effective weight. Warm-up sets = 0.
- **Workout volume** = sum of set volumes in the session.
- **Body-part volume** = for every working set, primary muscle gets 100% of set volume, each secondary muscle gets 50%. Summed over the chosen period (session or cycle).
- **Estimated 1RM (call)** = Epley: `effective weight × (1 + reps/30)`, only for sets of 1–12 reps; reps=1 → the weight itself.
- **PRs (call)** — flagged on a working set when it beats all previous non-deload sets of that exercise in either (a) estimated 1RM or (b) heaviest weight. Shown as a badge during logging and in history.

## 10. Warm-up rule

A set may be marked as a warm-up only on the **first exercise in a session whose primary muscle has not already been the primary muscle of an earlier exercise in that session**. Example: Bench (chest) then Incline Press (chest) → only Bench may have warm-up sets. Warm-up sets are the leading sets of that exercise. Warm-ups never count toward volume, PRs, or "last time".

## 11. Program flow

- **Today screen** shows "Next up": cycle X of N, day name. Positions advance in order regardless of the calendar.
- **Training day** → Start workout → logging screen → Finish. Marks the position done and advances.
- **Rest day (call)** → shows "Rest day" with a "Done" button that advances. No data recorded beyond the day log.
- **Skip** → marks the position skipped and advances. Always a one-time action: no prompt, never changes the program's day list or the template (owner decision).
- **Swap** → swap the next-up day with another upcoming day in the current cycle.
- **Swap scope prompt** — swap asks one of three (owner decision):
  - **"This cycle only"** → the swapped order applies to the current cycle; the next cycle returns to the program's normal order. Stored as a per-cycle order override (`Program.cycleOrderOverrides[cycle]`).
  - **"Rest of this program"** → the program's copied `days` order changes for the current and all remaining cycles; the template is untouched.
  - **"Update template too"** → as "Rest of this program", plus the template's day order changes.
  - Template changes affect future programs. **(call)** "Update template too" also applies the change to the current program.
- **(call) In-progress autosave:** each set is saved as entered. If the app is closed mid-workout, reopening resumes that session.
- **(call) Ad-hoc changes during a session:** you can add an extra exercise or remove one for that session only, without prompts.
- **(call) Editing history:** past sessions can be opened, and sets edited or deleted.
- **End of program:** after the last position, prompt: Repeat this template / Start a different template / Edit template. The finished program stays in history.

## 12. "Last time" and deload

- **Last time** for an exercise = its working sets in the most recent **non-deload** session containing that exercise (any program, any day). Shown beside each set row as reps × weight. When you repeat a program, cycle 1 compares against your last full cycle, not the deload.
- **Deload generation (final cycle):** for each exercise on each training day, using that same day (matched by `dayId`, not position, since order can differ between cycles) from the previous cycle:
  - sets = ceil(previous working sets × 2/3), minimum 1
  - weight per set = previous set weight × 80%, rounded to the nearest 5 lb (for bodyweight exercises, only the *added* weight is reduced; if none, only sets are reduced)
  - reps = same as previous
  - These pre-fill the logging screen as targets. The owner can override.
  - **Fallback (call):** if that day was skipped in the previous cycle, use the exercise's "last time" data; if none exists, no pre-fill.
- Deload sessions are labelled, excluded from PRs and from "last time", and still shown on graphs with a distinct marker.
- The deload percentage (80) and set fraction (2/3) can be changed in Settings.

## 13. Screens

Bottom tab bar: **Today · History · Progress · Templates · Settings**.

- **Today** — cards top to bottom (owner decision): backup reminder (when shown) → this cycle's progress strip (cycle X of N, days with next-up highlighted) → next-up card with Start workout, Skip, Swap at the bottom, near the thumb.
- **Workout (logging)** — one card per exercise: set rows (reps, weight, warm-up toggle where allowed, optional RPE), add/remove set, running workout volume. **Last time is shown as grey placeholder values inside empty reps/weight boxes** (owner chose this in mockups): tapping ✓ logs the placeholder values as-is; typing overrides them. During deload, the placeholders are the deload targets instead. Warm-up rows are marked "W". PR badge appears on the set when it's logged. Mockup: `.superpowers/brainstorm/*/content/screens-v3.html` (option B). Large tap targets, number keypad inputs. **(call)** Weight input accepts 2.5 lb steps.
- **History** — sessions grouped by program and cycle; tap to view/edit.
- **Progress** — graphs:
  - Per exercise: estimated 1RM and heaviest working weight per session; exercise volume per session.
  - Per muscle: body-part volume per cycle.
  - Per workout: workout volume per session.
  - Deload points visually marked; PRs highlighted.
- **Templates** — list, create, edit (name, cycle count 6–12, days in order, rest-day toggle, exercises per day with default sets, reorder).
- **Exercises** (reached from Templates and from the workout's add-exercise picker) — starter library of common lifts with muscle tags; add, edit tags, archive.
- **Settings** — bodyweight, deload %, deload set fraction, RPE toggle, Export, Import, last-backup date.

## 14. Backup

- **Export** → single JSON file of all data, through the iOS share sheet (Web Share API with file), falling back to a download.
- **Import** → choose a JSON file; confirm "This replaces all current data"; validate before replacing.
- **(call)** Today screen shows a gentle reminder if the last export was more than 14 days ago.

## 15. Offline / install

- Service worker caches the app shell and vendored libraries; app works with no connection.
- Web app manifest with name, icons, standalone display, so Add to Home Screen behaves like an app.
- Updating: push to GitHub Pages; service worker picks up the new version on next launch.

## 16. Left to the builder

- Visual design and styling (keep it dark-friendly, readable at arm's length).
- File/module structure.
- Exact starter exercise list (~40 common barbell, dumbbell, cable, machine and bodyweight lifts) and their muscle tags.
- Chart styling and time-range controls.
- Testing approach.
