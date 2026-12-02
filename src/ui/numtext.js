// Reading a number box's text as it's typed. Pure, so it can be tested.
// Returns the number, null for "no value yet" (empty, or just a decimal point), or NaN when the
// text isn't a number. A half-typed decimal ("185.") reads as its number so far; "," also counts
// as the decimal point (some iPhone regions put a comma on that key).
export function parseNumberText(text) {
  const s = String(text).trim().replace(',', '.');
  if (s === '' || s === '.') return null;
  if (!/^\d*\.?\d*$/.test(s)) return NaN;
  return Number(s);
}
