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

// Swipe-to-delete on a workout set row. The row slides left over a Delete button `reveal` px wide.
// Where the row sits for a finger dx from where it started (open = already showing Delete):
// never right of closed, and only a third as far once past the button.
export function rowOffset(dx, open, reveal) {
  const x = (open ? -reveal : 0) + dx;
  if (x > 0) return 0;
  if (x < -reveal) return -reveal + (x + reveal) / 3;
  return x;
}

// On lift: whether the row stays open. A flick decides by direction; otherwise past half the button.
export function rowSettle({ dx, dt, open, reveal }) {
  const ax = Math.abs(dx);
  if (ax >= MIN_FLICK_PX && ax / Math.max(dt, 1) >= FLICK_SPEED) return dx < 0;
  return rowOffset(dx, open, reveal) < -reveal / 2;
}
