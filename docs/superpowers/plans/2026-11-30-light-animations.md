# Light animations — plan (2026-11-30)

Owner asked: where would some light animations make the app feel smoother? This plan lists the places, ranked by how often they're felt, and the rules every animation follows. Nothing is built yet; the owner picks which phases to do.

## What already moves
- Dropdown cards fade/slide in (`.dd-card`, 140ms).
- Template day carousel slides between days and its height eases (`.day-rail`, `.day-track`).
- Reorder days sheet: rows make room and the dropped row glides into place.
- Progress charts: `animation: false` on purpose (instant). Keep it.

Everything else appears and disappears instantly — most noticeably the bottom sheets.

## Rules (apply to every phase)
1. **Short:** 120–220ms. Nothing should ever feel like waiting.
2. **Never block a tap:** controls work immediately; animation is decoration on top.
3. **Cheap to draw:** animate only `opacity` and `transform` (smooth on iPhone, no layout jank).
4. **One easing family:** `--ease-out: cubic-bezier(.2, .8, .2, 1)` for things arriving, plain `ease-in` for things leaving.
5. **Reduced motion:** if iOS "Reduce Motion" is on, everything is instant (`@media (prefers-reduced-motion: reduce)` turns durations to ~0).
6. **No motion on app launch:** the first screen just appears.
7. **Mid-workout is sacred:** anything in the workout screen must be ≤150ms and never move rows you might be about to tap.

## Candidates, ranked

| # | Where | What it would do | Why it matters | Effort |
|---|---|---|---|---|
| 1 | **Press feedback** on buttons, ✓ boxes, tab bar | Brief dim/scale to 97% while pressed | iPhone has no hover; right now a tap gives no feedback until something changes | Tiny (CSS `:active`) |
| 2 | **Bottom sheets** (Add exercise, Swap, Reorder, edit exercise, Skip… — 10 places) | Slide up from the bottom while the dim fades in (~200ms); slide down + fade out on close (~160ms) | The most visible "pop" in the app today | Small: `Sheet` needs to stay mounted while it closes |
| 3 | **Ticking a set ✓** | Box fills with a quick pop (scale 0.9 → 1, 120ms); PR tag fades in | The most frequent action in the app; makes logging feel solid | Tiny |
| 4 | **Switch underlines** (Templates \| Exercises title, Progress segments) | The red underline slides to the chosen side instead of jumping | Shows clearly what changed | Small |
| 5 | **Going deeper and back** (template → editor, Today → workout, History → past session) | New screen fades in with a slight 8px slide from the right; going back, from the left | Gives a sense of place; currently screens just swap | Small–medium (keyed wrapper around the screen) |
| 6 | **Changing tabs** | Quick fade (~120ms), no slide (tabs aren't a hierarchy) | Softens the hard cut | Tiny, same wrapper as #5 |
| 7 | **Adding things** (a set row, an exercise card in a workout, a template/exercise in a list) | New item fades in and grows from 0 height (~160ms) | You see where the new thing landed | Small. Removals stay instant (animating exits of list items adds complexity for little gain) |
| 8 | **Banners** ("New version ready", save error) | Slide down from the top | Draws the eye without being jarring | Tiny |
| 9 | **Checkbox / Deload tick** | ✓ draws in with the fill | Consistency with #3 | Tiny |

Deliberately **not** animated: Progress charts (instant is better for reading numbers), number inputs, the stepper value, the History list, anything on app launch.

## Phases (each published and checked on the iPhone before the next)
1. **Foundation + press feedback** — motion tokens (`--dur-fast/-base`, `--ease-out`, `--ease-pop`) in `styles.css`, the reduced-motion rule, #1, #9, and the ✓ pop from #3 (done via the press/release spring, so already-ticked sets don't pop when a workout opens). **Built 2026-11-30.** The PR-tag fade from #3 stays in phase 3.
2. **Sheets** — #2. **Built 2026-11-30 (st-v19).** Change `Sheet` (`src/ui/components.js`) to keep rendering for the exit animation, then unmount. Check: ExercisePicker, ReorderSheet (mounted only while open — make sure Done/Cancel still apply immediately), Swap/Skip on Today, exercise editor.
3. **Workout feel** — #3, #7 for set rows and exercise cards. Must not shift rows under the finger. **Built 2026-11-30 (st-v20).**
4. **Navigation** — #5, #6, #4, #8. **Built 2026-11-30 (st-v21).** A small `ScreenTransition` wrapper keyed by tab/screen in `src/app.js`; direction from "deeper" vs "back".

## How each phase gets checked
- Playwright frame sampling (as done for the reorder drop): positions/opacity per frame, confirm durations and that nothing overshoots or blocks a tap.
- Reduced-motion run: `page.emulateMedia({ reducedMotion: 'reduce' })` → no transitions.
- `/code-review` before publishing (phases 2–4 touch shared components).
- Owner tries it on the iPhone — the real judge of "smooth" vs "slow".
