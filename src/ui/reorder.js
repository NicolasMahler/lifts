// Drag-to-reorder maths for the "Reorder days" sheet. Pure, so it can be tested.

// Which slot a dragged row lands in: it moves a slot once dragged past half a row.
export function dragTarget({ from, dy, rowHeight, count }) {
  const to = from + Math.round(dy / rowHeight);
  return Math.max(0, Math.min(count - 1, to));
}

// How far (px) a non-dragged row slides to make room while row `from` hovers over `to`.
export function dragShift(i, from, to, rowHeight) {
  if (i === from) return 0;
  if (from < to && i > from && i <= to) return -rowHeight;
  if (from > to && i >= to && i < from) return rowHeight;
  return 0;
}

export function moveItem(list, from, to) {
  const next = list.slice();
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}

// Where the dropped row is, relative to its new slot, at the moment the finger lifts.
// It starts there and glides to 0 so it doesn't jump.
export function dropOffset({ from, to, dy, rowHeight }) {
  return dy - (to - from) * rowHeight;
}

// ---- Rows of different heights (heights[k] = row k's height, rows stacked with no gaps) ----

// Slot the dragged row lands in: it passes a neighbour once its leading edge crosses the
// neighbour's middle (for equal rows: half a row, as dragTarget).
export function slotFor({ heights, from, dy }) {
  const tops = [];
  heights.reduce((y, h, k) => { tops[k] = y; return y + h; }, 0);
  const top = tops[from] + dy, bottom = top + heights[from];
  let to = from;
  for (let k = from + 1; k < heights.length && bottom > tops[k] + heights[k] / 2; k++) to = k;
  for (let k = from - 1; k >= 0 && top < tops[k] + heights[k] / 2; k--) to = k;
  return to;
}

// How far row i slides to make room while row `from` (draggedHeight tall) hovers over `to`.
export const shiftFor = (i, from, to, draggedHeight) => dragShift(i, from, to, draggedHeight);

// Dropped row's offset from its new slot when the finger lifts (glides from there to 0).
export function dropOffsetFor({ heights, from, to, dy }) {
  let moved = 0;
  for (let k = from + 1; k <= to; k++) moved += heights[k];
  for (let k = to; k < from; k++) moved -= heights[k];
  return dy - moved;
}
