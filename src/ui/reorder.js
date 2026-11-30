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
