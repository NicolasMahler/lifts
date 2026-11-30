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
- [~] Task 5 Full screen pass + review — screen pass DONE (Cobalt/Acid/Signal Red at 375×812: Today incl. rest + in-progress, Workout incl. warm-up/PR/ghost rows, History, Progress + theme switch recolours chart, Templates editor, Add-exercise picker, copy editor + open dropdown, Exercise editor, Swap sheet, Settings swatches, save-error banner). Field labels unified.
  REMAINING: (1) final fresh code review of branch vs main (executing-plans "Final Review"), fix Critical/Important test-first; (2) ask owner to merge + publish (fast-forward main, push; CACHE already st-v3); (3) after publish, owner reloads app twice on phone.

Not yet merged to `main` or published.
