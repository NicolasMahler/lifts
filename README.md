# Strength Tracker

A personal strength-training log for iPhone. It runs as a home-screen web app, works offline and keeps all data on the phone.

- Routines are **templates**: a list of days (training or rest) repeated for 6–12 **cycles**. By default the last cycle is a lighter **deload**; each template can turn that off.
- Each set shows last time's reps and weight in grey. Tap ✓ to log them as they are, or type over them.
- Tracks set, workout and body-part volume (primary muscle 100%, secondary 50%), estimated 1RM and PRs.
- **Back up regularly:** Settings → Export backup. iOS can clear web app storage.

Design: `docs/superpowers/specs/2026-11-29-strength-tracker-design.md`

## Install on iPhone

1. Open the GitHub Pages URL in **Safari**.
2. Tap **Share → Add to Home Screen**.
3. Open it from the home screen once while online. After that it works offline.

Only log workouts from the **home-screen app**. iOS keeps a Safari tab's data separate from the home-screen app's, so anything logged in a Safari tab won't show up in the app.

## Run locally

```powershell
node tools/serve.mjs
```

Then open http://localhost:8080. The service worker is turned off on `localhost`, so edits show up straight away.

## Tests

```powershell
npm test
```

These are unit tests for every rule in `src/core/` (volume, warm-ups, cycles/skip/swap, last time, PRs, deload, stats, backup). There are no dependencies and no build step. They need Node 22+.

## Deploy an update

1. In `sw.js`, bump `CACHE` (e.g. `st-v1` → `st-v2`). Otherwise phones keep the old files.
2. If you added a file, add it to the `FILES` list in `sw.js`.
3. Commit and push to `main`. GitHub Pages republishes in about a minute.
4. On the phone, open the app, close it fully, then open it again to pick up the new version.

## Layout

| Path | What |
|---|---|
| `src/core/` | Pure rules, unit-tested |
| `src/data/` | IndexedDB storage + app state |
| `src/ui/` | Screens (Preact + htm) |
| `vendor/` | Preact+htm 3.1.1, Chart.js 4.6.2 (vendored, no CDN at runtime) |
| `tools/` | Dev server, icon generator |
