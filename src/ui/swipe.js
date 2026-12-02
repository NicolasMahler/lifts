// Swipe rules for the template days carousel. Pure, so they can be tested.

const LOCK_PX = 10;        // movement before we decide horizontal vs vertical
const H_BIAS = 1.5;        // horizontal must clearly beat vertical to count as a swipe
const MIN_FLICK_PX = 30;   // a flick must still travel this far
const FLICK_SPEED = 0.5;   // px per ms
const HOLD_PX = 4;         // sideways movement before the page is held (below this is jitter)

// 'x' (carousel swipe), 'y' (page scroll) or null (not decided yet).
export function swipeAxis(dx, dy) {
  const ax = Math.abs(dx), ay = Math.abs(dy);
  if (Math.max(ax, ay) < LOCK_PX) return null;
  return ax > ay * H_BIAS ? 'x' : 'y';
}

// How many days to move when the finger lifts: -1, 0 or 1. Never more than one.
export function swipeStep({ dx, dt, width }) {
  const ax = Math.abs(dx);
  const far = ax >= Math.max(60, width * 0.25);
  const flick = ax >= MIN_FLICK_PX && ax / Math.max(dt, 1) >= FLICK_SPEED;
  if (!far && !flick) return 0;
  return dx < 0 ? 1 : -1;
}

// Whether a touchmove should stop the page scrolling. Phones start scrolling the page on the
// very first move they aren't told to hold, long before the axis is decided at LOCK_PX, so a
// move that's clearly sideways holds the page right away. A gesture held this way can't turn
// into a page scroll later, so a few pixels of first-move jitter (HOLD_PX) never count.
export function holdPage(dx, dy, axis) {
  if (axis) return axis === 'x';
  const ax = Math.abs(dx), ay = Math.abs(dy);
  return ax >= HOLD_PX && ax > ay * H_BIAS;
}

// Swipe-to-delete on a workout set row. It rests open `reveal` px left (the Delete button
// plus a gap) and follows the finger, without resistance, up to its full `width`.
const FULL_SWIPE = 0.6; // fraction of the row's width past which letting go deletes

export function rowOffset(dx, open, reveal, width) {
  return Math.max(-width, Math.min(0, (open ? -reveal : 0) + dx));
}

// Whether letting go here would delete (the Delete button stretches to show it).
export const rowArmed = (x, width) => x < -width * FULL_SWIPE;

// On lift: 'delete' past FULL_SWIPE (by distance only, so a flick never deletes); otherwise
// a flick decides by direction, else past half the button stays 'open'.
export function rowRelease({ dx, dt, open, reveal, width }) {
  const x = rowOffset(dx, open, reveal, width);
  if (rowArmed(x, width)) return 'delete';
  const ax = Math.abs(dx);
  if (ax >= MIN_FLICK_PX && ax / Math.max(dt, 1) >= FLICK_SPEED) return dx < 0 ? 'open' : 'closed';
  return x < -reveal / 2 ? 'open' : 'closed';
}

// ---- Swipe from the left edge to go back (screens one level deep, e.g. a past workout) ----
const EDGE_PX = 24;          // a back swipe must start this close to the left edge
const BACK_FRACTION = 1 / 3; // or be let go past this much of the screen

export const edgeStart = (x) => x <= EDGE_PX;

// On lift: go back if dragged right past a third of the screen, or flicked right.
export function edgeBackRelease({ dx, dt, width }) {
  if (dx <= 0) return false;
  const far = dx >= width * BACK_FRACTION;
  const flick = dx >= MIN_FLICK_PX && dx / Math.max(dt, 1) >= FLICK_SPEED;
  return far || flick;
}
