# Handoff notes (read this first in a new session)

Owner builds a personal iPhone strength-tracking PWA ("Lifts"). Live: https://nicolasmahler.github.io/lifts/ (GitHub `NicolasMahler/lifts`, Pages from `main`).

## How things are done here
- Specs in `docs/superpowers/specs/`, plans in `docs/superpowers/plans/`. Work on a feature branch, TDD for anything in `src/core/`, manual check of UI at 375×812 in the browser pane.
- Local preview: `node tools/serve.mjs` → http://localhost:8080 (service worker is off on localhost). Fake data: `node tools/make-demo-data.mjs`, then Settings → Import `dev/demo-backup.json`.
- Tests: `npm test` (Node 22, no deps). `tests/sw.test.js` fails if a tracked app file is missing from `sw.js` `FILES`.
- Publishing = fast-forward `main`, push; owner must OK merges/pushes. Bump `CACHE` in `sw.js` on every deploy.
- Owner preferences: dark only; concise plain-language updates; mockups before big visual changes.

## Current work — Swiss Night theme (branch `feat/swiss-night-theme`)
Spec: `docs/superpowers/specs/2026-11-29-swiss-night-theme-design.md` · Plan: `docs/superpowers/plans/2026-11-29-swiss-night-theme.md`
Mockups (not in git): `.superpowers/designs/alt-designs.html`, `.superpowers/designs/alt-colours.html` (Swiss variants 1,2,3,5,6 = the five palettes).

Progress (update after each task):
- [x] Task 1 Themes core
- [x] Task 2 Stylesheet + theme switching
- [x] Task 3 Today + Workout markup
- [x] Task 4 Colour swap in Settings
- [x] Task 5 Full screen pass + review (final fresh review: 0 critical, 2 important, 6 minor — all fixed)

## Decisions made overnight for owner review (2026-11-29)
1. Skip / Swap on Today are half-width 48px rows again (review: they had shrunk to small text links — too easy to miss-tap mid-workout). All text links now have a 44px tap height.
2. A ticked set is a solid block (foreground fill, ✓ in background colour); unticked = outlined box; not-yet-tickable = faint dashed box. The plain ✓ glyph was too hard to read at a glance.
3. The third stat on Today shows **Program %** (share of the whole program done), not Cycle % as in the mockup — more useful and matches the old progress. Easy to switch.
4. The "PR" tag sits at the right of the weight cell so long weights (e.g. 137.5) never collide.
5. Warnings (e.g. "Set your bodyweight in Settings") use bold foreground text, not the accent, so the accent stays reserved for now / warm-ups / PRs / main action.
6. Delete / Archive keep their fixed red (#ff6b5e). On Signal Red it's close to the accent — left as is because it's the conventional "danger" colour; say if you want it neutral.
7. The backup line on Today no longer double-pads for the iPhone notch.
8. Swatch numbers take their colour from each palette; unused cycle-strip CSS removed.

Merged to main and published as st-v3 (see git log). On the phone: open the app, close it fully, open again.

Not yet merged to `main` or published.
