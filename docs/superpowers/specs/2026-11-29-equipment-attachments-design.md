# Equipment, Attachments and Copy Exercise — Design (short)

Date: 2026-11-29 · Status: Approved by owner · Builds on `2026-11-29-strength-tracker-design.md`

## Intent

The owner trains cable movements with different attachments (rope, straight bar, curved bar…) and wants each attachment tracked. Creating those variants should be fast.

## Approaches considered

| Approach | Trade-off | Decision |
|---|---|---|
| A. One exercise, attachment picked per workout; last time/PRs/graphs filter by attachment | Short list, flexible; most logic | Rejected by owner |
| B. Each attachment is a separate exercise | Nothing downstream changes (last time, PRs, deload, graphs keyed by exercise id); more list entries | **Chosen by owner** |
| C. One exercise, attachment as a label only | Simple; last time mixes attachments | Rejected |

## Design

- **Equipment field** on every exercise: `Barbell`, `Dumbbell`, `Machine`, `Cable`, `Bodyweight`, `Other`. **(call)** Machine (leg press, chest press…) and Cable are separate.
- **Attachment field**, shown and stored only for `Cable`: `Rope`, `Straight bar`, `Curved (EZ) bar`, `V-handle`, `Single handle`, `Lat bar`, `None`.
- **Display name** = base name, plus ` · <attachment>` when there is an attachment other than None (e.g. "Triceps Pushdown · Rope"). Base name and attachment are stored separately.
- **Bodyweight**: choosing equipment `Bodyweight` sets `isBodyweight: true`; any other equipment sets it to false. One source of truth for the editor; `isBodyweight` stays on the record for the existing maths.
- **Copy exercise**: a copy icon (⧉) on every row of the **Add exercise** picker and of the **Exercise library**. It opens the exercise editor pre-filled from that exercise (name, muscles, equipment, attachment) as a **new** exercise (new id, own history). Saving a copy from the picker adds it straight to the day/workout being edited.
- **Duplicate guard (call)**: Save is disabled with the note "Already exists" when another non-archived exercise has the same base name (case-insensitive, trimmed) and the same equipment and attachment.
- **Picker and library**: sorted by display name so variants sit together; search matches name, muscle, equipment and attachment.
- **Starter exercises**: every starter gets an equipment value; cable starters get a default attachment (Triceps Pushdown → Straight bar, Overhead Triceps Extension → Rope, Face Pull → Rope, Cable Crunch → Rope, Seated Cable Row → V-handle, Lat Pulldown → Lat bar, Cable Fly → Single handle, Cable Lateral Raise → Single handle).
- **Existing data**: ids unchanged. Exercises without `equipment` (owner's custom ones, old backups) are read as `Bodyweight` if `isBodyweight`, else `Other`, with no attachment. Already-seeded starter exercises on the phone get their equipment/attachment filled in once, on app start, only where the field is missing — the owner's edits are never overwritten.
- **Deploy**: bump the service-worker `CACHE` so the phone picks up the update.

## Non-goals

- Per-workout attachment choice on a single exercise (approach A).
- Attachments for non-cable equipment.
- Merging or converting existing exercises into variants.

## Left to the builder

Icon glyph and placement details, exact editor layout, file structure.
