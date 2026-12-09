// Plate calculator: which plates go on each side of a barbell for a total weight (lb).

export const PLATES = [45, 35, 25, 10, 5, 2.5];
export const DEFAULT_BAR = 45;

// { perSide: plates heaviest first, short: lb the plates can't make up (total), belowBar }.
// Null when there is no weight to load. Works in hundredths of a pound so 2.5s (and half-pound leftovers) add up exactly.
export function platesFor(total, bar = DEFAULT_BAR, plates = PLATES) {
  const t = Number(total);
  if (total === null || total === undefined || total === '' || !Number.isFinite(t) || t <= 0) return null;
  if (t < bar) return { perSide: [], short: 0, belowBar: true };
  let left = Math.round((t - bar) * 100 / 2); // per side, in hundredths
  const perSide = [];
  for (const p of plates) {
    const step = Math.round(p * 100);
    while (left >= step) { perSide.push(p); left -= step; }
  }
  return { perSide, short: (left * 2) / 100, belowBar: false };
}

// Loading the bar by hand (the Plates sheet's tiles): plates per side, heaviest first (inside).
// Kept as loaded, so two 25s stay two 25s instead of becoming 45 + 5.
export const addPair = (perSide, p) => [...perSide, p].sort((a, b) => b - a);
export function removePair(perSide, p) {
  const i = perSide.lastIndexOf(p);
  return i < 0 ? perSide : [...perSide.slice(0, i), ...perSide.slice(i + 1)];
}
export const loadedTotal = (perSide, bar) => Math.round((bar + 2 * perSide.reduce((a, p) => a + p, 0)) * 100) / 100;
