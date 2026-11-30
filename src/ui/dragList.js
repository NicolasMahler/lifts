// Drag-to-reorder for a vertical list, shared by the Reorder days sheet and a template day's
// exercise list. Drag a row by its handle: it lifts and follows the finger, the rows in between
// slide aside, and on drop the list is reordered at once while the dropped row glides from
// where the finger let go into its slot. Arrow keys on a focused handle (and the screen-reader-only
// Move up / Move down buttons) move a row one place. Maths in reorder.js.
import { useState, useRef, useEffect, useLayoutEffect } from '../../vendor/preact-htm.js';
import { dragTarget, dragShift, dropOffset } from './reorder.js';

// ids: the rows' ids in order. onMove(from, to): reorder the caller's list.
// rowSelector: CSS selector of a row (to measure its height).
export function useDragReorder({ ids, onMove, rowSelector }) {
  const [drag, setDrag] = useState(null); // { from, startY, dy, rowHeight }
  // After a drop the list is already in its new order; the dropped row starts where the finger
  // let go ('place', no transitions anywhere) and then glides into its slot ('settle').
  const [drop, setDrop] = useState(null); // { id, y, phase }
  const [refocus, setRefocus] = useState(null); // { id, which } — keep focus on a row after a keyboard move
  const listRef = useRef(null);

  useEffect(() => {
    if (drop?.phase === 'place') {
      const f = requestAnimationFrame(() => requestAnimationFrame(() => setDrop({ ...drop, y: 0, phase: 'settle' })));
      return () => cancelAnimationFrame(f);
    }
    if (drop?.phase === 'settle') {
      const t = setTimeout(() => setDrop(null), 200);
      return () => clearTimeout(t);
    }
  }, [drop]);
  useLayoutEffect(() => {
    if (!refocus) return;
    listRef.current?.querySelector(`[data-id="${refocus.id}"] ${refocus.which}`)?.focus();
    setRefocus(null);
  }, [refocus]);

  const count = ids.length;
  const to = drag ? dragTarget({ from: drag.from, dy: drag.dy, rowHeight: drag.rowHeight, count }) : null;

  const start = (i) => (e) => {
    e.preventDefault();
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ }
    const rowHeight = e.currentTarget.closest(rowSelector).offsetHeight;
    setDrop(null);
    setDrag({ from: i, startY: e.clientY, dy: 0, rowHeight });
  };
  const moveTo = (e) => { if (drag) setDrag({ ...drag, dy: e.clientY - drag.startY }); };
  const end = () => {
    if (!drag) return;
    const id = ids[drag.from];
    if (to !== drag.from) onMove(drag.from, to);
    setDrop({ id, y: dropOffset({ from: drag.from, to, dy: drag.dy, rowHeight: drag.rowHeight }), phase: 'place' });
    setDrag(null);
  };
  // Interrupted (e.g. a call comes in): put the row back, change nothing.
  const cancel = () => setDrag(null);

  // Move row i one place (keyboard / screen reader), keeping focus on `which` in that row.
  const step = (i, dir, which) => {
    const j = i + dir;
    if (j < 0 || j >= count) return;
    onMove(i, j);
    setRefocus({ id: ids[i], which });
  };
  const onKey = (i) => (e) => {
    if (e.key === 'ArrowUp') { e.preventDefault(); step(i, -1, '.handle'); }
    if (e.key === 'ArrowDown') { e.preventDefault(); step(i, 1, '.handle'); }
  };

  // Per-row state: extra classes, inline style, and the number to show (its slot while dragging).
  const row = (i) => {
    const id = ids[i];
    const dropped = drop && drop.id === id;
    const lifted = (drag && drag.from === i) || dropped;
    const y = drag ? (drag.from === i ? drag.dy : dragShift(i, drag.from, to, drag.rowHeight)) : dropped ? drop.y : 0;
    const n = drag && drag.from === i ? to + 1 : drag ? i + 1 + Math.sign(y) : i + 1;
    return {
      cls: `${lifted ? 'lifted' : ''} ${dropped && drop.phase === 'settle' ? 'dropping' : ''}`,
      style: y ? `transform:translateY(${y}px)` : '',
      n,
    };
  };
  const handle = (i) => ({
    onPointerDown: start(i), onPointerMove: moveTo, onPointerUp: end, onPointerCancel: cancel, onKeyDown: onKey(i),
  });
  const listCls = `${drag ? 'dragging' : ''} ${drop?.phase === 'place' ? 'placing' : ''}`;

  return { listRef, listCls, row, handle, step };
}
