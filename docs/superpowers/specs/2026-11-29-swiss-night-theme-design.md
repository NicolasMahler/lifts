# Swiss Night Theme + Colour Swap — Design (short)

Date: 2026-11-29 · Status: Approved by owner · Builds on `2026-11-29-strength-tracker-design.md`

## Intent

The owner picked the "Swiss Night" direction from six dark mockups (`.superpowers/designs/alt-designs.html`, `alt-colours.html`, not in git) and wants the whole app restyled to it, plus a colour swap in Settings.

## Approaches considered

| Approach | Decision |
|---|---|
| Swiss Night (quiet International-style typography, hairlines, one accent) | **Chosen** |
| Brutalist Ledger, Neon Arcade, Forge, Mission Control, Aurora Glass | Rejected by owner after mockups |

## Design

- **Always dark.** Helvetica-style type (`"Helvetica Neue", Helvetica, Arial, sans-serif`), tabular numerals for all numbers.
- **No filled cards or shadows.** Sections are separated by hairline rules (1px `--rule`); section headers sit on a 1px `--fg` rule. Small labels are 10px uppercase, letter-spaced, `--muted`.
- **One accent colour**, used only for: the next/current day, warm-up labels, PRs, the primary action (Start workout / Finish / Save) and the active state of controls. Everything else is foreground, muted or dim.
- **Today:** "Next" label, the next day's name in very large type with an accent full stop, a three-column stats row (Lifts · Last · Program % — the share of the whole program done; builder call, the mockup said "Cycle"), the day sequence as a numbered list with the next day in accent, and a "Start workout →" row on an accent rule. Skip / Swap as plain text buttons.
- **Workout:** running volume in large type; each exercise is a header on a 1px rule; rows are `label · reps · weight · ✓` with hairlines between, large tabular numbers, grey placeholder values, accent "W" for warm-ups and an accent weight with "PR" superscript for PRs.
- **Other screens** (History, Progress, Templates, exercise editor, dropdowns, sheets, Settings, banners): same tokens; dropdown cards and sheets keep a subtle raised background so they read as floating.
- **Charts** use the theme's foreground/accent/rule colours.
- **Colour swap** in Settings: a "Colour" row with five numbered swatches. Tapping applies instantly and is saved in Settings (`settings.theme`), so backups carry it.

| # | Name | bg | fg | accent |
|---|---|---|---|---|
| 1 | Signal Red **(default)** | `#0a0a0a` | `#ececec` | `#ff3b2f` |
| 2 | Cobalt | `#08090c` | `#e8ebf2` | `#3d7bff` |
| 3 | Acid | `#0c0d0b` | `#e9ece4` | `#c6ff00` |
| 4 | Ochre on Ink | `#110f0c` | `#ede3d1` | `#e0a43a` |
| 5 | Mint Graphite | `#0e1113` | `#e3e9ec` | `#3ee6a8` |

Derived tones (same for every theme): `--muted` = 50% bg→fg, `--dim` = 30%, `--rule` = 18%, `--faint` = 10%, `--raised` = 6%. Text on an accent fill uses `--on-accent` (black for every palette above).

- Unknown/missing `settings.theme` (old backups) → Signal Red.
- The status-bar colour (`theme-color`) follows the background.
- Bump the service-worker `CACHE` (`st-v3`).

## Non-goals

Light mode; layout or behaviour changes beyond styling; custom user-defined colours.
