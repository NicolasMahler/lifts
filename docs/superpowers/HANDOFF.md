# Handoff notes (read this first in a new session)

Owner builds a personal iPhone strength-tracking PWA ("Lifts"). Live: https://nicolasmahler.github.io/lifts/ (GitHub `NicolasMahler/lifts`, Pages from `main`).

## How things are done here
- Specs in `docs/superpowers/specs/`, plans in `docs/superpowers/plans/`. Work on a feature branch, TDD for anything in `src/core/`, manual check of UI at 375×812 in the browser pane.
- Local preview: `node tools/serve.mjs` → http://localhost:8080 (service worker is off on localhost). Fake data: `node tools/make-demo-data.mjs`, then Settings → Import `dev/demo-backup.json`.
- Tests: `npm test` (Node 22, no deps). `tests/sw.test.js` fails if a tracked app file is missing from `sw.js` `FILES`.
- Publishing = fast-forward `main`, push; owner must OK merges/pushes. Bump `CACHE` in `sw.js` on every deploy.
- Before publishing anything beyond a small tweak (new screens, gestures, anything in `src/core/`): run `/code-review` on the range since the last publish, report findings to the owner, fix what they agree to. Skipping this in st-v5…st-v9 let a broken "+ Exercise" sheet ship for three releases.
- Owner preferences: dark only; concise plain-language updates; mockups before big visual changes (a Design canvas artifact of options works well — they pick one, e.g. https://claude.ai/artifact/CmRLu4bNVhC3U3MZxaJSo3). Owner usually says "Publish" after each change; still ask first.
- Cloud (claude.ai/code) sessions get an auto-named branch like `claude/busy-pascal-k4rhqq`. Owner prefers descriptive names (`feat/...`): move the work to one before merging. Cloud sessions can't delete remote branches; the owner does that on GitHub (the old `claude/busy-pascal-k4rhqq` is still there, harmless).
- Playwright gotchas from this work: simulate touches with CDP `Input.dispatchTouchEvent` and give each touch point an `id` (without ids multi-touch is garbled); `text=Done` can match hint text — use `button:has-text("Done")`; clicking `.sr-only` buttons needs `el.click()` via evaluate.

## Waiting on the owner
- Test on the iPhone (said they'd do it later): **st-v10** — scroll down a long template day and swipe; the page must stay put. **st-v11/12** — Cycles row and Deload checkbox (should now look like the set ticks); a no-deload program's last cycle shows no "Deload".
- st-v13: fresh launch from the home screen — tab bar should sit at the very bottom straight away.
- Swiss Night decisions below are still unreviewed.
- Current branch `feat/template-day-carousel` == `main` (all published).

## Published so far (latest first)
- **st-v13** (2026-11-30) — Tab bar sat too high on a fresh iOS home-screen launch, dropping into place after opening Settings (owner report). Cause per developer reports: iOS standalone + black-translucent + viewport-fit=cover sometimes launches with `innerHeight` one status bar short, so `position: fixed; bottom: 0` ends early until iOS re-measures. Fix: `watchLaunchGap()` in `src/ui/viewport.js` compares `innerHeight` with the screen size (standalone only, gap ≤ 70px) and sets `--launch-gap`; `.tabbar` uses `bottom: calc(-1 * var(--launch-gap))`. Simulated in Playwright only — **owner to confirm on the iPhone**; if it persists, next idea is an app-shell layout (body not scrolling, tab bar as a flex child). Bottom sheets (`.sheet`) may have the same issue; not touched.
- **st-v12** (2026-11-30) — Checkboxes (Deload, RPE setting, Show archived) drawn like the set ticks: `appearance: none` square, solid `--fg` with a ✓ when on. iOS was drawing its native box, which Playwright's Chromium doesn't show — check native form controls (checkbox, select, date) with that in mind.
- **st-v11** (2026-11-30) — Deload is optional per template: "Deload" checkbox in the editor (on by default); `deload` stored on template, copied to program; `isDeloadCycle(program, cycle)` in `src/core/program.js` decides everywhere (missing field = on, so old data keeps its deload). Cycles row: just "Cycles" + stepper on the right — owner asked NOT to show a "last one is the deload" note (review suggested one; owner's call). Summaries show "· no deload" when off. Reviewed with `/code-review` before publishing: no bugs, nits fixed.
- **st-v10** (2026-11-30) — Fixes from a code review of st-v5…st-v9 (owner asked whether changes were independently checked; they weren't — run `/code-review` before publishing bigger UI changes). Swiping no longer scrolls the page; drags in text fields never swipe; a second finger springs the carousel back; carousel tracks the visible day by id (no wrong-day flash after reorder); Reorder sheet mounts only while open; pointercancel leaves the order alone. Reorder without dragging: ← → on day cards only for mouse/trackpad (`.pointer-only`, `(hover: hover) and (pointer: fine)` — owner chose this over screen-size), ↑ ↓ keys on a focused handle, screen-reader-only Move up/down buttons (`.sr-only`). Not done (owner agreed to skip): diagonal-swipe page nudge; auto-scroll when dragging in a very long Reorder sheet. Not tested with VoiceOver itself.
- **st-v9** (2026-11-30) — Fixed: since st-v6 the template editor's "+ Exercise" sheet was trapped inside the day card (the carousel rail's CSS transform makes it the containing block for `position: fixed`). The `ExercisePicker` now renders in `DayCarousel`, outside the rail — keep any future sheet/overlay out of `.day-rail`. Also: Start button on Today (no program running) got horizontal padding (`.btn.primary.sm`).
- **st-v8** (2026-11-30) — Smoother drop in the Reorder days sheet (owner: "works well but wonky animation"). Rows that made room no longer slide back and overshoot on drop; the dropped row glides from the finger's spot into its slot (`drop` state with 'place' → 'settle' phases, `dropOffset` in `src/ui/reorder.js`); lifted highlight is an outline so nothing shifts. Checked frame by frame in Playwright; owner confirmed on the iPhone: works now.
- **st-v7** (2026-11-30) — Reorder days sheet (owner picked option C of four on the design canvas https://claude.ai/artifact/CmRLu4bNVhC3U3MZxaJSo3). "Reorder" next to "Days in order" opens a sheet; drag a day by its handle; Done applies (carousel stays on the day being viewed), Cancel discards. The ← → buttons on day cards are gone. `ReorderSheet` in `src/ui/templates.js`, drag maths in `src/ui/reorder.js` (tested in `tests/reorder.test.js`). Owner tried it on the iPhone: works well.
- **st-v6** (2026-11-30) — Template day swipes were too sensitive (a fling skipped days). Native scroll-snap replaced by touch handling: one swipe = exactly one day, needs ~1/4 screen or a quick flick, diagonal drags scroll the page. Rules in `src/ui/swipe.js` (tested in `tests/swipe.test.js`). Owner tried it on the iPhone: feels good.
- **st-v5** (2026-11-30) — Template editor: "+ Training day" / "+ Rest day" now sit above the days (pinned while scrolling); days are a swipeable carousel, one day per card, with a tappable day-name strip, dots, and ← → to reorder. Code: `DayCarousel` in `src/ui/templates.js`, `.day-*` styles at the end of `styles.css`. Branch `feat/template-day-carousel`. Checked in Playwright at 375×812; swipe feel confirmed by owner in st-v6.
- **st-v4** — "New version ready" banner; a new version waits for a tap on Reload (`src/ui/update.js`).
- **st-v3** — Swiss Night theme (branch `feat/swiss-night-theme`). Spec: `docs/superpowers/specs/2026-11-29-swiss-night-theme-design.md` · Plan: `docs/superpowers/plans/2026-11-29-swiss-night-theme.md`. Mockups (not in git): `.superpowers/designs/alt-designs.html`, `.superpowers/designs/alt-colours.html`.

On the phone after a publish: open the app and tap Reload on the banner (or close it fully and reopen).

## Swiss Night decisions made for owner review (2026-11-29) — not yet reviewed
1. Skip / Swap on Today are half-width 48px rows again (review: they had shrunk to small text links — too easy to miss-tap mid-workout). All text links now have a 44px tap height.
2. A ticked set is a solid block (foreground fill, ✓ in background colour); unticked = outlined box; not-yet-tickable = faint dashed box. The plain ✓ glyph was too hard to read at a glance.
3. The third stat on Today shows **Program %** (share of the whole program done), not Cycle % as in the mockup — more useful and matches the old progress. Easy to switch.
4. The "PR" tag sits at the right of the weight cell so long weights (e.g. 137.5) never collide.
5. Warnings (e.g. "Set your bodyweight in Settings") use bold foreground text, not the accent, so the accent stays reserved for now / warm-ups / PRs / main action.
6. Delete / Archive keep their fixed red (#ff6b5e). On Signal Red it's close to the accent — left as is because it's the conventional "danger" colour; say if you want it neutral.
7. The backup line on Today no longer double-pads for the iPhone notch.
8. Swatch numbers take their colour from each palette; unused cycle-strip CSS removed.

