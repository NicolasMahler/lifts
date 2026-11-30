// Where a dropdown card goes: just below its field, or just above if there isn't room.
// rect: the field's { top, bottom } in viewport px. contentHeight: the list's full height.
export function dropdownPlacement(rect, contentHeight, { gap = 6, margin = 12, bottomInset = 0, viewportHeight, maxFraction = 0.5 }) {
  const desired = Math.min(contentHeight, viewportHeight * maxFraction);
  const below = viewportHeight - bottomInset - margin - (rect.bottom + gap);
  const above = rect.top - gap - margin;
  const at = (side, maxHeight) => ({
    side,
    top: side === 'below' ? rect.bottom + gap : rect.top - gap - maxHeight,
    maxHeight,
  });
  if (desired <= below) return at('below', desired);
  if (desired <= above) return at('above', desired);
  return below >= above ? at('below', below) : at('above', above);
}
