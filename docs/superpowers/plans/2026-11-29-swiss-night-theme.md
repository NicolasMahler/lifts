# Swiss Night Theme Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax. **Resuming in a new session?** Read `docs/superpowers/HANDOFF.md` first.

**Goal:** Restyle the whole app to Swiss Night and add a five-palette colour swap in Settings.

**Architecture:** Palettes live in a tested pure module `src/core/themes.js` and turn into CSS custom properties. `styles.css` is rewritten against those tokens. The app sets them on `<html>` from `settings.theme`. Screens keep their logic; only markup classes change where the Swiss layout needs it (Today, Workout).

**Tech Stack:** Same as the app.

**Spec:** `docs/superpowers/specs/2026-11-29-swiss-night-theme-design.md`

## Global Constraints

- The palette values and order come exactly from the spec table. The default is `signal-red`.
- Theme ids: `signal-red`, `cobalt`, `acid`, `ochre`, `mint`.
- The accent appears only for: next/current day, warm-ups, PRs, primary action, active control state.
- Keep every existing behaviour and test green. Bump `sw.js` `CACHE` to `st-v3`, and list any new file in `FILES`.

## Review Focus

1. **An old backup or settings without `theme`** → Signal Red, with no crash. Test in Task 1.
2. **An unknown theme id** (e.g. a removed palette) → Signal Red. Test in Task 1.
3. **Text on accent fills** stays readable on every palette (Acid and Mint are light accents). Test in Task 1: `onAccent` contrast ≥ 4.5 against `accent`.
4. **The charts after a theme switch** use the new colours, without a reload. Manual check in Task 5.
5. **The status-bar colour** follows the theme. Manual check in Task 5.

---

### Task 1: Themes core
**Files:** Create `src/core/themes.js`, `tests/themes.test.js`. Modify `src/core/seed.js` (`DEFAULT_SETTINGS.theme = 'signal-red'`) and `tests/seed.test.js` (default-settings expectation).
**Produces:**
- `THEMES: Array<{ id, name, bg, fg, accent, onAccent }>` — the 5 rows, in order.
- `DEFAULT_THEME = 'signal-red'`
- `themeById(id): Theme` — falls back to the default.
- `themeVars(theme): Record<string,string>` — returns `--bg --fg --accent --on-accent --muted --dim --rule --faint --raised` (the mixes are from the spec).
- `contrast(hexA, hexB): number` — WCAG contrast ratio.

**Tests:**
- 5 themes with exact ids, names and hex values.
- `themeById(undefined)` and `themeById('nope')` return Signal Red.
- `themeVars(themeById('signal-red'))['--muted'] === '#7b7b7b'`. This is a 50% mix of `#0a0a0a` and `#ececec`, rounded.
- Every theme has `contrast(onAccent, accent) >= 4.5` and `contrast(fg, bg) >= 12`.
- `DEFAULT_SETTINGS.theme === 'signal-red'`.

### Task 2: Stylesheet and theme switching
**Files:** Rewrite `styles.css` on the tokens. Modify `src/app.js`: apply `themeVars` to `document.documentElement.style` and set `meta[name=theme-color]` whenever `settings.theme` changes. Modify `index.html`: the default `theme-color` is `#0a0a0a`. Modify `src/ui/progress.js`: chart colours come from the computed CSS vars, and the chart re-renders when the theme changes. Modify `sw.js` (`st-v3`, add `src/core/themes.js`).
**Verify:** at 375×812, each tab renders in the Swiss style with no console errors. Setting `settings.theme` in IndexedDB and reloading recolours the app.

### Task 3: Today and Workout markup
**Files:** `src/ui/today.js`, `src/ui/workout.js`, and the matching CSS.
- **Today:** a big day name with an accent full stop; a stats row (Lifts = exercise count, Last = days since this day was last done, or "—"; Cycle = % of positions done); a numbered day sequence (done/skipped dimmed, next in accent); a "Start workout →" row on an accent rule; Skip and Swap as text buttons. Rest day: "Rest" in big type and a "Done →" row. The backup reminder is a thin accent-ruled line at the top.
- **Workout:** running volume in large tabular type; exercise header on a 1px rule; rows as in the spec.
**Verify:** compare against the mockup `.superpowers/designs/alt-colours.html`, first Swiss variant.

### Task 4: Colour swap in Settings
**Files:** `src/ui/settings.js`. A "Colour" section: five 44px swatch buttons in a row, each showing its number with the accent as the fill and the background as the ring. The selected one has an `--fg` ring. The name of the selected palette appears under the row. A tap saves `settings.theme`.
**Verify:** tap each swatch → the whole app recolours instantly, including an open Progress chart after switching tabs; reload keeps the choice; export → import keeps it.

### Task 5: Full screen pass, review
Check every screen in every palette at 375×812 (Today, a rest day, Workout incl. PR + warm-up + ghost rows, History list + edit, Progress all three views, Templates list + editor + exercise picker + copy editor + dropdown open, Settings, swap sheet, save-error banner). Fix anything off. Run a final fresh review, then fix Critical/Important issues test-first.
